// Deterministic outfit builder. No AI here: candidates, budget and totals are all plain code.
import { isAvailable, products, totalFor } from "./catalogue";
import { explainLook } from "./explain";
import { CORE_SLOTS, isKind } from "./garments";
import { wantsRelaxed } from "./occasions";
import { fitMatches } from "./profile";
import type { Brief, Outfit, OutfitResult, Product, Slot } from "./types";

const WANTED = 3;
const REPEAT_PENALTY = 4;

export const priceOf = (items: Product[]) => items.reduce((n, p) => n + p.price, 0);

function scoreItem(p: Product, brief: Brief): number {
  const occasion = brief.occasion && p.occasions.includes(brief.occasion) ? 4 : 0;
  const style = p.styles.filter((s) => brief.styles.includes(s)).length * 2;
  const liked = brief.likeColours?.includes(p.colour) ? 4 : brief.palette?.includes(p.colour) ? 1.5 : 0;
  const fit = fitMatches(p, brief.fit) ? 1 : 0;
  return occasion + style + liked + fit - Math.abs(p.formality - brief.formality) * 1.5;
}

export function scoreLook(items: Product[], brief: Brief): number {
  const colourOf = (slot: Slot) => items.find((p) => p.slot === slot)?.colour ?? (brief.owned?.slot === slot ? brief.owned.colour : null);
  const loud = items.filter((p) => !p.neutral).length;
  let s = items.reduce((sum, p) => sum + scoreItem(p, brief), 0);
  if (loud === 1) s += 1.5; // one accent colour reads as deliberate
  if (loud > 1) s -= 3 * (loud - 1);
  const [top, bottom, layer] = [colourOf("top"), colourOf("bottom"), colourOf("layer")];
  if (top && top === bottom) s -= 4;
  if (layer && (layer === top || layer === bottom)) s -= 3; // a near-miss suit looks like a mistake
  const f = items.map((p) => p.formality);
  s -= (Math.max(...f) - Math.min(...f)) * 1.5; // no gym shoes with a dress shirt
  return s;
}

/** With a profile, a piece counts only if their size is in stock. */
export const inSize = (p: Product, size: string | undefined) => !size || p.variants.some((v) => v.size === size && v.stock > 0);

/** Everything in a slot this shopper could be shown. Swaps use the same rules as new looks. */
export function candidates(slot: Slot, brief: Brief, pool: Product[] = products): Product[] {
  const relaxed = wantsRelaxed(brief) || brief.formality <= 2;
  // With no occasion given, leave out pieces made only for ceremonies unless they asked for that style.
  const everyday = !brief.occasion && !brief.styles.includes("festive") && !brief.kinds?.[slot];
  return pool.filter(
    (p) =>
      p.slot === slot &&
      isAvailable(p) &&
      inSize(p, brief.sizes?.[slot]) &&
      isKind(p, brief.kinds?.[slot]) &&
      (!brief.kindColours?.[slot] || brief.kindColours[slot].includes(p.colour)) &&
      !brief.avoidColours.includes(p.colour) &&
      !brief.exclude?.includes(p.id) &&
      !(relaxed && /\bformal\b/i.test(p.name)) &&
      (!brief.occasion || p.occasions.includes(brief.occasion)) &&
      !(everyday && p.occasions.every((o) => o === "engagement" || o === "festive")),
  );
}

interface Look {
  items: Product[];
  total: number;
  score: number;
}

function pickLooks(looks: Look[], fixedSlots: Slot[]): Look[] {
  // Real choices: lead pieces never repeat, and other repeats cost points.
  const picked: Look[] = [];
  while (picked.length < WANTED) {
    let best: Look | null = null;
    let bestScore = -Infinity;
    for (const look of looks) {
      if (picked.includes(look)) continue;
      const repeats = look.items.filter((i) => picked.some((p) => p.items.includes(i)));
      if (repeats.some((i) => fixedSlots.includes(i.slot))) continue;
      const uses = repeats.reduce((n, i) => n + picked.filter((p) => p.items.includes(i)).length, 0);
      const score = look.score - uses * REPEAT_PENALTY;
      if (score > bestScore) [best, bestScore] = [look, score];
    }
    if (!best) break;
    picked.push(best);
  }
  return picked;
}

/** With room left in the budget, one look gets a blazer or jacket. The others stay lighter. */
function addLayer(picked: Look[], brief: Brief, pool: Product[]): void {
  if (brief.slots || brief.budget === null || brief.formality < 3 || !picked.length) return;
  const look = picked.reduce((a, b) => (b.total < a.total ? b : a));
  const best = candidates("layer", brief, pool)
    .filter((l) => look.total + l.price <= brief.budget! && !look.items.some((i) => i.colour === l.colour && i.slot !== "footwear"))
    .sort((a, b) => scoreLook([...look.items, b], brief) - scoreLook([...look.items, a], brief))[0];
  if (!best) return;
  look.items = [...look.items, best];
  look.total += best.price;
}

export function buildOutfits(brief: Brief, pool: Product[] = products): OutfitResult {
  const slots = brief.slots?.length ? brief.slots : CORE_SLOTS;
  const options = slots.map((slot) => candidates(slot, brief, pool));

  const looks: Look[] = options
    .reduce<Product[][]>((combos, opts) => combos.flatMap((c) => opts.map((p) => [...c, p])), [[]])
    .map((items) => ({ items, total: priceOf(items), score: scoreLook(items, brief) }))
    .sort((a, b) => b.score - a.score || a.total - b.total);

  // Tops and bottoms must differ between looks. If they named a garment we stock one or two of
  // (say, a kurta), that piece may repeat and the rest changes around it.
  const lead = slots.filter((s) => s === "top" || s === "bottom");
  const fixed = (lead.length ? lead : slots.slice(0, 1)).filter(
    (s) => !((brief.kinds?.[s] || brief.kindColours?.[s]) && options[slots.indexOf(s)].length < WANTED && slots.length > 1),
  );

  const { budget } = brief;
  const picked = pickLooks(budget === null ? looks : looks.filter((l) => l.total <= budget), fixed);
  const enough = picked.length === WANTED;
  const limit = !enough && budget !== null && pickLooks(looks, fixed).length > picked.length ? "budget" : "catalogue";

  addLayer(picked, brief, pool);
  const outfits: Outfit[] = picked.map(({ items, total }) => ({ items, total, reasons: explainLook(items, brief) }));
  if (enough) return { status: "ok", outfits };
  return { status: "limited", outfits, limit, cheapestTotal: looks.length ? Math.min(...looks.map((l) => l.total)) : null };
}

/** Last gate before anything reaches the shopper. An LLM's picks will have to pass this too. */
export function validateOutfit(outfit: Outfit, brief: Brief): string[] {
  const errors: string[] = [];
  if (outfit.items.length === 0) errors.push("a look needs at least one piece");
  for (const item of outfit.items) {
    const real = products.find((p) => p.id === item.id);
    if (!real) { errors.push(`${item.id} is not in the catalogue`); continue; }
    if (real.price !== item.price) errors.push(`${item.id} price does not match the catalogue`);
    if (!isAvailable(real)) errors.push(`${item.id} is out of stock`);
    if (brief.avoidColours.includes(real.colour)) errors.push(`${item.id} is a colour they asked to avoid`);
  }
  if (errors.length) return errors;
  const total = totalFor(outfit.items.map((i) => i.id));
  if (total !== outfit.total) errors.push(`total ${outfit.total} should be ${total}`);
  if (brief.budget !== null && total > brief.budget) errors.push("over budget");
  if (new Set(outfit.items.map((i) => i.slot)).size !== outfit.items.length) errors.push("two pieces for the same slot");
  return errors;
}
