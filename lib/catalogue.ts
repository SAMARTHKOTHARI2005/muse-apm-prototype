// Product Truth: the only place the app reads products from. IDs are unique across merchants, and each belongs to exactly one.
import { merchants, type Merchant } from "./merchants";
import type { Product, Variant } from "./types";

export interface Catalogue {
  byId: Map<string, { product: Product; merchant: Merchant }>;
  bySku: Map<string, { product: Product; variant: Variant }>;
}

function indexOf(list: Merchant[]): Catalogue {
  const byId: Catalogue["byId"] = new Map();
  const bySku: Catalogue["bySku"] = new Map();
  for (const merchant of list)
    for (const product of merchant.products) {
      if (byId.has(product.id)) throw new Error(`Two merchants use the product ID ${product.id}`);
      byId.set(product.id, { product, merchant });
      for (const variant of product.variants) bySku.set(variant.sku, { product, variant });
    }
  return { byId, bySku };
}

const asShipped = indexOf(merchants);

/** Everyone's products, with one merchant's as they are now: edited prices, stock and added products included. */
export const catalogueWith = (m: Merchant): Catalogue => indexOf(merchants.map((x) => (x.id === m.id ? m : x)));

// Which version of the catalogue "now" means. In a browser tab it is whatever the open store last showed;
// on the server each request has its own (lib/server/live.ts), so two merchants' edits can never mix.
let current: () => Catalogue = () => asShipped;
export const setCatalogueSource = (source: () => Catalogue | undefined) => {
  current = () => source() ?? asShipped;
};

const shown = new Map<string, Merchant>();
/** The browser calls this when a store opens or its merchant changes something in Studio. */
export function showCatalogue(m: Merchant) {
  if (typeof window === "undefined" || shown.get(m.id) === m) return;
  shown.set(m.id, m);
  const now = indexOf(merchants.map((x) => shown.get(x.id) ?? x));
  setCatalogueSource(() => now);
}

export const getProduct = (id: string): Product | undefined => current().byId.get(id)?.product;
export const getSku = (sku: string): { product: Product; variant: Variant } | undefined => current().bySku.get(sku);

export const merchantOf = (productId: string): Merchant | undefined => current().byId.get(productId)?.merchant;

/** True when this merchant sells the product. Everything arriving from a browser goes through this. */
export const sells = (merchant: Merchant, productId: unknown): productId is string => typeof productId === "string" && merchantOf(productId)?.id === merchant.id;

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
