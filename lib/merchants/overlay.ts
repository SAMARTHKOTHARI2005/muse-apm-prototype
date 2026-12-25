// What a merchant changed in Studio's catalogue: edits to products, and products added from a file.
// Kept apart from the store's own data so every change can be seen, checked and undone.
import { COLOURS } from "@/lib/colours";
import { describeStyle, isStyle } from "@/lib/styles";
import type { Occasion, Product, Slot } from "@/lib/types";
import type { Merchant } from "./types";

export interface ProductPatch {
  name?: string;
  description?: string;
  category?: string;
  price?: number;
  /** The old price, shown struck through. Null removes it. */
  compareAt?: number | null;
  colour?: string;
  fabric?: string;
  fit?: string;
  pattern?: string;
  occasions?: Occasion[];
  styles?: Product["styles"];
  active?: boolean;
  /** Stock by size. */
  stock?: Record<string, number>;
  pairs?: string[];
}

export interface Overlay {
  edits: Record<string, ProductPatch>;
  added: Product[];
  /** When the catalogue was last brought in, for the sync line. */
  syncedAt: number | null;
}

export const NO_OVERLAY: Overlay = { edits: {}, added: [], syncedAt: null };
export const MAX_ADDED = 200;

const NEUTRAL = ["white", "ivory", "beige", "tan", "brown", "black", "grey", "charcoal", "navy", "indigo"];
export const isNeutral = (colour: string) => NEUTRAL.includes(colour);
const SLOTS: Slot[] = ["top", "bottom", "footwear", "layer", "accessory"];
export const OCCASION_IDS: Occasion[] = ["engagement", "festive", "office", "date", "casual"];

const text = (v: unknown, max: number): string | undefined => (typeof v === "string" && v.trim() ? v.replace(/\s+/g, " ").trim().slice(0, max) : undefined);
const whole = (v: unknown, lo: number, hi: number): number | undefined => (typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : undefined);
const from = <T extends string>(v: unknown, allowed: readonly T[]): T[] | undefined => (Array.isArray(v) ? [...new Set(v.filter((x): x is T => (allowed as readonly unknown[]).includes(x)))] : undefined);
const drop = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export function parsePatch(v: unknown, p: Product, ids: Set<string>): ProductPatch {
  const x = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const price = whole(x.price, 1, 1_000_000);
  const was = x.compareAt === null ? null : whole(x.compareAt, 1, 1_000_000);
  const sizes = x.stock && typeof x.stock === "object" ? (x.stock as Record<string, unknown>) : null;
  const stock = sizes ? Object.fromEntries(p.variants.map((s) => [s.size, whole(sizes[s.size], 0, 9999)] as const).filter((e): e is [string, number] => e[1] !== undefined)) : undefined;
  const occasions = from(x.occasions, OCCASION_IDS);
  return drop({
    name: text(x.name, 80),
    description: text(x.description, 600),
    category: text(x.category, 40),
    price,
    compareAt: was === null || was === undefined || was > (price ?? p.price) ? was : undefined,
    colour: COLOURS.includes(x.colour as string) ? (x.colour as string) : undefined,
    fabric: text(x.fabric, 60),
    fit: text(x.fit, 40),
    pattern: text(x.pattern, 40),
    occasions: occasions?.length ? occasions : undefined,
    styles: Array.isArray(x.styles) ? x.styles.filter(isStyle) : undefined,
    active: typeof x.active === "boolean" ? x.active : undefined,
    stock: stock && Object.keys(stock).length ? stock : undefined,
    pairs: Array.isArray(x.pairs) ? [...new Set(x.pairs.filter((id): id is string => typeof id === "string" && ids.has(id) && id !== p.id))].slice(0, 8) : undefined,
  });
}

/** One product from a file or the browser. Null when it can't be sold: no name, price, slot or size. */
export function parseProduct(v: unknown): Product | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const id = typeof x.id === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{1,30}$/.test(x.id) ? x.id.toUpperCase() : null;
  const name = text(x.name, 80), category = text(x.category, 40), price = whole(x.price, 1, 1_000_000);
  const slot = SLOTS.find((s) => s === x.slot);
  const colour = COLOURS.includes(x.colour as string) ? (x.colour as string) : null;
  const variants = (Array.isArray(x.variants) ? x.variants : []).slice(0, 20).flatMap((s) => {
    const size = text((s as Record<string, unknown>)?.size, 8), stock = whole((s as Record<string, unknown>)?.stock, 0, 9999);
    return size && stock !== undefined ? [{ sku: `${id}-${size.replace(/[^A-Za-z0-9.]/g, "")}`, size, stock }] : [];
  });
  if (!id || !name || !category || !price || !slot || !colour || !variants.length) return null;
  const formality = whole(x.formality, 1, 5) ?? 3;
  const image = typeof x.image === "string" && /^(\/images\/|https:\/\/)/.test(x.image) && x.image.length < 400 ? x.image : undefined;
  return drop({
    id, name, slot, category, price, colour, neutral: isNeutral(colour), formality: formality as Product["formality"],
    occasions: from(x.occasions, OCCASION_IDS) ?? [], styles: Array.isArray(x.styles) ? x.styles.filter(isStyle) : [],
    variants, active: x.active !== false, image, description: text(x.description, 600), fit: text(x.fit, 40), fabric: text(x.fabric, 60),
    compareAt: whole(x.compareAt, price + 1, 1_000_000), pattern: text(x.pattern, 40), imported: true,
  });
}

/** The browser holds the overlay in this prototype, so it is checked wherever it is used. */
export function parseOverlay(v: unknown, m: Merchant): Overlay {
  if (!v || typeof v !== "object") return NO_OVERLAY;
  const x = v as Record<string, unknown>;
  const own = new Set(m.products.map((p) => p.id));
  const added = (Array.isArray(x.added) ? x.added : []).slice(0, MAX_ADDED).map(parseProduct).filter((p, i, all): p is Product => !!p && !own.has(p.id) && all.findIndex((q) => q?.id === p.id) === i);
  const every = [...m.products, ...added];
  const ids = new Set(every.map((p) => p.id));
  const raw = (x.edits && typeof x.edits === "object" ? x.edits : {}) as Record<string, unknown>;
  const edits: Overlay["edits"] = {};
  for (const p of every) if (raw[p.id]) {
    const patch = parsePatch(raw[p.id], p, ids);
    if (Object.keys(patch).length) edits[p.id] = patch;
  }
  return { edits, added, syncedAt: typeof x.syncedAt === "number" ? x.syncedAt : null };
}

export function applyPatch(p: Product, patch: ProductPatch | undefined): Product {
  if (!patch) return p;
  const { stock, compareAt, ...rest } = patch;
  const next: Product = { ...p, ...rest, variants: stock ? p.variants.map((v) => ({ ...v, stock: stock[v.size] ?? v.stock })) : p.variants };
  if (compareAt) next.compareAt = compareAt;
  else if (compareAt === null) delete next.compareAt;
  if (rest.colour) next.neutral = isNeutral(rest.colour);
  // Styles the merchant chose are theirs; otherwise read them again from the new facts.
  return rest.styles ? next : describeStyle(next);
}

/** The merchant's catalogue as it stands. Returns the same object when nothing changed. */
export function withOverlay(m: Merchant, o: Overlay): Merchant {
  if (!o.added.length && !Object.keys(o.edits).length) return m;
  return { ...m, products: [...m.products, ...o.added.map(describeStyle)].map((p) => applyPatch(p, o.edits[p.id])) };
}
