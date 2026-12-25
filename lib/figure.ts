// What the figure should look like, from a style profile: body shape, skin, hair and beard.
// It is a body built from a few numbers, not a scan: it shows how pieces look together, not how they fit.
import garments from "@/data/avatar-garments.json";
import type { SkinTone, StyleProfile } from "./profile";

export type Step = -1 | 0 | 1;
export type Hair = "short" | "crop" | "wavy" | "long" | "bun" | "none";
export type Beard = "none" | "stubble" | "full";

export interface AvatarLook {
  shoulders: Step; // narrower, average, broader
  middle: Step; // flatter, average, fuller
  legs: Step; // longer torso, even, longer legs
  hair: Hair;
  beard: Beard;
  presentation: "masculine" | "feminine";
}

export const DEFAULT_AVATAR: AvatarLook = { shoulders: 0, middle: 0, legs: 0, hair: "short", beard: "none", presentation: "masculine" };

const HAIR: Hair[] = ["short", "crop", "wavy", "long", "bun", "none"];
const BEARDS: Beard[] = ["none", "stubble", "full"];
const step = (v: unknown): Step => (v === -1 || v === 1 ? v : 0);

/** Saved settings come from the browser, so read them defensively. */
export function parseAvatar(v: unknown): AvatarLook {
  const base = DEFAULT_AVATAR;
  if (!v || typeof v !== "object") return base;
  const x = v as Record<string, unknown>;
  return {
    shoulders: step(x.shoulders),
    middle: step(x.middle),
    legs: step(x.legs),
    hair: HAIR.includes(x.hair as Hair) ? (x.hair as Hair) : base.hair,
    beard: BEARDS.includes(x.beard as Beard) ? (x.beard as Beard) : base.beard,
    presentation: x.presentation === "feminine" ? "feminine" : x.presentation === "masculine" ? "masculine" : base.presentation,
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface SkinColour {
  base: string;
  lip: string;
}
const SKIN: Record<SkinTone | "unset", SkinColour> = {
  light: { base: "#e3bda3", lip: "#c07a6c" },
  "light-medium": { base: "#c4957a", lip: "#a8604f" },
  medium: { base: "#96684c", lip: "#834839" },
  deep: { base: "#684534", lip: "#613529" },
  unset: { base: "#cda288", lip: "#b06c5c" }, // a natural middle tone until they choose
};

/** How to reshape the standing body for one shopper. Weight picks between a thin, an average and a heavy body. */
export interface Shape {
  sex: "man" | "woman";
  heightCm: number;
  bmi: number;
  shoulders: Step;
  middle: Step;
  legs: Step;
  /** Extra room in the clothes, in centimetres. */
  ease: number;
  skin: SkinColour;
}

/** The build a usual size suggests, when no weight is given. Only for drawing. */
const BUILD: Record<string, number> = { XS: 18.5, S: 20.5, M: 22.5, L: 25, XL: 28, XXL: 31.5, "3XL": 35 };

type Drawn = Pick<StyleProfile, "heightCm" | "weightKg" | "fit" | "skinTone"> & Partial<Pick<StyleProfile, "topSize" | "trouserSize" | "body">>;

/** Roughly how full to draw them: from their weight if given, else from chest and waist, else from their usual sizes, else average. */
function buildOf(p: Drawn, heightCm: number): number {
  if (p.weightKg) return p.weightKg / (heightCm / 100) ** 2;
  const hints = [
    p.body?.chest ? 22.5 + (p.body.chest - 39) * 1.25 : p.topSize ? BUILD[p.topSize] : null,
    p.body?.waist || p.trouserSize ? 22.5 + ((p.body?.waist ?? p.trouserSize)! - 32) * 1.2 : null,
  ].filter((n): n is number => n !== null);
  return hints.length ? hints.reduce((a, b) => a + b, 0) / hints.length : 23;
}

export function shapeFrom(p: Drawn, look: AvatarLook = DEFAULT_AVATAR): Shape {
  const heightCm = clamp(p.heightCm ?? (look.presentation === "feminine" ? 162 : 174), 145, 210);
  return {
    sex: look.presentation === "feminine" ? "woman" : "man",
    heightCm,
    bmi: clamp(buildOf(p, heightCm), 15, 40),
    shoulders: look.shoulders,
    middle: look.middle,
    legs: look.legs,
    ease: p.fit === "relaxed" ? 1.4 : p.fit === "slim" ? -0.5 : 0.3,
    skin: SKIN[p.skinTone ?? "unset"],
  };
}

export interface Garment {
  kind: "shirt" | "polo" | "kurta" | "trousers" | "shoe" | "blazer" | "bandhgala";
  src: string;
  aspect: number; // width / height
  open?: boolean; // sandals: the foot shows
  opening?: number[][];
  shoulder?: number;
  cuff?: { x: number; y: number; w: number };
  hands?: boolean;
  waist?: number;
  fork?: number;
  leg?: { x: number; w: number };
}

export const garmentFor = (id: string): Garment | undefined => (garments as unknown as Record<string, Garment>)[id];
