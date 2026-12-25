// The shopper's style profile: who Muse is dressing. Sizes and colours come from plain rules here, never from AI.
import { getProduct } from "./catalogue";
import type { Brief, Product, Slot, Style } from "./types";

export type SkinTone = "fair" | "wheatish" | "dusky" | "deep";
export type FitPref = "slim" | "regular" | "relaxed";

export interface StyleProfile {
  v: 1;
  name: string;
  forWhom: "me" | "someone";
  gender: "man" | "woman" | "unsaid";
  heightCm: number;
  weightKg: number;
  shoeUk: number;
  fit: FitPref;
  skinTone: SkinTone | null;
  styles: Style[];
  avoidColours: string[];
  /** How their figure is drawn. Read through parseAvatar; stays in the browser. */
  avatar?: unknown;
}

/** Average starting values, until they tell us more. */
export const BLANK_PROFILE: StyleProfile = {
  v: 1,
  name: "",
  forWhom: "me",
  gender: "man",
  heightCm: 175,
  weightKg: 72,
  shoeUk: 9,
  fit: "regular",
  skinTone: null,
  styles: [],
  avoidColours: [],
};

export const SKIN_TONES: { id: SkinTone; label: string; swatch: string }[] = [
  { id: "fair", label: "Fair", swatch: "#f1d3b8" },
  { id: "wheatish", label: "Wheatish", swatch: "#d9a77c" },
  { id: "dusky", label: "Dusky", swatch: "#a66f49" },
  { id: "deep", label: "Deep", swatch: "#6b4329" },
];

/** Colours from this catalogue that tend to sit well with each skin tone. A nudge in ranking, never a filter. */
export const PALETTES: Record<SkinTone, string[]> = {
  fair: ["navy", "wine", "maroon", "powder blue", "charcoal", "green", "teal", "lavender", "grey"],
  wheatish: ["olive", "rust", "teal", "navy", "beige", "white", "sage", "mustard", "maroon"],
  dusky: ["ivory", "white", "mustard", "rust", "teal", "green", "wine", "beige", "powder blue"],
  deep: ["white", "ivory", "powder blue", "lavender", "mustard", "rust", "pink", "sage", "tan"],
};

export const FITS: { id: FitPref; label: string; note: string }[] = [
  { id: "slim", label: "Slim", note: "Close to the body" },
  { id: "regular", label: "Regular", note: "Easy, classic cut" },
  { id: "relaxed", label: "Relaxed", note: "Roomy and loose" },
];

export const STYLE_CHOICES: { id: Style; label: string; note: string }[] = [
  { id: "classic", label: "Classic", note: "Timeless, polished" },
  { id: "minimal", label: "Minimal", note: "Clean, few colours" },
  { id: "smart-casual", label: "Smart casual", note: "Sharp but easy" },
  { id: "streetwear", label: "Street", note: "Relaxed, bolder" },
  { id: "festive", label: "Festive", note: "Kurtas, colour, craft" },
];

const TOPS = ["S", "M", "L", "XL", "XXL"];
const WAISTS = ["30", "32", "34", "36", "38"];

/** Sizes from height and weight. Simple bands, stated openly; the size guide shows the same table. */
export function recommendSizes(p: Pick<StyleProfile, "heightCm" | "weightKg" | "shoeUk">): Record<Exclude<Slot, "accessory">, string> {
  const w = p.weightKg;
  let top = w < 58 ? 0 : w < 70 ? 1 : w < 82 ? 2 : w < 95 ? 3 : 4;
  if (p.heightCm >= 188 && top < 3) top += 1; // tall frames need the length
  const waist = w < 58 ? 0 : w < 68 ? 1 : w < 80 ? 2 : w < 92 ? 3 : 4;
  const shoe = Math.min(11, Math.max(7, Math.round(p.shoeUk)));
  return { top: TOPS[top], layer: TOPS[Math.min(top, 3)], bottom: WAISTS[waist], footwear: String(shoe) };
}

export function sizeFor(product: Product, profile: StyleProfile | null): string | null {
  if (!profile || product.slot === "accessory") return null;
  return recommendSizes(profile)[product.slot];
}

const FIT_MATCH: Record<FitPref, RegExp> = {
  slim: /slim|tailored|tapered/i,
  regular: /regular|straight/i,
  relaxed: /relaxed/i,
};

export function fitMatches(product: Product, fit: FitPref | undefined): boolean {
  return !!fit && !!product.fit && FIT_MATCH[fit].test(product.fit);
}

/** Folds the profile into a brief: sizes that must be in stock, a colour nudge, fit and taste. */
export function applyProfile(brief: Brief, profile: StyleProfile | null): Brief {
  if (!profile) return brief;
  return {
    ...brief,
    sizes: recommendSizes(profile),
    palette: profile.skinTone ? PALETTES[profile.skinTone] : undefined,
    fit: profile.fit,
    styles: brief.styles.length ? brief.styles : profile.styles.filter((s) => s !== "festive" || brief.occasion === "festive"),
    // A piece they chose to build around wins over a colour they usually avoid.
    avoidColours: [...new Set([...brief.avoidColours, ...profile.avoidColours])].filter((c) => !brief.pinned?.some((id) => getProduct(id)?.colour === c)),
  };
}

const num = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

/** The browser sends the profile with each turn, so check it before trusting any of it. */
export function parseProfile(v: unknown): StyleProfile | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const strings = (a: unknown) => Array.isArray(a) && a.length < 20 && a.every((s) => typeof s === "string" && s.length < 30);
  if (
    x.v !== 1 ||
    !num(x.heightCm, 120, 230) ||
    !num(x.weightKg, 30, 250) ||
    !num(x.shoeUk, 3, 15) ||
    !["slim", "regular", "relaxed"].includes(x.fit as string) ||
    !(x.skinTone === null || SKIN_TONES.some((t) => t.id === x.skinTone)) ||
    !strings(x.styles) ||
    !strings(x.avoidColours)
  )
    return null;
  return {
    v: 1,
    name: typeof x.name === "string" ? x.name.slice(0, 40) : "",
    forWhom: x.forWhom === "someone" ? "someone" : "me",
    gender: x.gender === "woman" ? "woman" : x.gender === "unsaid" ? "unsaid" : "man",
    heightCm: x.heightCm as number,
    weightKg: x.weightKg as number,
    shoeUk: x.shoeUk as number,
    fit: x.fit as FitPref,
    skinTone: x.skinTone as SkinTone | null,
    styles: (x.styles as string[]).filter((s): s is Style => STYLE_CHOICES.some((c) => c.id === s)),
    avoidColours: x.avoidColours as string[],
  };
}

/** One line for the UI, e.g. "Size M · waist 32 · UK 9 · regular fit". */
export function profileLine(p: StyleProfile): string {
  const s = recommendSizes(p);
  return `Size ${s.top} · waist ${s.bottom} · UK ${s.footwear} · ${p.fit} fit`;
}

export const SIZE_GUIDE = {
  tops: [
    ["S", "under 58 kg", "36–38 in"],
    ["M", "58–69 kg", "38–40 in"],
    ["L", "70–81 kg", "40–42 in"],
    ["XL", "82–94 kg", "42–44 in"],
    ["XXL", "95 kg and up", "44–46 in"],
  ],
  bottoms: [
    ["30", "under 58 kg"],
    ["32", "58–67 kg"],
    ["34", "68–79 kg"],
    ["36", "80–91 kg"],
    ["38", "92 kg and up"],
  ],
} as const;
