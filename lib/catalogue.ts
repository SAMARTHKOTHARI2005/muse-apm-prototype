// Product Truth: the only place the app reads products from.
import raw from "@/data/products.json";
import type { Product } from "./types";

export const products = raw as Product[];

const byId = new Map(products.map((p) => [p.id, p]));

export function getProduct(id: string): Product | undefined {
  return byId.get(id);
}

export function isAvailable(p: Product): boolean {
  return p.active && p.variants.some((v) => v.stock > 0);
}

/** Totals come from catalogue records by ID, never from a number passed in by a caller or a model. */
export function totalFor(ids: string[]): number {
  return ids.reduce((sum, id) => {
    const p = byId.get(id);
    if (!p) throw new Error(`Unknown product ID: ${id}`);
    return sum + p.price;
  }, 0);
}
