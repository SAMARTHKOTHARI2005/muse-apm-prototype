import { products, type Product } from "@/app/data/products";

export type ShoppingBrief = {
  occasion: string;
  budget: number;
  style: string;
  colours: string;
  fit: string;
  notes: string;
};

export type Outfit = {
  id: string;
  productIds: string[];
  reason: string;
};

/** Deterministic catalogue combinations. No colour, fit, or fabric claims are inferred. */
export function recommendOutfits(brief: ShoppingBrief): Outfit[] {
  const tops = products.filter((product) => product.role === "top");
  const bottoms = products.filter((product) => product.role === "bottom");
  const layers = products.filter((product) => product.role === "layer");
  const outfits: Outfit[] = [];

  for (const top of tops) {
    for (const bottom of bottoms) {
      const base = [top, bottom];
      if (totalPrice(base) <= brief.budget) {
        outfits.push({
          id: `${top.id}+${bottom.id}`,
          productIds: base.map(({ id }) => id),
          reason: `A ${top.category.toLowerCase()} and trousers combination for ${brief.occasion.trim() || "your plans"}. It stays within your budget using products in the current catalogue.`,
        });
      }

      for (const layer of layers) {
        const layered = [...base, layer];
        if (totalPrice(layered) <= brief.budget) {
          outfits.push({
            id: `${top.id}+${bottom.id}+${layer.id}`,
            productIds: layered.map(({ id }) => id),
            reason: `A ${top.category.toLowerCase()} and trousers base with the Modern Overshirt added as a layer, for ${brief.occasion.trim() || "your plans"}.`,
          });
        }
      }
    }
  }

  return outfits.sort((a, b) => totalPrice(getProducts(a.productIds)) - totalPrice(getProducts(b.productIds)));
}

export function getProducts(ids: string[]): Product[] {
  return ids.flatMap((id) => {
    const product = products.find((entry) => entry.id === id);
    return product ? [product] : [];
  });
}

export function totalPrice(items: Product[]): number {
  return items.reduce((sum, product) => sum + product.price, 0);
}

export function getSwapOptions(current: Product, outfit: Outfit, budget: number): Product[] {
  return products.filter((candidate) => {
    if (candidate.id === current.id || candidate.role !== current.role) return false;
    const swappedIds = outfit.productIds.map((id) => id === current.id ? candidate.id : id);
    return totalPrice(getProducts(swappedIds)) <= budget;
  });
}

