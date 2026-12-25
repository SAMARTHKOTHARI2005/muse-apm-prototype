// Muse Studio: replay recorded briefs, surface lost looks, draft actions. Numbers by code, words by Gemini.
import { hasGeminiKey } from "@/lib/ai/gemini";
import { fallbackOpportunityWords, writeOpportunityWords, type OpportunityWords } from "@/lib/ai/merchant-words";
import { merchantById } from "@/lib/merchants";
import { parseSettings, withSettings } from "@/lib/merchants/settings";
import { OCCASIONS } from "@/lib/occasions";
import { analyse } from "@/lib/studio/analytics";
import { demoSessions, type DemoSession } from "@/lib/studio/demo-sessions";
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

export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => ({}));
  const found = merchantById(body?.merchant);
  if (!found) return Response.json({ error: "Unknown merchant" }, { status: 400 });
  const merchant = withSettings(found, parseSettings(body.settings, found));
  const sessions = [...demoSessions(merchant), ...liveSessions(body?.live)];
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

  return Response.json({
    stats: stats(replayed),
    analytics: analyse(replayed, merchant),
    opportunities: opportunities.map((o, i) => ({ ...o, words: words[i] })),
    recent: sessions
      .filter((s) => s.source === "live")
      .slice(-6)
      .reverse()
      .map((s) => ({ text: s.text, at: s.at })),
  });
}
