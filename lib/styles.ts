// The styles Muse knows, and which products count as each. Merchants tag five basic styles;
// the rest are read from facts already in the catalogue (cloth, cut, category, dress code), so a new store needs no extra tagging.
import { tradition } from "./garments";
import type { Product, Style } from "./types";

export const STYLE_CHOICES: { id: Style; label: string; note: string }[] = [
  { id: "classic", label: "Classic", note: "Timeless and polished" },
  { id: "minimal", label: "Minimal", note: "Clean lines, few colours" },
  { id: "smart-casual", label: "Smart casual", note: "Sharp but easy" },
  { id: "streetwear", label: "Streetwear", note: "Relaxed and bolder" },
  { id: "festive", label: "Festive", note: "Kurtas, colour, craft" },
  { id: "old-money", label: "Old money", note: "Quiet, heritage cloths" },
  { id: "contemporary-indian", label: "Contemporary Indian", note: "Indian dress, modern cuts" },
  { id: "athleisure", label: "Athleisure", note: "Jersey, trainers, ease" },
  { id: "business-formal", label: "Business formal", note: "Tailoring and leather shoes" },
  { id: "bohemian", label: "Bohemian", note: "Linen, handloom, sandals" },
  { id: "experimental", label: "Experimental", note: "Prints, velvet, surprises" },
];

export const STYLE_IDS: Style[] = STYLE_CHOICES.map((s) => s.id);
export const isStyle = (v: unknown): v is Style => STYLE_IDS.includes(v as Style);
export const styleLabel = (s: Style) => STYLE_CHOICES.find((c) => c.id === s)!.label;
/** The styles merchants tag by hand. */
export const TAGGED: Style[] = ["classic", "minimal", "streetwear", "smart-casual", "festive"];

const HERITAGE = /cable|knit|wool|flannel|poplin|oxford|loafers|corduroy|hopsack|linen|cashmere|pleated/i;
const PRINTS = /floral|palm|ikat|rugby|cabana|bold|print|chevron|vine|stroke|patch/i;

const READ: Partial<Record<Style, (p: Product, words: string) => boolean>> = {
  "old-money": (p, w) => tradition(p) === 0 && p.formality >= 2 && p.formality <= 4 && p.neutral !== false && HERITAGE.test(w) && !PRINTS.test(w),
  "contemporary-indian": (p) => tradition(p) > 0 && p.formality <= 4,
  athleisure: (p, w) => p.formality <= 2 && /jersey|sneakers|runner|drawstring|piqué|jogger|hoodie|track|stretch|cargo/i.test(w),
  "business-formal": (p) => p.formality >= (p.slot === "top" ? 3 : 4) && tradition(p) === 0 && p.styles.includes("classic") && !/velvet|satin|shawl/i.test(`${p.name} ${p.fabric}`),
  bohemian: (p, w) => p.formality <= 3 && /linen|handloom|ikat|sandals|espadrilles|drawstring|floral|viscose|mulmul|buti|slub/i.test(w),
  experimental: (p, w) => PRINTS.test(w) || /velvet|brocade|jacquard|zari/i.test(w),
};

/** A product with every style it can honestly be shown under. */
export function describeStyle(p: Product): Product {
  const words = `${p.name} ${p.fabric ?? ""} ${p.pattern ?? ""}`;
  const read = (Object.keys(READ) as Style[]).filter((s) => READ[s]!(p, words));
  return { ...p, styles: [...new Set([...p.styles, ...read])], pattern: p.pattern ?? patternOf(p) };
}

/** What the name and cloth say about pattern. "Plain" only means nothing else is stated. */
export function patternOf(p: Pick<Product, "name" | "fabric">): string {
  const w = `${p.name} ${p.fabric ?? ""}`;
  const hit = /embroidered|zardozi|zari/i.exec(w) ? "embroidered" : /check|prince of wales|windowpane/i.exec(w) ? "checked" : /stripe|pinstripe/i.exec(w) ? "striped" : /floral|palm|print|ikat|buti|vine|chevron|stroke/i.exec(w) ? "printed" : /jacquard|brocade|cable|rib|textured|woven|corduroy/i.exec(w) ? "textured" : null;
  return hit ?? "plain";
}

/** Pieces with nothing gendered in the cut: trainers, sandals, relaxed and drawstring shapes, overshirts. */
export const wornByAnyone = (p: Product): boolean => /sneakers|sandals|plimsolls|espadrilles|overshirt|drawstring|polo/i.test(p.name) || /relaxed/i.test(p.fit ?? "");
