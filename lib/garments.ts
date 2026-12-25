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
  // A tee request is answered with knit polos where a store has no tees.
  { key: "t-shirt", slot: "top", words: "t-?shirts?|tees?", match: /polo/i },
  { key: "overshirt", slot: "layer", words: "overshirts?|shackets?", match: /overshirt/i },
  { key: "shirt", slot: "top", words: "shirts?", match: /\bshirt\b/i },
  { key: "polo", slot: "top", words: "polos?", match: /polo/i },
  { key: "kurta", slot: "top", words: "kurtas?", match: /kurta/i },
  { key: "jeans", slot: "bottom", words: "jeans|denims?", match: /jeans/i },
  { key: "chinos", slot: "bottom", words: "chinos?", match: /chinos/i },
  { key: "cargos", slot: "bottom", words: "cargos?", match: /cargo/i },
  { key: "trousers", slot: "bottom", words: "trousers?|pants|pyjamas?", match: /trousers|chinos|pyjama/i },
  { key: "loafers", slot: "footwear", words: "loafers?", match: /loafers/i },
  { key: "sneakers", slot: "footwear", words: "sneakers?|trainers", match: /sneakers/i },
  { key: "juttis", slot: "footwear", words: "juttis?|mojaris?", match: /jutti/i },
  { key: "boots", slot: "footwear", words: "boots?|chukkas?", match: /boots/i },
  { key: "formal shoes", slot: "footwear", words: "oxfords|brogues|monks?|formal shoes|dress shoes", match: /oxfords|brogues|monk/i },
  { key: "sandals", slot: "footwear", words: "sandals?|kolhapuris?|slip-ons?|espadrilles?", match: /sandals|espadrilles/i },
  { key: "shoes", slot: "footwear", words: "shoes?|footwear", match: null },
  { key: "bandhgala", slot: "layer", words: "bandhgalas?|nehru jackets?|jodhpuri", match: /bandhgala/i },
  { key: "blazer", slot: "layer", words: "blazers?|sport coats?", match: /blazer|(?<!bandhgala )jacket/i },
  { key: "jacket", slot: "layer", words: "jackets?", match: /jacket|blazer|overshirt/i },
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
  const name = p.name.toLowerCase();
  if (/monk straps$/.test(name)) return "monk straps";
  if (/ with /.test(name)) return name.split(" with ")[0].split(" ").at(-1)!;
  return name.split(" ").at(-1)!;
}

/** 2 = Indian dress (kurta, bandhgala, juttis), 1 = leans that way (band collar, ikat, drawstring), 0 = Western. Read from the product itself. */
export function tradition(p: Product): 0 | 1 | 2 {
  if (/kurta|bandhgala|sherwani|jutti|mojari|kolhapuri|pyjama|nehru/i.test(p.name)) return 2;
  if (/band-collar|ikat|drawstring|buti|block[- ]print|woven leather sandals/i.test(p.name)) return 1;
  return 0;
}
