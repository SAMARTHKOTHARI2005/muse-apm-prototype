// Muse Studio: count visits over a period, replay requests against today's catalogue, and draft actions. Numbers by code, words by Gemini.
import { hasGeminiKey } from "@/lib/ai/gemini";
import { fallbackOpportunityWords, writeOpportunityWords, type OpportunityWords } from "@/lib/ai/merchant-words";
import { merchantById } from "@/lib/merchants";
import type { Merchant } from "@/lib/merchants/types";
import { OCCASIONS } from "@/lib/occasions";
import { forMerchant, liveMerchant } from "@/lib/server/live";
import { analyse } from "@/lib/studio/analytics";
import { demoSessions, type DemoSession } from "@/lib/studio/demo-sessions";
import { findInsights } from "@/lib/studio/insights";
import { demoJourneys, parseJourneys, WEEKS, weekSize, type Journey } from "@/lib/studio/journeys";
import { before, behaviour, byMonth, combos, dayOf, daysIn, funnel, isDay, lastDays, overTime, productRows, sizeGaps, totals, within, type Range } from "@/lib/studio/metrics";
import { findOpportunities, replay, stats, type Opportunity } from "@/lib/studio/opportunities";
import type { Occasion } from "@/lib/types";

const wordsCache = new Map<string, OpportunityWords[]>(); // saves free-tier quota between refreshes

/** Briefs typed in this browser's storefront, sent from local events. Shape-checked; only what replay needs. */
function liveSessions(value: unknown): DemoSession[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-100).flatMap((x, i) => {
    if (!x || typeof x !== "object") return [];
    const { text, occasion, budget, at } = x as Record<string, unknown>;
    if (typeof text !== "string" || typeof occasion !== "string" || !Object.hasOwn(OCCASIONS, occasion)) return [];
    const o = occasion as Occasion;
    return [
      {
        id: `L${i}`,
        at: typeof at === "string" ? at : new Date().toISOString(),
        text: text.slice(0, 200),
        brief: { occasion: o, budget: typeof budget === "number" && budget > 0 ? budget : null, styles: [], avoidColours: [], formality: OCCASIONS[o].formality },
        source: "live" as const,
      },
    ];
  });
}

/** The made-up history is worked out once a day per store, from the catalogue as the store set it up. */
const history = new Map<string, Promise<Journey[]>>();
function pastOf(id: string, today: Date): Promise<Journey[]> {
  const key = `${id}/${today.toISOString()}`;
  let hit = history.get(key);
  if (!hit) {
    if (history.size > 6) history.clear();
    const base = merchantById(id)!;
    history.set(key, (hit = forMerchant(base, async () => demoJourneys(base, today))));
  }
  return hit;
}

/** The same requests the made-up visits began with. */
const requestsFor = (m: Merchant, today: Date, weeks: number): DemoSession[] =>
  Array.from({ length: Math.min(WEEKS, weeks) }, (_, w) => demoSessions(m, weekSize(w), new Date(today.getTime() - w * 7 * 86_400_000), w)).flat();

/** The end of the merchant's day, so the last seven days always include today. */
const endOfToday = () => new Date(`${dayOf(Date.now())}T23:59:00+05:30`);

function rangeFrom(v: unknown, today: Date): Range {
  const { from, to } = (v ?? {}) as Record<string, unknown>;
  const all = lastDays(WEEKS * 7, today.getTime());
  if (!isDay(from) || !isDay(to) || from > to || to > all.to || from < all.from) return lastDays(28, today.getTime());
  return { from, to };
}

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const live = liveMerchant(body);
  if (!live) return Response.json({ error: "Unknown merchant" }, { status: 400 });
  return forMerchant(live.merchant, () => report(live.merchant, body!));
}

async function report(merchant: Merchant, body: Record<string, unknown>): Promise<Response> {
  const today = endOfToday();
  const range = rangeFrom(body.range, today);
  const mine = parseJourneys(body.journeys, merchant);
  const visits = [...(await pastOf(merchant.id, today)), ...mine];
  const now = within(visits, range);

  // Requests in this period, replayed against the catalogue and rules as they stand now.
  const weeks = Math.ceil((today.getTime() - Date.parse(`${range.from}T00:00:00+05:30`)) / (7 * 86_400_000));
  const inRange = (at: string) => { const d = dayOf(Date.parse(at)); return d >= range.from && d <= range.to; };
  const sessions = [...requestsFor(merchant, today, weeks), ...liveSessions(body.live)].filter((s) => inRange(s.at));
  const replayed = replay(sessions, merchant);
  const opportunities: Opportunity[] = findOpportunities(replayed, merchant);

  // The page asks for the numbers first and the AI's words second, so it never waits on Gemini to show data.
  const wantWords = body.words === true;
  let words = opportunities.map(fallbackOpportunityWords);
  let ai: "gemini" | "rules" = "rules";
  let reason: string | undefined = hasGeminiKey() ? undefined : "AI key not configured";
  if (wantWords && hasGeminiKey() && opportunities.length) {
    const key = merchant.id + merchant.voice + opportunities.map((o) => `${o.id}:${o.proposal.kind === "edit" ? o.proposal.productIds.join("+") : "gap"}`).join("|");
    try {
      const cached = wordsCache.get(key);
      words = cached ?? (await writeOpportunityWords(opportunities, merchant));
      if (!cached) wordsCache.set(key, words);
      ai = "gemini";
    } catch (e) {
      reason = e instanceof Error ? e.message : "AI error";
    }
  }

  if (wantWords) return Response.json({ words: Object.fromEntries(opportunities.map((o, i) => [o.id, words[i]])), ai, reason });

  const prev = before(range);
  const comparable = prev.from >= lastDays(WEEKS * 7, today.getTime()).from;
  const demand = analyse(replayed, merchant);
  const rows = productRows(now);
  return Response.json({
    today: dayOf(today.getTime()),
    earliest: lastDays(WEEKS * 7, today.getTime()).from,
    range: { ...range, days: daysIn(range) },
    now: totals(now),
    // Null when the history doesn't reach back far enough for a fair comparison.
    was: comparable ? totals(within(visits, prev)) : null,
    previous: comparable ? prev : null,
    time: overTime(now, range),
    months: byMonth(visits),
    funnel: funnel(now),
    behaviour: behaviour(now),
    rows,
    combos: combos(now),
    sizeGaps: sizeGaps(rows, merchant),
    insights: findInsights(now, merchant, demand),
    stats: stats(replayed),
    analytics: demand,
    opportunities: opportunities.map((o, i) => ({ ...o, words: words[i] })),
    recent: sessions
      .filter((s) => s.source === "live")
      .slice(-6)
      .reverse()
      .map((s) => ({ text: s.text, at: s.at })),
  });
}
