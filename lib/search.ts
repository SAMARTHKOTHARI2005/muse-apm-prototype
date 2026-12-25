// Plain product search: every word must match something about the product; name matches rank first.
import type { Merchant } from "./merchants/types";
import type { Product } from "./types";

const SYNONYMS: Record<string, string> = {
  shoe: "footwear", shoes: "footwear", footwear: "footwear", sneaker: "sneakers", pant: "trousers", pants: "trousers",
  trouser: "trousers", chino: "chinos", jean: "jeans", denim: "jeans", tshirt: "polo", "t-shirt": "polo", tee: "polo",
  jacket: "layer", jackets: "layer", suit: "blazer", coat: "blazer", wedding: "engagement", shaadi: "engagement",
  sangeet: "festive", diwali: "festive", mehendi: "festive", ethnic: "festive", work: "office", formal: "office",
  grey: "grey", gray: "grey", cream: "ivory", offwhite: "ivory", maroon: "maroon", blue: "blue",
};

function haystack(p: Product) {
  return {
    name: p.name.toLowerCase(),
    rest: [p.category, p.colour, p.fabric, p.fit, p.description, p.slot, ...p.styles, ...p.occasions].join(" ").toLowerCase(),
  };
}
const indexes = new WeakMap<Merchant, ({ p: Product } & ReturnType<typeof haystack>)[]>();
function indexOf(m: Merchant) {
  let index = indexes.get(m);
  if (!index) indexes.set(m, (index = m.products.map((p) => ({ p, ...haystack(p) }))));
  return index;
}

export function searchProducts(merchant: Merchant, query: string, limit = 8): Product[] {
  const words = query.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  return indexOf(merchant).map(({ p, name, rest }) => {
    let score = 0;
    for (const raw of words) {
      const forms = [raw, raw.replace(/s$/, ""), SYNONYMS[raw]].filter(Boolean) as string[];
      if (forms.some((w) => name.includes(w))) score += 3;
      else if (forms.some((w) => rest.includes(w) || (w === "blue" && rest.includes("navy")))) score += 1;
      else return { p, score: -1 };
    }
    return { p, score: score + (p.active ? 0.5 : 0) };
  })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.p.price - b.p.price)
    .slice(0, limit)
    .map((r) => r.p);
}
