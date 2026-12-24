// Words shoppers use for clothes, and which catalogue products each word means.
import type { Product, Slot } from "./types";

export const SLOT_ORDER: Slot[] = ["top", "bottom", "footwear", "layer", "accessory"];
export const CORE_SLOTS: Slot[] = ["top", "bottom", "footwear"];

interface Garment {
  key: string;
  slot: Slot;
  words: string; // how shoppers say it (regex source)
  match: RegExp | null; // which product names count; null = anything in the slot
}

// Order matters: "t-shirt" has to be found before "shirt".
export const GARMENTS: Garment[] = [
  { key: "pocket square", slot: "accessory", words: "pocket squares?", match: /pocket square/i },
  { key: "t-shirt", slot: "top", words: "t-?shirts?|tees?", match: /\btee\b/i },
  { key: "overshirt", slot: "layer", words: "overshirts?", match: /overshirt/i },
  { key: "shirt", slot: "top", words: "shirts?", match: /\bshirt\b/i },
  { key: "polo", slot: "top", words: "polos?", match: /polo/i },
  { key: "kurta", slot: "top", words: "kurtas?", match: /kurta/i },
  { key: "jeans", slot: "bottom", words: "jeans", match: /jeans/i },
  { key: "chinos", slot: "bottom", words: "chinos?", match: /chinos/i },
  { key: "trousers", slot: "bottom", words: "trousers?|pants", match: /trousers|chinos/i },
  { key: "loafers", slot: "footwear", words: "loafers?", match: /loafers/i },
  { key: "sneakers", slot: "footwear", words: "sneakers?|trainers", match: /sneakers/i },
  { key: "sandals", slot: "footwear", words: "sandals?|kolhapuris?", match: /sandals/i },
  { key: "shoes", slot: "footwear", words: "shoes?|footwear", match: null },
  { key: "blazer", slot: "layer", words: "blazers?", match: /blazer/i },
  { key: "jacket", slot: "layer", words: "jackets?", match: /jacket|blazer/i },
  { key: "belt", slot: "accessory", words: "belts?", match: /belt/i },
  { key: "watch", slot: "accessory", words: "watch(?:es)?", match: /watch/i },
  { key: "accessories", slot: "accessory", words: "accessor(?:y|ies)", match: null },
];

const ANY_GARMENT = GARMENTS.map((g) => g.words).join("|");
const OWNED = new RegExp(
  `\\b(?:(?:with|matching|matches|match|wear|wearing)\\s+(?:my|this|these)|(?:have|own|got)\\s+(?:a|an|my|this|these|some))\\s+((?:[\\w-]+\\s+){0,2}?)(${ANY_GARMENT})\\b`,
);

export function isKind(p: Product, key: string | undefined): boolean {
  if (!key) return true;
  const g = GARMENTS.find((x) => x.key === key);
  return !g || (g.slot === p.slot && (!g.match || g.match.test(p.name)));
}

/** Finds garments in lower-cased text. Owned ones are kept apart from wanted ones; `unowned` is the text without them. */
export function readGarments(text: string) {
  let rest = text;
  let owned: { garment: Garment; describedAs: string } | null = null;

  const m = rest.match(OWNED);
  if (m) {
    const garment = GARMENTS.find((g) => new RegExp(`^(?:${g.words})$`).test(m[2]));
    if (garment) owned = { garment, describedAs: m[1] };
    rest = rest.replace(m[0], " ");
  }

  const unowned = rest;
  const wanted: Garment[] = [];
  for (const g of GARMENTS) {
    const re = new RegExp(`\\b(?:${g.words})\\b`, "g");
    if (re.test(rest)) {
      if (!wanted.some((w) => w.slot === g.slot)) wanted.push(g);
      rest = rest.replace(re, " ");
    }
  }
  return { owned, wanted, unowned };
}

/** "Slim Formal Trousers" -> "trousers". Taken from the product name, never made up. */
export function noun(p: Product): string {
  const words = p.name.toLowerCase().split(" ");
  return words.at(-1) === "square" ? words.slice(-2).join(" ") : words.at(-1)!;
}
