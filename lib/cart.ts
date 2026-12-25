// Basket rules. The basket stores only SKUs and quantities; names, prices and stock come from the catalogue.
import { getSku } from "./catalogue";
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

/** Adds one of each SKU. Anything unknown, inactive or beyond stock is refused and reported. */
export function addSkus(lines: CartLine[], skus: string[]): { lines: CartLine[]; refused: string[] } {
  const next = lines.map((l) => ({ ...l }));
  const refused: string[] = [];
  for (const sku of skus) {
    const hit = getSku(sku);
    const line = next.find((l) => l.sku === sku);
    if (!hit || !hit.product.active || (line?.qty ?? 0) + 1 > hit.variant.stock) refused.push(sku);
    else if (line) line.qty += 1;
    else next.push({ sku, qty: 1 });
  }
  return { lines: next, refused };
}

export function setQty(lines: CartLine[], sku: string, qty: number): CartLine[] {
  const stock = getSku(sku)?.variant.stock ?? 0;
  const safe = Math.min(Math.max(0, Math.trunc(qty)), stock);
  return lines.map((l) => (l.sku === sku ? { sku, qty: safe } : l)).filter((l) => l.qty > 0);
}

export function priceCart(lines: CartLine[]): { rows: CartRow[]; total: number; count: number; errors: string[] } {
  const rows: CartRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const { sku, qty } of lines) {
    const hit = getSku(sku);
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

/** Puts another SKU where one was, keeping its place and as much of the quantity as there is stock for. Null if it can't be had. */
export function replaceSku(lines: CartLine[], from: string, to: string): CartLine[] | null {
  const hit = getSku(to);
  const line = lines.find((l) => l.sku === from);
  if (!line || !hit || !hit.product.active || !hit.variant.stock) return null;
  if (from === to) return lines;
  const already = lines.find((l) => l.sku === to)?.qty ?? 0;
  const qty = Math.min(line.qty + already, hit.variant.stock);
  return lines.filter((l) => l.sku !== to).map((l) => (l.sku === from ? { sku: to, qty } : l));
}

/** Drops what's gone and lowers what's short, so the shopper can check out. */
export const repairCart = (lines: CartLine[]): CartLine[] =>
  [...new Map(lines.map((l) => [l.sku, l])).values()].flatMap(({ sku, qty }) => {
    const hit = getSku(sku);
    const left = hit?.product.active ? Math.min(qty, hit.variant.stock) : 0;
    return left > 0 ? [{ sku, qty: left }] : [];
  });
