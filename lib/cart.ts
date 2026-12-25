// Basket rules. The basket stores only SKUs and quantities; names, prices and stock come from the catalogue.
import { merchants } from "./merchants";
import type { Product, Variant } from "./types";

export interface CartLine {
  sku: string;
  qty: number;
}

export interface CartRow extends CartLine {
  product: Product;
  variant: Variant;
  lineTotal: number;
}

const bySku = new Map(merchants.flatMap((m) => m.products).flatMap((product) => product.variants.map((variant) => [variant.sku, { product, variant }] as const)));

/** Adds one of each SKU. Anything unknown, inactive or beyond stock is refused and reported. */
export function addSkus(lines: CartLine[], skus: string[]): { lines: CartLine[]; refused: string[] } {
  const next = lines.map((l) => ({ ...l }));
  const refused: string[] = [];
  for (const sku of skus) {
    const hit = bySku.get(sku);
    const line = next.find((l) => l.sku === sku);
    if (!hit || !hit.product.active || (line?.qty ?? 0) + 1 > hit.variant.stock) refused.push(sku);
    else if (line) line.qty += 1;
    else next.push({ sku, qty: 1 });
  }
  return { lines: next, refused };
}

export function setQty(lines: CartLine[], sku: string, qty: number): CartLine[] {
  const stock = bySku.get(sku)?.variant.stock ?? 0;
  const safe = Math.min(Math.max(0, Math.trunc(qty)), stock);
  return lines.map((l) => (l.sku === sku ? { sku, qty: safe } : l)).filter((l) => l.qty > 0);
}

export function priceCart(lines: CartLine[]): { rows: CartRow[]; total: number; count: number; errors: string[] } {
  const rows: CartRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const { sku, qty } of lines) {
    const hit = bySku.get(sku);
    if (!hit || !hit.product.active) errors.push(`${sku} is not in the catalogue`);
    else if (seen.has(sku)) errors.push(`${sku} is listed twice`);
    else if (!Number.isInteger(qty) || qty < 1) errors.push(`${sku} has an invalid quantity`);
    else if (qty > hit.variant.stock) errors.push(`${hit.product.name} (${hit.variant.size}): only ${hit.variant.stock} left`);
    else rows.push({ sku, qty, ...hit, lineTotal: hit.product.price * qty });
    seen.add(sku);
  }
  return { rows, errors, total: rows.reduce((n, r) => n + r.lineTotal, 0), count: rows.reduce((n, r) => n + r.qty, 0) };
}

/** Turns unknown input (saved data, a request body) into cart lines, or null if it isn't one. */
export function parseLines(value: unknown): CartLine[] | null {
  if (!Array.isArray(value) || value.length > 50) return null;
  const ok = value.every((l) => l && typeof l === "object" && typeof l.sku === "string" && typeof l.qty === "number");
  return ok ? value.map(({ sku, qty }) => ({ sku, qty })) : null;
}
