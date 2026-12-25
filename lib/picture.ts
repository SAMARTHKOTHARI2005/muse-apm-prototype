// From a picture to things this store really sells. The picture is only ever a description by the time it gets here.
import { isAvailable } from "./catalogue";
import { COLOURS } from "./colours";
import { CORE_SLOTS, GARMENTS, isKind, SLOT_ORDER } from "./garments";
import { inSize } from "./outfits";
import { isStyle } from "./styles";
import type { Brief, PictureRead, Product, Slot } from "./types";

export const GARMENT_KEYS = GARMENTS.map((g) => g.key);
const slotOf = (key: string) => GARMENTS.find((g) => g.key === key)!.slot;

/** The closest colours in the catalogue's vocabulary, for when a store has no exact match. */
const NEAR: Record<string, string[]> = {
  navy: ["indigo", "charcoal", "black"], indigo: ["navy"], black: ["charcoal", "navy"], charcoal: ["grey", "black"], grey: ["charcoal"], white: ["ivory"], ivory: ["white", "beige"],
  beige: ["tan", "ivory"], tan: ["beige", "brown"], brown: ["tan"], "powder blue": ["lavender", "white"], sage: ["olive", "green"], olive: ["sage", "green"], green: ["olive", "teal"], teal: ["green", "navy"],
  wine: ["maroon", "plum"], maroon: ["wine", "rust"], plum: ["wine"], rust: ["maroon", "mustard"], mustard: ["gold", "rust"], gold: ["mustard", "beige"], pink: ["lavender"], lavender: ["pink", "powder blue"],
};

const few = (v: unknown, max = 60) => (typeof v === "string" && v.trim() ? v.replace(/\s+/g, " ").trim().slice(0, max) : undefined);

/** Checks a reading, whoever made it: the AI, or the browser. Null if there is nothing to go on. */
export function parsePictureRead(v: unknown): PictureRead | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const colours = (a: unknown) => (Array.isArray(a) ? [...new Set(a.filter((c): c is string => COLOURS.includes(c as string)))].slice(0, 6) : []);
  const seen = new Set<Slot>();
  const garments = (Array.isArray(x.garments) ? x.garments : []).flatMap((g: unknown) => {
    const y = g as Record<string, unknown> | null;
    if (!y || !GARMENT_KEYS.includes(y.garment as string)) return [];
    const slot = slotOf(y.garment as string);
    if (seen.has(slot)) return []; // one piece per slot, as in any look
    seen.add(slot);
    return [{ garment: y.garment as string, colours: colours(y.colours).slice(0, 2), pattern: few(y.pattern, 24), detail: few(y.detail, 60) }];
  });
  const palette = colours(x.palette);
  if (!garments.length && !palette.length) return null;
  return {
    garments,
    palette,
    styles: Array.isArray(x.styles) ? x.styles.filter(isStyle).slice(0, 3) : [],
    formality: typeof x.formality === "number" ? Math.min(5, Math.max(1, Math.round(x.formality))) : 3,
    silhouette: few(x.silhouette),
    layering: few(x.layering, 90),
    mood: few(x.mood),
    by: x.by === "device" ? "device" : "gemini",
  };
}

const say = (g: PictureRead["garments"][number]) => `${g.colours[0] ? `${g.colours[0]} ` : ""}${g.garment}`;
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** Asks for each piece as closely as this store can manage: same colour, then a near colour, then the kind of piece alone. */
export function briefFromPicture(seen: PictureRead, pool: Product[], base: { budget: number | null; avoidColours: string[]; sizes?: Brief["sizes"] }): { brief: Brief; line: string } {
  const kinds: Brief["kinds"] = {};
  const kindColours: Brief["kindColours"] = {};
  const slots = new Set<Slot>(CORE_SLOTS);
  const found: string[] = [], close: string[] = [], missing: string[] = [];
  for (const g of seen.garments) {
    const slot = slotOf(g.garment);
    const here = pool.filter((p) => p.slot === slot && isAvailable(p) && inSize(p, base.sizes?.[slot]) && isKind(p, g.garment));
    const inColour = (cs: string[]) => here.some((p) => cs.includes(p.colour));
    const near = g.colours.flatMap((c) => NEAR[c] ?? []);
    slots.add(slot);
    if (!here.length) {
      missing.push(g.garment);
      if (g.colours.length && pool.some((p) => p.slot === slot && g.colours.includes(p.colour) && isAvailable(p))) kindColours[slot] = g.colours;
      if (slot === "layer" && !pool.some((p) => p.slot === "layer" && isAvailable(p) && inSize(p, base.sizes?.layer))) slots.delete("layer");
      continue;
    }
    kinds[slot] = g.garment;
    if (!g.colours.length || inColour(g.colours)) {
      if (g.colours.length) kindColours[slot] = g.colours;
      found.push(say(g));
    } else {
      if (inColour(near)) kindColours[slot] = near;
      close.push(say(g));
    }
  }
  const ordered = SLOT_ORDER.filter((s) => slots.has(s));
  const line = [
    found.length ? `From your picture I matched the ${list(found)}.` : "",
    close.length ? `There's no ${list(close)} here in that colour, so I used the closest.` : "",
    missing.length ? `This store doesn't have ${list(missing.map((m) => (/s$/.test(m) ? m : `a ${m}`)))}, so I chose something with the same feel.` : "",
    !seen.garments.length ? `I went by the colours in your picture: ${list(seen.palette)}.` : "",
  ].filter(Boolean).join(" ");
  return {
    line,
    brief: {
      occasion: null, budget: base.budget, styles: seen.styles, avoidColours: base.avoidColours, formality: seen.formality, likeColours: seen.palette.length ? seen.palette : undefined,
      ...(Object.keys(kinds).length ? { kinds } : {}), ...(Object.keys(kindColours).length ? { kindColours } : {}), ...(ordered.length !== CORE_SLOTS.length ? { slots: ordered } : {}),
    },
  };
}
