// Changing the catalogue from Studio: one product at a time, or many from a file. Only what differs from the store's own data is kept.
import { parsePatch, parseProduct, type Overlay, type ProductPatch } from "@/lib/merchants/overlay";
import type { Merchant } from "@/lib/merchants/types";
import type { Product } from "@/lib/types";

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The product as the store set it up, or as it was in the file. */
export const originalOf = (m: Merchant, o: Overlay, id: string): Product | undefined => m.products.find((p) => p.id === id) ?? o.added.find((p) => p.id === id);

/** What's different between a product as edited and as it started. */
export function changesTo(original: Product, next: Product): ProductPatch {
  const patch: ProductPatch = {};
  for (const k of ["name", "description", "category", "price", "colour", "fabric", "fit", "pattern", "occasions", "styles", "active", "pairs"] as const) if (!same(original[k], next[k])) Object.assign(patch, { [k]: next[k] });
  if (!same(original.compareAt, next.compareAt)) patch.compareAt = next.compareAt ?? null;
  const stock = next.variants.filter((v) => original.variants.find((w) => w.size === v.size)?.stock !== v.stock);
  if (stock.length) patch.stock = Object.fromEntries(stock.map((v) => [v.size, v.stock]));
  return patch;
}

export function withEdit(o: Overlay, id: string, patch: ProductPatch): Overlay {
  const rest = { ...o.edits };
  delete rest[id];
  return { ...o, edits: Object.keys(patch).length ? { ...rest, [id]: patch } : rest };
}

export interface Import {
  overlay: Overlay;
  added: number;
  updated: number;
  /** Rows that passed the check but still can't be sold, such as a colour Muse doesn't know. */
  skipped: string[];
}

/** Brings checked rows into the store. New IDs become products; known IDs are updated. */
export function importProducts(m: Merchant, now: Overlay, rows: Product[], at = Date.now()): Import {
  const out: Import = { overlay: { ...now, syncedAt: at }, added: 0, updated: 0, skipped: [] };
  const every = new Set([...m.products, ...now.added, ...rows].map((p) => p.id.toUpperCase()));
  for (const row of rows) {
    const p = parseProduct(row);
    if (!p) {
      out.skipped.push(row.name);
      continue;
    }
    const known = originalOf(m, out.overlay, p.id);
    if (known) {
      const { stock: _, ...facts } = parsePatch({ ...p, stock: undefined }, known, every);
      const next: Product = { ...known, ...facts, compareAt: p.compareAt, active: known.active, styles: known.styles, pairs: row.pairs ?? known.pairs, variants: known.variants.map((v) => ({ ...v, stock: p.variants.find((w) => w.size === v.size)?.stock ?? 0 })) };
      if (!p.occasions.length) next.occasions = known.occasions;
      out.overlay = withEdit(out.overlay, p.id, changesTo(known, next));
      out.updated++;
    } else {
      out.overlay = { ...out.overlay, added: [...out.overlay.added, p] };
      const pairs = (row.pairs ?? []).filter((id) => every.has(id));
      if (pairs.length) out.overlay = withEdit(out.overlay, p.id, { pairs });
      out.added++;
    }
  }
  return out;
}
