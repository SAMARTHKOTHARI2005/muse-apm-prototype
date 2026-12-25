// Catalogue quality: how well Muse can work with what a merchant stocks, and what a new CSV would change.
import { isAvailable } from "@/lib/catalogue";
import { COLOURS } from "@/lib/colours";
import { GARMENTS, SLOT_ORDER } from "@/lib/garments";
import { recommendable } from "@/lib/merchants/settings";
import type { Merchant } from "@/lib/merchants/types";
import { OCCASIONS } from "@/lib/occasions";
import { buildOutfits, inSize } from "@/lib/outfits";
import type { Occasion, Product, Slot, Style } from "@/lib/types";
import type { DemoSession } from "./demo-sessions";

export const CORE: Slot[] = ["top", "bottom", "footwear", "layer"];

export interface Health {
  /** Products with every detail Muse uses. */
  complete: number;
  total: number;
  missing: { id: string; what: string[] }[];
  soldOut: string[];
  /** Pieces in stock per occasion and kind. */
  coverage: { occasion: Occasion; counts: Record<string, number>; looks: number }[];
  /** For each clothing size, how many tops and bottoms are in stock in it. */
  sizes: { label: string; tops: number; bottoms: number; share: number }[];
}

const DETAILS: [string, (p: Product) => boolean][] = [
  ["photo", (p) => !!p.image],
  ["description", (p) => !!p.description],
  ["fabric", (p) => !!p.fabric],
  ["fit", (p) => p.slot === "footwear" || !!p.fit],
  ["a colour Muse knows", (p) => COLOURS.includes(p.colour)],
  ["occasions", (p) => p.occasions.length > 0],
  ["sizes", (p) => p.variants.length > 0],
  ["styles", (p) => p.styles.length > 0],
];
/** The details Muse uses that this product doesn't have. */
export const missingFrom = (p: Product): string[] => DETAILS.filter(([, ok]) => !ok(p)).map(([what]) => what);

export function checkHealth(m: Merchant): Health {
  const pool = recommendable(m);
  const missing = pool.map((p) => ({ id: p.id, what: missingFrom(p) })).filter((x) => x.what.length);
  const stocked = pool.filter(isAvailable);
  return {
    complete: pool.length - missing.length,
    total: pool.length,
    missing,
    soldOut: pool.filter((p) => !isAvailable(p)).map((p) => p.id),
    coverage: m.muse.occasions.map(({ id }) => ({
      occasion: id,
      counts: Object.fromEntries(CORE.map((s) => [s, stocked.filter((p) => p.slot === s && p.occasions.includes(id)).length])),
      looks: buildOutfits({ occasion: id, budget: null, styles: [], avoidColours: [], formality: OCCASIONS[id].formality }, pool).outfits.length,
    })),
    // The merchant's own chart, smallest to largest: each top size with the trouser size at the same step.
    sizes: m.sizing.top.map((band, i, all) => {
      const at = Math.round((i / Math.max(1, all.length - 1)) * (m.sizing.bottom.length - 1));
      const s = { top: band.size, bottom: m.sizing.bottom[at].size };
      const tops = stocked.filter((p) => p.slot === "top");
      const bottoms = stocked.filter((p) => p.slot === "bottom");
      const [t, b] = [tops.filter((p) => inSize(p, s.top)).length, bottoms.filter((p) => inSize(p, s.bottom)).length];
      return { label: `${s.top} / ${s.bottom}`, tops: t, bottoms: b, share: (t + b) / Math.max(1, tops.length + bottoms.length) };
    }),
  };
}

// ---- CSV ----

/** Reads CSV with quoted fields, embedded commas and newlines. */
export function readCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f.trim())) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim())) rows.push(row);
  return rows;
}

export const COLUMNS = ["id", "name", "type", "price", "colour", "occasions", "sizes", "fabric", "fit", "description", "image", "was", "pattern", "pairs", "category"] as const;
const ALIASES: Record<string, (typeof COLUMNS)[number]> = {
  sku: "id", "product id": "id", handle: "id", title: "name", "product name": "name", slot: "type", "product type": "type", mrp: "price", "variant price": "price",
  color: "colour", occasion: "occasions", size: "sizes", stock: "sizes", material: "fabric", body: "description", "image src": "image", "image url": "image", photo: "image",
  "compare at price": "was", "variant compare at price": "was", "old price": "was", "goes with": "pairs",
};

export interface Issue {
  row: number; // as numbered in a spreadsheet
  level: "error" | "warning";
  text: string;
}
export interface CsvReport {
  columns: string[];
  missingColumns: string[];
  rows: number;
  products: Product[];
  issues: Issue[];
}

const MAX_ROWS = 2000;
const list = (s: string) => s.split(/[|;/]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
/** "S:4|M:0" gives sizes with stock. "S|M|L" gives sizes only, and stock is unknown. */
const readSizes = (s: string) => s.split(/[|;]/).map((x) => x.trim()).filter(Boolean).map((x) => { const [size, n] = x.split(":").map((y) => y.trim()); return { size, stock: n === undefined ? null : Number(n) }; });

export function slotFor(type: string, name: string): Slot | null {
  const t = type.trim().toLowerCase();
  if ((SLOT_ORDER as string[]).includes(t)) return t as Slot;
  const hit = (s: string) => GARMENTS.find((g) => new RegExp(`\\b(?:${g.words})\\b`).test(s));
  return (hit(t) ?? hit(name.toLowerCase()))?.slot ?? null;
}

const stem = (s: string) => s.toLowerCase().replace(/(?:es|s)$/, "");
const KIND: Partial<Record<Slot, string>> = { top: "Tops", bottom: "Bottoms", footwear: "Shoes", layer: "Jackets", accessory: "Accessories" };
/** The store's own name for this kind of thing when it has one, so rules about a category cover new products too. */
function categoryFor(said: string, slot: Slot, m: Merchant): string {
  if (!said || said.toLowerCase() === slot) return KIND[slot] ?? slot;
  return m.products.find((p) => stem(p.category) === stem(said))?.category ?? said[0].toUpperCase() + said.slice(1);
}

/** Checks every row the way Muse would use it. Errors keep a product out; warnings make it weaker. */
export function checkCsv(text: string, m: Merchant): CsvReport {
  const [head = [], ...body] = readCsv(text);
  const columns = head.map((h) => { const k = h.trim().toLowerCase(); return (COLUMNS as readonly string[]).includes(k) ? k : (ALIASES[k] ?? k); });
  const missingColumns = ["id", "name", "price", "colour", "sizes"].filter((c) => !columns.includes(c));
  const report: CsvReport = { columns, missingColumns, rows: body.length, products: [], issues: [] };
  if (missingColumns.length) return report;
  if (body.length > MAX_ROWS) report.issues.push({ row: MAX_ROWS + 2, level: "warning", text: `Only the first ${MAX_ROWS.toLocaleString("en-IN")} rows were checked` });
  const ids = new Set(m.products.map((p) => p.id));
  const seen = new Set<string>();
  const expected = { top: m.sizing.top, bottom: m.sizing.bottom, layer: m.sizing.layer } as Partial<Record<Slot, { size: string }[]>>;

  body.slice(0, MAX_ROWS).forEach((cells, i) => {
    const row = i + 2;
    const get = (c: string) => (cells[columns.indexOf(c)] ?? "").trim();
    const errors: string[] = [], warnings: string[] = [];
    const [id, name] = [get("id"), get("name")];
    if (!id) errors.push("has no ID");
    else if (seen.has(id)) errors.push(`repeats the ID ${id}`);
    seen.add(id);
    if (!name) errors.push("has no name");
    const price = Number(get("price").replace(/[₹,\s]|rs\.?/gi, ""));
    if (!Number.isFinite(price) || price <= 0) errors.push(`has no usable price ("${get("price")}")`);
    const was = Number(get("was").replace(/[₹,\s]|rs\.?/gi, "")) || 0;
    if (get("was") && was <= price) warnings.push("has an old price that isn't higher than the price, so no reduction is shown");
    const slot = slotFor(get("type") || get("category"), name);
    if (!slot) errors.push("is a kind of garment Muse can't place. Add a type such as shirt, trousers or shoes");
    const colourSaid = get("colour").toLowerCase();
    const known = COLOURS.includes(colourSaid) ? colourSaid : COLOURS.find((c) => colourSaid.split(/\W+/).includes(c));
    const colour = known ?? colourSaid;
    if (!colourSaid) errors.push("has no colour");
    else if (!known) {
      const near = COLOURS.filter((c) => c.split(" ").includes(colourSaid));
      errors.push(`uses the colour "${colourSaid}", which Muse doesn't know${near.length ? `. Try ${near.slice(0, 2).join(" or ")}` : ""}`);
    } else if (known !== colourSaid) warnings.push(`uses the colour "${colourSaid}", so Muse will treat it as ${known}`);
    const sizes = readSizes(get("sizes"));
    if (!sizes.length) errors.push("has no sizes");
    else {
      if (sizes.some((s) => s.stock !== null && (!Number.isInteger(s.stock) || s.stock < 0))) errors.push("has stock that isn't a whole number");
      if (sizes.some((s) => s.stock === null)) warnings.push("has sizes but no stock counts, so it is treated as in stock");
      const chart = slot && expected[slot];
      if (chart && !sizes.some((s) => chart.some((c) => c.size === s.size))) warnings.push(`has sizes that aren't on your size chart (${sizes.map((s) => s.size).join(", ")})`);
    }
    const said = list(get("occasions"));
    const occasions = said.filter((o): o is Occasion => Object.hasOwn(OCCASIONS, o));
    if (!said.length) warnings.push("has no occasions, so it will only appear when someone asks for that garment");
    else if (occasions.length < said.length) warnings.push(`has occasions Muse doesn't use (${said.filter((o) => !Object.hasOwn(OCCASIONS, o)).join(", ")})`);
    if (!get("image")) warnings.push("has no photo");
    if (!get("fabric")) warnings.push("has no fabric");
    if (!get("description")) warnings.push("has no description");
    if (ids.has(id)) warnings.push("matches a product you already have, so it would update it");

    for (const text of errors) report.issues.push({ row, level: "error", text });
    for (const text of warnings) report.issues.push({ row, level: "warning", text });
    if (errors.length || !slot) return;
    const dressy = occasions.length ? Math.max(...occasions.map((o) => OCCASIONS[o].formality)) : 2;
    report.products.push({
      id, name, slot, category: categoryFor(get("category") || get("type"), slot, m), price: Math.round(price), colour,
      neutral: ["white", "ivory", "beige", "black", "navy", "grey", "charcoal", "brown", "tan"].includes(colour),
      formality: Math.min(5, Math.max(1, dressy)) as Product["formality"],
      occasions, styles: (occasions.includes("festive") ? ["festive"] : ["classic"]) as Style[],
      variants: sizes.map((s) => ({ sku: `${id}-${s.size}`, size: s.size, stock: s.stock ?? 1 })),
      active: true, image: get("image") || undefined, description: get("description") || undefined, fit: get("fit") || undefined, fabric: get("fabric") || undefined,
      compareAt: was > price ? Math.round(was) : undefined, pattern: get("pattern").toLowerCase() || undefined, pairs: get("pairs") ? get("pairs").split(/[|;]/).map((x) => x.trim().toUpperCase()).filter(Boolean) : undefined,
    });
  });
  return report;
}

/** Replays the shoppers Muse couldn't serve against the catalogue plus these products. */
export function whatIf(m: Merchant, added: Product[], sessions: DemoSession[]): { lostBefore: number; lostAfter: number; stake: number } {
  const now = recommendable(m);
  const ids = new Set(added.map((p) => p.id));
  const then = [...now.filter((p) => !ids.has(p.id)), ...added];
  const lost = sessions.filter((s) => !buildOutfits(s.brief, now).outfits.length);
  const still = lost.filter((s) => !buildOutfits(s.brief, then).outfits.length);
  const won = lost.filter((s) => !still.includes(s));
  return { lostBefore: lost.length, lostAfter: still.length, stake: won.reduce((n, s) => n + (s.brief.budget ?? 0), 0) };
}

const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));

/** This merchant's catalogue as the CSV that checkCsv reads. */
export const toCsv = (m: Merchant) =>
  [COLUMNS.join(","), ...m.products.map((p) => [p.id, p.name, p.slot, p.price, p.colour, p.occasions.join("|"), p.variants.map((v) => `${v.size}:${v.stock}`).join("|"), p.fabric ?? "", p.fit ?? "", p.description ?? "", p.image ?? "", p.compareAt ?? "", p.pattern ?? "", (p.pairs ?? []).join("|"), p.category].map(cell).join(","))].join("\n") + "\n";

/** A file with the mistakes merchants really make, priced for this store, so the checker can be tried without one. */
export function exampleCsv(m: Merchant): string {
  const k = m.demo.budgetScale;
  const sizes = (bands: { size: string }[]) => bands.map((b) => `${b.size}:4`).join("|");
  const [top, bottom, feet] = [sizes(m.sizing.top), sizes(m.sizing.bottom), "7:3|8:3|9:3|10:3|11:3"];
  const rows: (string | number)[][] = [
    ["NEW-01", "Printed cotton festive kurta", "kurta", 799 * k, "sage", "festive|engagement", top, "Cotton", "regular", "Block-printed kurta with a band collar", ""],
    ["NEW-02", "Straight cotton trousers", "trousers", 899 * k, "ivory", "festive|engagement|office", bottom, "Cotton twill", "regular", "Flat-front trousers with a clean hem", ""],
    ["NEW-03", "Everyday leather juttis", "juttis", 899 * k, "tan", "festive|engagement|casual", feet, "Leather", "", "Soft juttis with a cushioned sole", ""],
    ["NEW-04", "Festive short kurta", "kurta", 899 * k, "dusty pink", "festive", top, "", "regular", "", ""],
    ["NEW-05", "Linen shirt", "shirt", "", "white", "casual", top, "Linen", "relaxed", "Relaxed linen shirt", ""],
    ["NEW-05", "Washed linen shirt", "shirt", 1299 * k, "navy", "casual", top, "Linen", "relaxed", "Relaxed linen shirt", ""],
    ["NEW-07", "Gift card", "", 1000 * k, "white", "", "One size", "", "", "", ""],
    ["NEW-08", "Oxford shirt", "shirt", 1499 * k, "blue", "office|brunch", "S|M|L", "Cotton", "slim", "Button-down collar", ""],
  ];
  return [COLUMNS.join(","), ...rows.map((r) => r.map(cell).join(","))].join("\n") + "\n";
}
