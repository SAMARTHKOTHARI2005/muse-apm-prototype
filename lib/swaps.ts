// Changing a look after it has been shown. The budget stays a hard limit in every function here.
import { getProduct, merchantOf } from "./catalogue";
import { recommendable } from "./merchants/settings";
import { candidates, priceOf, scoreLook } from "./outfits";
import type { Brief, Product } from "./types";

/** Swaps come from the same store as the look. */
const shelfOf = (ids: string[]): Product[] => {
  const m = merchantOf(ids[0]);
  return m ? recommendable(m) : [];
};
const load = (ids: string[]) => ids.map((id) => getProduct(id)).filter((p): p is Product => !!p);
const fits = (items: Product[], brief: Brief) => brief.budget === null || priceOf(items) <= brief.budget;
const replaceAt = (items: Product[], i: number, p: Product) => items.map((x, j) => (j === i ? p : x));

/** Other products for one piece of a look, best match first, plus how many the budget ruled out. */
export type Want = "any" | "cheaper" | "colour" | "dressier" | "relaxed";
const WANT: Record<Want, (p: Product, now: Product) => boolean> = {
  any: () => true,
  cheaper: (p, now) => p.price < now.price,
  colour: (p, now) => p.colour !== now.colour,
  dressier: (p, now) => p.formality > now.formality,
  relaxed: (p, now) => p.formality < now.formality,
};

export function alternatives(ids: string[], index: number, brief: Brief, max = 4, want: Want = "any"): { options: Product[]; overBudget: number } {
  const items = load(ids);
  const current = items[index];
  if (!current) return { options: [], overBudget: 0 };
  const all = candidates(current.slot, brief, shelfOf(ids)).filter((p) => p.id !== current.id && WANT[want](p, current));
  const affordable = all
    // Already over budget? Then anything that brings the total down is worth showing.
    .filter((p) => fits(replaceAt(items, index, p), brief) || (!fits(items, brief) && p.price < current.price))
    .sort((a, b) => scoreLook(replaceAt(items, index, b), brief) - scoreLook(replaceAt(items, index, a), brief));
  return { options: affordable.slice(0, max), overBudget: all.length - affordable.length };
}

/** One substitution that saves money while hurting the look least. Null if nothing cheaper suits. */
export function cheaperSwap(ids: string[], brief: Brief): { index: number; to: Product; saving: number } | null {
  const items = load(ids);
  const now = scoreLook(items, brief);
  let best: { index: number; to: Product; saving: number } | null = null;
  let bestValue = -Infinity;
  items.forEach((item, index) => {
    for (const to of candidates(item.slot, brief, shelfOf(ids))) {
      const saving = item.price - to.price;
      if (saving < 100) continue;
      const value = scoreLook(replaceAt(items, index, to), brief) - now + saving / 300;
      if (value > bestValue) [best, bestValue] = [{ index, to, saving }, value];
    }
  });
  return best;
}

/** An optional accessory that still fits the budget. Suggested, never added for them. */
export function addOnFor(ids: string[], brief: Brief): Product | null {
  const items = load(ids);
  if (items.length < 2 || items.some((p) => p.slot === "accessory")) return null;
  return (
    candidates("accessory", brief, shelfOf(ids))
      .filter((p) => fits([...items, p], brief))
      .sort((a, b) => scoreLook([...items, b], brief) - scoreLook([...items, a], brief))[0] ?? null
  );
}
