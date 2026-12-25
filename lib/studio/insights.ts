// What the merchant should do next, found by fixed rules in their own numbers. Every sentence is built from counts; if a rule isn't met, nothing is said.
import { getProduct, isAvailable } from "@/lib/catalogue";
import { inr } from "@/lib/explain";
import { recommendable } from "@/lib/merchants/settings";
import type { Merchant } from "@/lib/merchants/types";
import type { Product } from "@/lib/types";
import { colourGaps, type Analytics } from "./analytics";
import { checkHealth } from "./catalogue-check";
import type { Journey } from "./journeys";
import { combos, productRows, sizeGaps } from "./metrics";

export type Action =
  | { kind: "edit"; id: string; label: string }
  | { kind: "pair"; a: string; b: string; label: string }
  | { kind: "browse"; filter: "never" | "incomplete" | "import"; label: string };

export interface Insight {
  id: string;
  topic: string;
  title: string;
  observed: string;
  why: string;
  next: string;
  products: string[];
  action: Action;
  /** Roughly how many visits it touches, for the order they appear in. */
  weight: number;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const list = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const MIN_TRIED = 15;
const MIN_SWAPS = 4;
const MIN_SHOWN = 40;

export function findInsights(js: Journey[], m: Merchant, demand: Analytics): Insight[] {
  const out: Insight[] = [];
  const pool = recommendable(m).filter(isAvailable);
  const sells = new Set(pool.map((p) => p.id));
  const rows = productRows(js);
  const c = combos(js);
  const named = (id: string) => getProduct(id)!;

  // Tried on often, rarely bagged by the people who tried it.
  const tried = new Map<string, { tried: number; kept: number }>();
  for (const j of js) for (const id of new Set(j.tried.flat())) {
    const t = tried.get(id) ?? { tried: 0, kept: 0 };
    t.tried++;
    if (j.added.includes(id)) t.kept++;
    tried.set(id, t);
  }
  const all = [...tried.values()].reduce((n, t) => ({ tried: n.tried + t.tried, kept: n.kept + t.kept }), { tried: 0, kept: 0 });
  const usual = all.tried ? all.kept / all.tried : 0;
  [...tried]
    .filter(([id, t]) => sells.has(id) && t.tried >= MIN_TRIED && t.kept / t.tried < usual * 0.62)
    .sort((a, b) => b[1].tried * usual - b[1].kept - (a[1].tried * usual - a[1].kept))
    .slice(0, 2)
    .forEach(([id, t]) => {
      const p = named(id);
      const peers = pool.filter((q) => q.slot === p.slot && q.id !== id).map((q) => q.price).sort((a, b) => a - b);
      const typical = peers[Math.floor(peers.length / 2)] ?? p.price;
      const dear = p.price > typical * 1.15;
      out.push({
        id: `tried-${id}`, topic: "Tried on, not bought", products: [id], weight: t.tried,
        title: `Shoppers try the ${p.name}, then leave it`,
        observed: `${t.tried} shoppers tried it on and ${t.kept} added it to their bag. That is ${pct(t.kept / t.tried)}, against ${pct(usual)} for everything tried on.`,
        why: `They liked it enough to try it, so something on the page or the price is stopping them.${dear ? ` It costs ${inr(p.price)}, and similar pieces here are usually ${inr(typical)}.` : ""}`,
        next: dear ? "Check the price first, then the photo and description." : "The price is in line with the rest, so look at the photo, description and sizes.",
        action: { kind: "edit", id, label: "Open this product" },
      });
    });

  // The same swap, again and again: a pairing Muse should have started with.
  c.swaps
    .filter((s) => s.count >= MIN_SWAPS && s.with && sells.has(s.b) && sells.has(s.with))
    .slice(0, 2)
    .forEach((s) => {
      const [from, to, lead] = [named(s.a), named(s.b), named(s.with!)];
      out.push({
        id: `swap-${s.a}-${s.b}`, topic: "Changed again and again", products: [s.with!, s.a, s.b], weight: s.count * 6,
        title: `Shoppers swap the ${from.name} for the ${to.name}`,
        observed: `It happened ${s.count} times, most often in looks with the ${lead.name}.`,
        why: "Each swap is a shopper fixing the look themselves. Some won't bother, and leave.",
        next: `Pair the ${lead.name} with the ${to.name}, so Muse starts there.`,
        action: { kind: "pair", a: s.with!, b: s.b, label: "Pair these two" },
      });
    });

  // A colour pairing that does clearly better than the rest.
  const shown = c.colours.filter((x) => x.shown >= MIN_SHOWN && x.top !== x.bottom);
  const typical = shown.reduce((n, x) => n + x.rate * x.shown, 0) / Math.max(1, shown.reduce((n, x) => n + x.shown, 0));
  const best = shown.filter((x) => x.rate > typical * 1.3).sort((a, b) => b.rate - a.rate)[0];
  if (best) {
    const pick = (slot: string, colour: string): Product | undefined => rows.map((r) => named(r.id)).filter((p) => p.slot === slot && p.colour === colour && sells.has(p.id)).sort((a, b) => (rows.find((r) => r.id === b.id)!.added) - (rows.find((r) => r.id === a.id)!.added))[0]; // what sells in that colour
    const [top, bottom] = [pick("top", best.top), pick("bottom", best.bottom)];
    if (top && bottom)
      out.push({
        id: `colour-${best.top}-${best.bottom}`, topic: "A colour pairing that works", products: [top.id, bottom.id], weight: best.shown,
        title: `${best.top[0].toUpperCase()}${best.top.slice(1)} with ${best.bottom} gets the most interest`,
        observed: `${pct(best.rate)} of the ${best.shown} shoppers shown this pairing tried it on or bagged it. Across all pairings it is ${pct(typical)}.`,
        why: "Shoppers respond to the combination, so it is worth showing more often.",
        next: `Pair the ${top.name} with the ${bottom.name}, your best sellers in those colours.`,
        action: { kind: "pair", a: top.id, b: bottom.id, label: "Pair these two" },
      });
  }

  // Shown a lot, but not in every size.
  const gap = sizeGaps(rows, m).filter((g) => sells.has(g.id) && g.shown >= MIN_SHOWN).sort((a, b) => b.shown * (b.out.length / b.of) - a.shown * (a.out.length / a.of))[0];
  if (gap)
    out.push({
      id: `sizes-${gap.id}-${gap.out.join("")}`, topic: "Sizes sold out", products: [gap.id], weight: gap.shown * (gap.out.length / gap.of),
      title: `Sizes are missing from the ${named(gap.id).name}`,
      observed: `Muse suggested it in ${gap.shown} visits, and ${gap.out.length === 1 ? "size" : "sizes"} ${list(gap.out)} ${gap.out.length === 1 ? "is" : "are"} sold out.`,
      why: "Muse never suggests it to a shopper who wears those sizes, so they see one option fewer.",
      next: "Restock those sizes, or update the count if they're back.",
      action: { kind: "edit", id: gap.id, label: "Update stock" },
    });

  const health = checkHealth(m);
  if (health.missing.length) {
    const seen = new Map(rows.map((r) => [r.id, r.shown]));
    const first = [...health.missing].sort((a, b) => (seen.get(b.id) ?? 0) - (seen.get(a.id) ?? 0))[0];
    out.push({
      id: `missing-${first.id}-${health.missing.length}`, topic: "Missing details", products: health.missing.slice(0, 3).map((x) => x.id), weight: 20 + health.missing.length * 4,
      title: health.missing.length === 1 ? `Details are missing from the ${named(first.id).name}` : `${health.missing.length} products are missing details`,
      observed: `Nothing is filled in for ${list(first.what)} on the ${named(first.id).name}.`,
      why: "Muse matches on these details. Without them a piece turns up less often, and Muse can say less about it.",
      next: "Fill them in. Muse uses them straight away.",
      action: health.missing.length === 1 ? { kind: "edit", id: first.id, label: "Add the details" } : { kind: "browse", filter: "incomplete", label: "See these products" },
    });
  }

  const colour = colourGaps(demand)[0];
  if (colour)
    out.push({
      id: `ask-${colour.colour}`, topic: "Asked for, not stocked", products: [], weight: colour.asked,
      title: `Shoppers want more ${colour.colour} than you stock`,
      observed: `${colour.asked} requests named it: ${pct(colour.askedShare)} of all colour requests, against ${pct(colour.shelfShare)} of your tops and jackets.`,
      why: "When a colour runs short, Muse offers the nearest one instead, which is a weaker answer.",
      next: `Consider adding ${colour.colour} pieces. You can check a supplier's file before you buy.`,
      action: { kind: "browse", filter: "import", label: "Check a product file" },
    });

  const never = pool.filter((p) => !rows.some((r) => r.id === p.id));
  if (js.length >= 100 && never.length)
    out.push({
      id: `never-${never.length}`, topic: "Never suggested", products: never.slice(0, 3).map((p) => p.id), weight: never.length,
      title: `${never.length === 1 ? "One product has" : `${never.length} products have`} never come up`,
      observed: `${never.length === 1 ? "1 product is" : `${never.length} products are`} in stock and allowed, but Muse hasn't suggested ${never.length === 1 ? "it" : "any of them"} in this period.`,
      why: "Usually the occasions or dress level are too narrow, or nobody asked for that kind of thing.",
      next: "Check their occasions.",
      action: { kind: "browse", filter: "never", label: "See these products" },
    });

  return out.sort((a, b) => b.weight - a.weight).slice(0, 8);
}
