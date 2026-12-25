// Product Truth: the only place the app reads products from. IDs are unique across merchants, and each belongs to exactly one.
import { merchants, type Merchant } from "./merchants";
import type { Product } from "./types";

const byId = new Map<string, { product: Product; merchant: Merchant }>();
for (const merchant of merchants)
  for (const product of merchant.products) {
    if (byId.has(product.id)) throw new Error(`Two merchants use the product ID ${product.id}`);
    byId.set(product.id, { product, merchant });
  }

export const getProduct = (id: string): Product | undefined => byId.get(id)?.product;

export const merchantOf = (productId: string): Merchant | undefined => byId.get(productId)?.merchant;

/** True when this merchant sells the product. Everything arriving from a browser goes through this. */
export const sells = (merchant: Merchant, productId: unknown): productId is string => typeof productId === "string" && byId.get(productId)?.merchant.id === merchant.id;

export function isAvailable(p: Product): boolean {
  return p.active && p.variants.some((v) => v.stock > 0);
}

/** Totals come from catalogue records by ID, never from a number passed in by a caller or a model. */
export function totalFor(ids: string[]): number {
  return ids.reduce((sum, id) => {
    const p = getProduct(id);
    if (!p) throw new Error(`Unknown product ID: ${id}`);
    return sum + p.price;
  }, 0);
}
