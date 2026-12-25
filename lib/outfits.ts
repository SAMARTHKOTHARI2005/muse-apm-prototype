// Deterministic outfit builder. No AI here: candidates, budget and totals are all plain code.
import { getProduct, isAvailable, merchantOf, totalFor } from "./catalogue";
import { explainLook } from "./explain";
import { CORE_SLOTS, isKind, tradition } from "./garments";
import { wantsRelaxed } from "./occasions";
import { fitMatches } from "./profile";
import { wornByAnyone } from "./styles";
import { toneOf } from "./colours";
import type { Brief, Outfit, OutfitResult, Product, Slot } from "./types";

const WANTED = 3;
const REPEAT_PENALTY = 4;

/** What one turn asks of the engine, on top of the brief. */
export interface BuildOptions {
  /** Pieces that stay exactly as they are this turn. */
  hold?: string[];
  /** The look being adjusted: staying close to it is worth something. */
  near?: string[];
  /** "More premium": every look must cost at least this, and richer pieces rank higher. */
  minTotal?: number;
  rich?: boolean;
  /** "Cheaper shoes": limits on the pieces being changed. */
  priceAim?: Partial<Record<Slot, { below?: number; above?: number }>>;
}

export const priceOf = (items: Product[]) => items.reduce((n, p) => n + p.price, 0);

/** An engagement in traditional dress may borrow festive pieces: a jutti isn't out of place because the occasion is dressier. */
function suitsOccasion(p: Product, brief: Brief): boolean {
  if (!brief.occasion || p.occasions.includes(brief.occasion)) return true;
  return brief.occasion === "engagement" && !!brief.direction && brief.direction !== "contemporary" && tradition(p) > 0 && p.occasions.includes("festive");
}

/** A stated direction is a rule, not a preference. */
export function suitsDirection(p: Product, brief: Brief): boolean {
  const t = tradition(p);
  switch (brief.direction) {
    case "traditional":
      // A named garment ("a traditional shirt") only has to lean Indian.
      if (p.slot === "top") return brief.kinds?.top ? t > 0 : t === 2;
      // A jacket they asked for by name is their choice to make, even over a kurta.
      if (p.slot === "layer") return t === 2 || !!brief.kinds?.layer;
      return p.slot !== "footwear" || !/sneakers|plimsolls/i.test(p.name);
    case "contemporary":
      return t < 2;
    case "fusion":
      return p.slot === "top" ? t > 0 : p.slot === "bottom" ? t === 0 : true;
    default:
      return true;
  }
}

function scoreItem(p: Product, brief: Brief): number {
  const occasion = brief.occasion && suitsOccasion(p, brief) ? 4 : 0;
  const style = p.styles.filter((s) => brief.styles.includes(s)).length * 2;
  const liked = brief.likeColours?.includes(p.colour) ? 4 : brief.palette?.includes(p.colour) ? 1.5 : 0;
  const cloth = brief.fabrics?.some((f) => `${p.name} ${p.fabric ?? ""}`.toLowerCase().includes(f)) ? 6 : 0;
  const fit = (fitMatches(p, brief.fit) ? 1 : 0) + cloth;
  // Asked for traditional: a drawstring trouser or a jutti is right even though it isn't "dressy" by Western rules.
  // Open sandals only lean that way, so for a dressy occasion they are judged like any other shoe.
  const t = tradition(p);
  const indian = brief.direction === "traditional" && !(p.slot === "footwear" && t < 2) ? t : 0;
  // Small nudges, always weaker than what the shopper asked for: their usual tastes first, then the merchant's priorities.
  const taste = (brief.favourites?.includes(p.category) ? 1.5 : 0) - (brief.dislikes ? p.styles.filter((s) => brief.dislikes!.includes(s)).length * 2 : 0) + (brief.leaning && wornByAnyone(p) ? 3 : 0);
  const rules = merchantOf(p.id)?.rules;
  const house = rules ? (rules.priority.includes(p.category) ? 1 : 0) + (p.styles.some((s) => rules.aesthetics.includes(s)) ? 1 : 0) : 0;
  return taste + house + occasion + style + liked + fit + indian * 3 - Math.abs(p.formality - brief.formality) * (indian ? 0.5 : 1.5);
}

export function scoreLook(items: Product[], brief: Brief): number {
  const colourOf = (slot: Slot) => items.find((p) => p.slot === slot)?.colour ?? (brief.owned?.slot === slot ? brief.owned.colour : null);
  const loud = items.filter((p) => !p.neutral).length;
  let s = items.reduce((sum, p) => sum + scoreItem(p, brief), 0);
  s += items.filter((p) => p.pairs?.some((id) => items.some((q) => q.id === id))).length * 1.5; // the merchant says these go together
  if (loud === 1) s += 1.5; // one accent colour reads as deliberate
  if (loud > 1) s -= 3 * (loud - 1);
  const [top, bottom, layer] = [colourOf("top"), colourOf("bottom"), colourOf("layer")];
  if (brief.goal === "taller") {
    // One long line: similar tones top to bottom and vertical detail. Horizontal stripes cut across it.
    if (top && bottom && toneOf(top) === toneOf(bottom)) s += 5;
    if (items.some((p) => /pinstripe|pleated|ribbed|striped band|woven stripe/i.test(p.name))) s += 2;
    if (items.some((p) => /rugby|check|cabana/i.test(p.name))) s -= 5;
  } else if (top && top === bottom) s -= 4;
  if (layer && (layer === top || layer === bottom)) s -= 3; // a near-miss suit looks like a mistake
  const f = items.filter((p, i) => i === 0 || brief.direction !== "traditional" || !tradition(p)).map((p) => p.formality);
  s -= (Math.max(...f) - Math.min(...f)) * 1.5; // no gym shoes with a dress shirt
  return s;
}

/** With a profile, a piece counts only if their size is in stock. */
export const inSize = (p: Product, size: string | undefined) => !size || p.variants.some((v) => v.size === size && v.stock > 0);

/** Everything in a slot this shopper could be shown. Swaps use the same rules as new looks. */
export function candidates(slot: Slot, brief: Brief, pool: Product[]): Product[] {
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
      suitsOccasion(p, brief) &&
      suitsDirection(p, brief) &&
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

/** `pool` is one merchant's catalogue: a look never mixes stores. */
export function buildOutfits(brief: Brief, pool: Product[], opts: BuildOptions = {}): OutfitResult {
  const kept = [...(opts.hold ?? []), ...(brief.pinned ?? [])].map((id) => getProduct(id)).filter((p): p is Product => !!p && pool.includes(p) && isAvailable(p));
  const keptIn = (slot: Slot) => kept.find((p) => p.slot === slot);
  const slots = brief.slots?.length ? brief.slots : CORE_SLOTS;
  const options = slots.map((slot) => {
    const keep = keptIn(slot);
    if (keep) return [keep];
    const aim = opts.priceAim?.[slot];
    return candidates(slot, brief, pool).filter((p) => (aim?.below === undefined || p.price < aim.below) && (aim?.above === undefined || p.price > aim.above));
  });
  const score = (items: Product[]) =>
    scoreLook(items, brief) +
    items.filter((p) => opts.near?.includes(p.id)).length * 2.5 +
    (opts.rich ? priceOf(items) / 350 : 0);

  const looks: Look[] = options
    .reduce<Product[][]>((combos, opts) => combos.flatMap((c) => opts.map((p) => [...c, p])), [[]])
    .map((items) => ({ items, total: priceOf(items), score: score(items) }))
    .filter((l) => !opts.minTotal || l.total >= opts.minTotal)
    .sort((a, b) => b.score - a.score || a.total - b.total);

  // Tops and bottoms must differ between looks. If they named a garment we stock one or two of
  // (say, a kurta), that piece may repeat and the rest changes around it.
  const open = slots.filter((s) => !keptIn(s));
  const lead = open.filter((s) => s === "top" || s === "bottom");
  const fixed = (lead.length ? lead : open.slice(0, 1)).filter(
    (s) => !((brief.kinds?.[s] || brief.kindColours?.[s]) && options[slots.indexOf(s)].length < WANTED && slots.length > 1),
  );

  const { budget } = brief;
  const picked = pickLooks(budget === null ? looks : looks.filter((l) => l.total <= budget), fixed);
  const enough = picked.length === WANTED;
  const limit = !enough && budget !== null && pickLooks(looks, fixed).length > picked.length ? "budget" : "catalogue";

  if (!kept.length) addLayer(picked, brief, pool);
  const outfits: Outfit[] = picked.map(({ items, total }) => ({ items, total, reasons: explainLook(items, brief) }));
  const considered = { pieces: options.reduce((n, o) => n + o.length, 0), compared: looks.length };
  if (enough) return { status: "ok", outfits, ...considered };
  // Nothing fits the budget: the lowest-priced look there is, then the best match within a tenth of it.
  const floor = looks.length ? Math.min(...looks.map((l) => l.total)) : 0;
  const lowest = looks.find((l) => l.total === floor); // looks run best first, so this is the best at that price
  const near = !picked.length && limit === "budget" && lowest ? [lowest, ...pickLooks(looks.filter((l) => l !== lowest && l.total <= floor * 1.1), fixed).slice(0, 1)] : [];
  const nearest: Outfit[] = near.map(({ items, total }) => ({ items, total, reasons: explainLook(items, brief) }));
  return { status: "limited", outfits, nearest, ...considered, limit, cheapestTotal: looks.length ? Math.min(...looks.map((l) => l.total)) : null };
}

/** Last gate before anything reaches the shopper. An LLM's picks will have to pass this too. */
export function validateOutfit(outfit: Outfit, brief: Brief): string[] {
  const errors: string[] = [];
  if (outfit.items.length === 0) errors.push("a look needs at least one piece");
  for (const item of outfit.items) {
    const real = getProduct(item.id);
    if (!real) { errors.push(`${item.id} is not in the catalogue`); continue; }
    if (real.price !== item.price) errors.push(`${item.id} price does not match the catalogue`);
    if (!isAvailable(real)) errors.push(`${item.id} is out of stock`);
    if (brief.avoidColours.includes(real.colour)) errors.push(`${item.id} is a colour they asked to avoid`);
  }
  if (new Set(outfit.items.map((i) => merchantOf(i.id))).size > 1) errors.push("pieces from different merchants");
  if (errors.length) return errors;
  const total = totalFor(outfit.items.map((i) => i.id));
  if (total !== outfit.total) errors.push(`total ${outfit.total} should be ${total}`);
  if (brief.budget !== null && total > brief.budget) errors.push("over budget");
  if (new Set(outfit.items.map((i) => i.slot)).size !== outfit.items.length) errors.push("two pieces for the same slot");
  return errors;
}
