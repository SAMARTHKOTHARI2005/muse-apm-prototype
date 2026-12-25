// The avatar's body, worked out from a style profile with plain proportions. Centimetres, floor at 0, centre line at x = 0.
// It is an illustration built from a few numbers, not a scan: it shows how pieces look together, not how they fit.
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
export function parseAvatar(v: unknown, gender?: StyleProfile["gender"]): AvatarLook {
  const base: AvatarLook = gender === "woman" ? { ...DEFAULT_AVATAR, hair: "long", presentation: "feminine" } : DEFAULT_AVATAR;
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

export interface Body {
  height: number;
  shoulder: number; // half width, clothed
  /** How much wider or narrower than an average build, at three levels. 1 = the build in the photos. */
  atShoulder: number;
  atMiddle: number;
  atHip: number;
  limb: number;
  collarY: number;
  waistY: number;
  waist: number; // half width of a waistband
  crotchY: number;
  hemY: number;
  wristY: number;
  neck: number; // half width
  chinY: number;
  headW: number; // half width
  skin: { base: string; shade: string; light: string };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const SKIN: Record<SkinTone | "unset", Body["skin"]> = {
  fair: { base: "#edc9ab", shade: "#cf9f7e", light: "#f8dfc9" },
  wheatish: { base: "#d3a07a", shade: "#ad7853", light: "#e6bd9b" },
  dusky: { base: "#a5714d", shade: "#7e5133", light: "#bf8c67" },
  deep: { base: "#6f4830", shade: "#50311f", light: "#8d6146" },
  unset: { base: "#cbb8a4", shade: "#a8937d", light: "#ddcebe" }, // a neutral dress-form colour until they choose
};

/** Everything the drawing needs, from height, weight, fit and a few optional choices. */
export function bodyFrom(p: Pick<StyleProfile, "heightCm" | "weightKg" | "fit" | "skinTone">, look: AvatarLook = DEFAULT_AVATAR): Body {
  const H = clamp(p.heightCm, 145, 210);
  const bmi = p.weightKg / (H / 100) ** 2;
  const d = clamp(bmi - 22, -5, 14); // distance from the average build the catalogue photos show
  const fem = look.presentation === "feminine";
  const ease = p.fit === "relaxed" ? 0.035 : p.fit === "slim" ? -0.025 : 0;
  const average = H * 0.1485;
  const shoulder = average * (1 + d * 0.0095) * (fem ? 0.94 : 1) * (1 + look.shoulders * 0.055);
  const hem = H * 0.034;
  const waistY = H * (0.6 + look.legs * 0.016);
  return {
    height: H,
    shoulder,
    atShoulder: shoulder / average + ease * 0.5,
    atMiddle: clamp(1 + d * 0.0215 + look.middle * 0.06 + ease - (fem ? 0.05 : 0), 0.84, 1.42),
    atHip: clamp(1 + d * 0.015 + look.middle * 0.025 + ease + (fem ? 0.045 : 0), 0.88, 1.32),
    limb: clamp(1 + d * 0.017 + ease, 0.9, 1.26),
    collarY: H * 0.868,
    waistY,
    waist: H * 0.0985 * clamp(1 + d * 0.019 + look.middle * 0.04, 0.86, 1.36),
    crotchY: waistY - H * 0.152,
    hemY: hem,
    wristY: H * 0.478,
    neck: H * 0.0345 * clamp(1 + d * 0.014, 0.93, 1.2) * (fem ? 0.88 : 1),
    chinY: H * 0.861,
    headW: H * 0.0468 * clamp(1 + d * 0.006, 0.97, 1.08) * (fem ? 0.96 : 1),
    skin: SKIN[p.skinTone ?? "unset"],
  };
}

export interface Garment {
  kind: "shirt" | "polo" | "kurta" | "trousers" | "shoe" | "blazer" | "bandhgala";
  src: string;
  aspect: number; // width / height
  opening?: number[][];
  shoulder?: number;
  cuff?: { x: number; y: number; w: number };
  hands?: boolean;
  waist?: number;
  fork?: number;
  leg?: { x: number; w: number };
}

export const garmentFor = (id: string): Garment | undefined => (garments as unknown as Record<string, Garment>)[id];

/** Maps a point on a worn garment's photo (shares of its height, x from the centre) to the body. Continuous, so nothing tears. */
export interface Fitting {
  /** Photo rows: share of garment height -> cm above the floor. */
  y: (v: number) => number;
  /** Photo columns at a given row -> cm from the centre line. */
  x: (u: number, v: number) => number;
  top: number;
  bottom: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * clamp(t, 0, 1);

export function fitUpper(g: Garment, b: Body): Fitting {
  const layer = g.kind === "blazer" || g.kind === "bandhgala";
  const natural = (b.height * 0.1485) / g.shoulder!; // cm per garment height at the average build
  const across = natural * (layer ? 1.045 : 1);
  const down = natural * (layer ? 0.945 : g.kind === "polo" ? 1.09 : 1); // jackets hang a little shorter than their photos suggest; polo photos stop short of the hem
  const torso = 0.27; // half width of the body of the garment; sleeves lie outside it
  const widen = (v: number) => (v < 0.18 ? b.atShoulder : v < 0.55 ? lerp(b.atShoulder, b.atMiddle, (v - 0.18) / 0.37) : lerp(b.atMiddle, b.atHip, (v - 0.55) / 0.4));
  return {
    y: (v) => b.collarY - v * down,
    x: (u, v) => {
      const f = widen(v);
      const a = Math.abs(u);
      const cm = a <= torso ? a * f : torso * f + (a - torso) * lerp(b.atShoulder, b.limb, (v - 0.15) / 0.2);
      return Math.sign(u) * cm * across;
    },
    top: b.collarY,
    bottom: b.collarY - down,
  };
}

export function fitTrousers(g: Garment, b: Body): Fitting {
  const across = (b.height * 0.0985) / g.waist!;
  const fork = g.fork!;
  const atWaist = b.waist / (b.height * 0.0985);
  return {
    // Seat and legs are scaled separately, so longer legs lengthen the leg and not the seat.
    y: (v) => (v <= fork ? lerp(b.waistY, b.crotchY, v / fork) : lerp(b.crotchY, b.hemY, (v - fork) / (1 - fork))),
    x: (u, v) => u * across * lerp(atWaist, lerp(b.atHip, b.limb, 0.6), v / 0.7),
    top: b.waistY,
    bottom: b.hemY,
  };
}
