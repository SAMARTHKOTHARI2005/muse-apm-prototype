// The shopper's style profile: who Muse is dressing. Everything in it is optional, and code (never AI) turns it into sizes and preferences.
import { getProduct, merchantOf } from "./catalogue";
import type { Band, Sizing } from "./merchants/types";
import { isStyle, STYLE_CHOICES } from "./styles";
import type { Brief, Occasion, Product, Slot, Style } from "./types";

export { STYLE_CHOICES };

export type SkinTone = "light" | "light-medium" | "medium" | "deep";
export type FitPref = "slim" | "regular" | "relaxed";
export type Shopping = "mens" | "womens" | "unisex" | "other";
export type TopSize = "XS" | "S" | "M" | "L" | "XL" | "XXL" | "3XL";
export type Measure = "chest" | "waist" | "hips" | "inseam";

/** What Muse worked out from how they shop. Kept apart from what they told us, and only used if they allow it. */
export interface Learned {
  likeColours: string[];
  categories: string[];
}

export interface StyleProfile {
  v: 2;
  name: string;
  forWhom: "me" | "someone";
  shopping: Shopping | null;
  heightCm: number | null;
  /** The sizes they usually buy. */
  topSize: TopSize | null;
  trouserSize: number | null;
  shoeUk: number | null;
  fit: FitPref | null;
  /** Optional measurements, in inches. */
  body: Partial<Record<Measure, number>>;
  skinTone: SkinTone | null;
  styles: Style[];
  /** Different styles for different occasions. Where missing, `styles` applies. */
  stylesFor: Partial<Record<Occasion, Style[]>>;
  likeColours: string[];
  avoidColours: string[];
  categories: string[];
  dislikes: Style[];
  /** Only draws the figure. Never used for a size. */
  weightKg: number | null;
  /** How their figure is drawn. Read through parseAvatar; stays in the browser. */
  avatar?: unknown;
  learned?: Learned;
}

/** Nothing known yet. Muse works with this; every answer makes it better. */
export const BLANK_PROFILE: StyleProfile = {
  v: 2, name: "", forWhom: "me", shopping: null, heightCm: null, topSize: null, trouserSize: null, shoeUk: null, fit: null, body: {}, skinTone: null,
  styles: [], stylesFor: {}, likeColours: [], avoidColours: [], categories: [], dislikes: [], weightKg: null,
};

export const SHOPPING: { id: Shopping; label: string }[] = [
  { id: "mens", label: "Men's clothing" },
  { id: "womens", label: "Women's clothing" },
  { id: "unisex", label: "Unisex" },
  { id: "other", label: "Something else" },
];

export const SKIN_TONES: { id: SkinTone; label: string; swatch: string }[] = [
  { id: "light", label: "Light", swatch: "#f1d3b8" },
  { id: "light-medium", label: "Light-medium", swatch: "#d9a77c" },
  { id: "medium", label: "Medium", swatch: "#a66f49" },
  { id: "deep", label: "Deep", swatch: "#6b4329" },
];

/** Starting ideas to tap, not rules: nothing here affects a recommendation until the shopper picks it. */
export const COLOUR_IDEAS: Record<SkinTone, string[]> = {
  light: ["navy", "wine", "powder blue", "green", "charcoal", "lavender"],
  "light-medium": ["olive", "rust", "teal", "navy", "sage", "mustard"],
  medium: ["ivory", "mustard", "rust", "teal", "wine", "powder blue"],
  deep: ["white", "powder blue", "lavender", "mustard", "pink", "sage"],
};

export const FITS: { id: FitPref; label: string; note: string }[] = [
  { id: "slim", label: "Slim", note: "Close to the body" },
  { id: "regular", label: "Regular", note: "Easy, classic cut" },
  { id: "relaxed", label: "Relaxed", note: "Roomy and loose" },
];

export const TOP_SIZES: TopSize[] = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
export const TROUSER_SIZES = [28, 30, 32, 34, 36, 38, 40, 42];
export const SHOE_SIZES = [5, 6, 7, 8, 9, 10, 11, 12, 13];
export const MEASURES: { id: Measure; label: string; how: string; range: [number, number] }[] = [
  { id: "chest", label: "Chest", how: "Around the fullest part", range: [28, 60] },
  { id: "waist", label: "Waist", how: "Where trousers sit", range: [22, 60] },
  { id: "hips", label: "Hips", how: "Around the widest part", range: [28, 64] },
  { id: "inseam", label: "Inseam", how: "Crotch to ankle", range: [22, 40] },
];

/** The chest a letter size is usually cut for, in inches. */
const LETTER_CHEST: Record<TopSize, number> = { XS: 35, S: 37, M: 39, L: 41, XL: 43, XXL: 45, "3XL": 47 };
/** How far outside a chart someone can be before we say the store doesn't have their size. */
const GIVE = 1.5;

export type Sizes = Partial<Record<Exclude<Slot, "accessory">, string>>;
type Measured = Pick<StyleProfile, "topSize" | "trouserSize" | "shoeUk" | "fit" | "body">;

/** Between two sizes, a slim preference takes the smaller one and anything else the larger. */
function pick(bands: Band[], inches: number | undefined, fit: FitPref | null): string | null | undefined {
  if (inches === undefined) return undefined;
  const last = bands.length - 1;
  if (inches < bands[0].inches[0] - GIVE || inches > bands[last].inches[1] + GIVE) return null;
  const i = bands.findIndex((b) => inches < b.inches[1] || (inches === b.inches[1] && fit === "slim"));
  return bands[i < 0 ? last : i].size;
}

function match(p: Measured, chart: Sizing) {
  const chest = p.body.chest ?? (p.topSize ? LETTER_CHEST[p.topSize] : undefined);
  const waist = p.body.waist ?? p.trouserSize ?? undefined;
  const [small, large] = chart.shoes;
  const shoe = p.shoeUk === null ? undefined : p.shoeUk < small || p.shoeUk > large ? null : String(Math.round(p.shoeUk));
  return { top: pick(chart.top, chest, p.fit), layer: pick(chart.layer, chest, p.fit), bottom: pick(chart.bottom, waist, p.fit), footwear: shoe };
}

/** The sizes we can work out from what they told us, on this merchant's own chart. An estimate: a slot is missing when we don't know. */
export function recommendSizes(p: Measured, chart: Sizing): Sizes {
  return Object.fromEntries(Object.entries(match(p, chart)).filter(([, v]) => v)) as Sizes;
}

/** Pieces this store doesn't cut in their size. */
export const sizeGaps = (p: Measured, chart: Sizing): Slot[] => (Object.entries(match(p, chart)).filter(([, v]) => v === null).map(([k]) => k) as Slot[]);

const GAP_WORD: Partial<Record<Slot, string>> = { top: "tops", bottom: "trousers", layer: "jackets", footwear: "shoes" };
export function gapLine(p: Measured, chart: Sizing): string | null {
  const gaps = sizeGaps(p, chart).map((s) => GAP_WORD[s]!);
  return gaps.length ? `This store's ${gaps.join(" and ")} don't come in your size, so check the size guide before ordering those.` : null;
}

export function sizeFor(product: Product, profile: StyleProfile | null): string | null {
  const merchant = merchantOf(product.id);
  if (!profile || !merchant || product.slot === "accessory") return null;
  return recommendSizes(profile, merchant.sizing)[product.slot] ?? null;
}

/** In this merchant's own words, e.g. "size M · waist 32 · UK 9". Only the parts we know. */
export const sizeLine = (s: Sizes, chart: Sizing) =>
  [s.top && `${chart.words.top} ${s.top}`, s.bottom && `${chart.words.bottom} ${s.bottom}`, s.footwear && `UK ${s.footwear}`].filter(Boolean).join(" · ");

export const SIZE_NOTE = "An estimate from the sizes and measurements you gave and this store's size chart. It isn't a guaranteed fit.";

/** The size chart as rows for a table. */
export function sizeGuide(chart: Sizing, slot: Slot): string[][] {
  const bands = slot === "bottom" ? chart.bottom : slot === "layer" ? chart.layer : chart.top;
  return bands.map((b) => [b.size, `${b.inches[0]}–${b.inches[1]} in`, `${Math.round(b.inches[0] * 2.54)}–${Math.round(b.inches[1] * 2.54)} cm`]);
}

const FIT_MATCH: Record<FitPref, RegExp> = {
  slim: /slim|tailored|tapered/i,
  regular: /regular|straight/i,
  relaxed: /relaxed/i,
};

export function fitMatches(product: Product, fit: FitPref | null | undefined): boolean {
  return !!fit && !!product.fit && FIT_MATCH[fit].test(product.fit);
}

/** Their styles for one occasion: the ones they set for it, or their usual ones where those make sense. */
export function stylesAt(profile: StyleProfile, occasion: Occasion | null): Style[] {
  const own = occasion && profile.stylesFor[occasion];
  if (own?.length) return own;
  return profile.styles.filter((s) => s !== "festive" || occasion === "festive" || occasion === "engagement");
}

/** Folds the profile into a brief: sizes that must be in stock, liked colours, fit and taste. What they say in the chat always wins. */
export function applyProfile(brief: Brief, profile: StyleProfile | null, chart: Sizing): Brief {
  if (!profile) return brief;
  const sizes: Brief["sizes"] = recommendSizes(profile, chart);
  // A jacket they didn't ask for is never added in a size the store doesn't cut.
  if (sizeGaps(profile, chart).includes("layer")) sizes.layer = "none";
  const liked = [...new Set([...profile.likeColours, ...(profile.learned?.likeColours ?? [])])];
  const favourites = [...new Set([...profile.categories, ...(profile.learned?.categories ?? [])])];
  return {
    ...brief,
    sizes: Object.keys(sizes).length ? sizes : undefined,
    palette: liked.length ? liked : undefined,
    fit: profile.fit ?? undefined,
    favourites: favourites.length ? favourites : undefined,
    dislikes: profile.dislikes.length ? profile.dislikes.filter((s) => !brief.styles.includes(s)) : undefined,
    leaning: profile.shopping === "womens" || profile.shopping === "unisex" ? "unisex" : undefined,
    styles: brief.styles.length ? brief.styles : stylesAt(profile, brief.occasion),
    // A piece they chose to build around wins over a colour they usually avoid.
    avoidColours: [...new Set([...brief.avoidColours, ...profile.avoidColours])].filter((c) => !brief.pinned?.some((id) => getProduct(id)?.colour === c) && !brief.likeColours?.includes(c)),
  };
}

/** Said when a store doesn't make what they came for. */
export function sellsNote(shopping: Shopping | null, sells: string, storeName: string): string | null {
  if (sells !== "menswear" || (shopping !== "womens" && shopping !== "unisex")) return null;
  return shopping === "womens"
    ? `${storeName} makes menswear only, so there is no womenswear to show. Muse will lean towards pieces anyone can wear, like relaxed shirts, knits and trainers.`
    : `${storeName} makes menswear. Muse will lean towards pieces anyone can wear.`;
}

const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const words = (a: unknown) => (Array.isArray(a) ? [...new Set(a.filter((s): s is string => typeof s === "string" && s.length > 0 && s.length < 40))].slice(0, 30) : []);
const OCCASION_IDS: Occasion[] = ["engagement", "festive", "office", "date", "casual"];

/** The first version asked for weight and guessed sizes from it. Keep those sizes as "usual sizes", so nobody has to start again. */
function fromFirstVersion(x: Record<string, unknown>): Record<string, unknown> {
  const kg = num(x.weightKg, 30, 250);
  const at = (limits: number[]) => (kg === null ? -1 : limits.findIndex((l) => kg < l));
  const top = at([58, 70, 82, 95, Infinity]);
  const waist = at([58, 68, 80, 92, Infinity]);
  const tone: Record<string, SkinTone> = { fair: "light", wheatish: "light-medium", dusky: "medium", deep: "deep" };
  return {
    ...x,
    v: 2,
    topSize: top < 0 ? null : (["S", "M", "L", "XL", "XXL"] as const)[top],
    trouserSize: waist < 0 ? null : [30, 32, 34, 36, 38][waist],
    skinTone: tone[x.skinTone as string] ?? null,
    avatar: x.avatar ?? (x.gender === "woman" ? { presentation: "feminine", hair: "long" } : undefined),
  };
}

/** Reads a profile from the browser or a request, field by field. Anything odd becomes "not given"; only something that isn't a profile is refused. */
export function parseProfile(v: unknown): StyleProfile | null {
  if (!v || typeof v !== "object") return null;
  let x = v as Record<string, unknown>;
  if (x.v === 1) x = fromFirstVersion(x);
  if (x.v !== 2) return null;
  const one = <T,>(value: unknown, allowed: readonly T[]): T | null => (allowed.includes(value as T) ? (value as T) : null);
  const styles = (a: unknown) => words(a).filter(isStyle);
  const body = (x.body && typeof x.body === "object" ? x.body : {}) as Record<string, unknown>;
  const by = (x.stylesFor && typeof x.stylesFor === "object" ? x.stylesFor : {}) as Record<string, unknown>;
  const learned = x.learned && typeof x.learned === "object" ? (x.learned as Record<string, unknown>) : null;
  return {
    v: 2,
    name: typeof x.name === "string" ? x.name.slice(0, 40) : "",
    forWhom: x.forWhom === "someone" ? "someone" : "me",
    shopping: one(x.shopping, SHOPPING.map((s) => s.id)),
    heightCm: num(x.heightCm, 120, 230),
    topSize: one(x.topSize, TOP_SIZES),
    trouserSize: num(x.trouserSize, 22, 60),
    shoeUk: num(x.shoeUk, 3, 15),
    fit: one(x.fit, FITS.map((f) => f.id)),
    body: Object.fromEntries(MEASURES.map((m) => [m.id, num(body[m.id], ...m.range)] as const).filter(([, n]) => n !== null)) as StyleProfile["body"],
    skinTone: one(x.skinTone, SKIN_TONES.map((t) => t.id)),
    styles: styles(x.styles),
    stylesFor: Object.fromEntries(OCCASION_IDS.map((o) => [o, styles(by[o])] as const).filter(([, s]) => s.length)),
    likeColours: words(x.likeColours),
    avoidColours: words(x.avoidColours),
    categories: words(x.categories),
    dislikes: styles(x.dislikes),
    weightKg: num(x.weightKg, 30, 250),
    ...(x.avatar ? { avatar: x.avatar } : {}),
    ...(learned ? { learned: { likeColours: words(learned.likeColours), categories: words(learned.categories) } } : {}),
  };
}

/** One line for the UI, e.g. "Size M · waist 32 · UK 9 · regular fit". */
export function profileLine(p: StyleProfile, chart: Sizing): string {
  const parts = [sizeLine(recommendSizes(p, chart), chart), p.fit && `${p.fit} fit`].filter(Boolean).join(" · ");
  if (!parts) return p.styles.length ? p.styles.slice(0, 3).map((s) => STYLE_CHOICES.find((c) => c.id === s)!.label).join(", ") : "No sizes yet";
  return `${parts[0].toUpperCase()}${parts.slice(1)}`;
}

/** The parts of a profile a shopper can fill in, and whether they have. For the progress line. */
export function profileParts(p: StyleProfile): { id: "about" | "sizes" | "style" | "colours"; label: string; done: boolean }[] {
  return [
    { id: "about", label: "What you shop for", done: p.shopping !== null },
    { id: "sizes", label: "Sizes and fit", done: !!(p.topSize || p.body.chest) && !!(p.trouserSize || p.body.waist) },
    { id: "style", label: "Your style", done: p.styles.length > 0 },
    { id: "colours", label: "Colours", done: p.likeColours.length + p.avoidColours.length > 0 },
  ];
}
