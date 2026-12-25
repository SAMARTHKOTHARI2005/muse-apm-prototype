// What a merchant can change in Muse Studio. Applied on top of their settings file, on the storefront and on the server alike.
import { contrast } from "@/lib/contrast";
import { isStyle } from "@/lib/styles";
import type { Product, Style } from "@/lib/types";
import type { Merchant, MerchantRules } from "./types";

export interface Widget {
  side: "right" | "left";
  /** What the assistant is called in this store. Null means Muse. */
  name: string | null;
  label: string | null;
  /** A small picture, held as a data URL. */
  logo: string | null;
  font: "muse" | "store" | "serif";
  /** The panel's widest, in pixels. */
  width: 480 | 600 | 720;
  mode: "light" | "dark";
}

export interface Settings {
  paused: boolean;
  /** Photo previews and photo uploads can each be switched off. */
  tryOn: boolean;
  uploads: boolean;
  /** Null means "as set up". */
  voice: string | null;
  personality: string | null;
  audience: string | null;
  guidelines: string | null;
  greeting: string | null;
  accent: string | null;
  discountCap: number | null;
  /** Products Muse may not recommend. They stay on sale in the store. */
  excluded: string[];
  /** Categories Muse may not recommend, and ones to favour. */
  blocked: string[];
  priority: string[];
  aesthetics: Style[];
  priceMin: number | null;
  priceMax: number | null;
  /** How long this store keeps a shopper's styling history. */
  retentionDays: number;
  widget: Widget;
}

export const DEFAULT_WIDGET: Widget = { side: "right", name: null, label: null, logo: null, font: "muse", width: 600, mode: "light" };
export const DEFAULT_SETTINGS: Settings = {
  paused: false, tryOn: true, uploads: true, voice: null, personality: null, audience: null, guidelines: null, greeting: null, accent: null, discountCap: null,
  excluded: [], blocked: [], priority: [], aesthetics: [], priceMin: null, priceMax: null, retentionDays: 90, widget: DEFAULT_WIDGET,
};

/** No merchant can let Muse discount more than this, whatever they choose. */
export const PLATFORM_DISCOUNT_MAX = 25;
export const RETENTION: number[] = [30, 90, 180, 365];
export const LOGO_MAX = 60_000;
export const ASSISTANT = "Muse";
/** The words on the button that opens the panel. */
export const buttonLabelFor = (w: { label: string | null; name: string | null }) => w.label?.trim() || `Style with ${w.name?.trim() || ASSISTANT}`;

export const VOICES: { label: string; voice: string }[] = [
  { label: "Warm and concise", voice: "warm, confident, concise, specific. Like a good stylist, not a salesperson" },
  { label: "Gracious and formal", voice: "gracious, unhurried and precise, like a family tailor. Short sentences" },
  { label: "Upbeat and casual", voice: "friendly, upbeat and casual, like a stylish friend. Plain words, no slang" },
];

/** Default page colours the accent has to be readable on. */
const PAPER = ["#f7f5f0", "#efebe3"];
export const accentProblem = (accent: string, m: Merchant): string | null => {
  const worst = Math.min(...[m.theme["--color-paper"] ?? PAPER[0], m.theme["--color-linen"] ?? PAPER[1]].map((bg) => contrast(accent, bg)));
  return worst >= 4.5 ? null : `Too light to read on your page: ${worst.toFixed(1)}:1, and text needs 4.5:1.`;
};

const line = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.replace(/\s+/g, " ").trim().slice(0, max) : null);
const whole = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const one = <T,>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

/** Settings come from the browser in this prototype, so every field is checked and bounded. */
export function parseSettings(v: unknown, m: Merchant): Settings {
  const x = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const w = (x.widget && typeof x.widget === "object" ? x.widget : {}) as Record<string, unknown>;
  const accent = typeof x.accent === "string" && /^#[0-9a-f]{6}$/i.test(x.accent) && !accentProblem(x.accent, m) ? x.accent : null;
  const own = new Set(m.products.map((p) => p.id));
  const categories = new Set(m.products.map((p) => p.category));
  const among = (list: unknown, set: Set<string>) => (Array.isArray(list) ? [...new Set(list.filter((id): id is string => typeof id === "string" && set.has(id)))] : []);
  const blocked = among(x.blocked, categories);
  const [low, high] = [whole(x.priceMin, 1, 1_000_000), whole(x.priceMax, 1, 1_000_000)];
  return {
    paused: x.paused === true,
    tryOn: x.tryOn !== false,
    uploads: x.uploads !== false,
    voice: line(x.voice, 200),
    personality: line(x.personality, 160),
    audience: line(x.audience, 160),
    guidelines: line(x.guidelines, 400),
    greeting: line(x.greeting, 120),
    accent,
    discountCap: whole(x.discountCap, 0, PLATFORM_DISCOUNT_MAX),
    excluded: among(x.excluded, own),
    blocked,
    priority: among(x.priority, categories).filter((c) => !blocked.includes(c)),
    aesthetics: Array.isArray(x.aesthetics) ? [...new Set(x.aesthetics.filter(isStyle))].slice(0, 5) : [],
    priceMin: low,
    priceMax: high !== null && low !== null && high < low ? null : high,
    retentionDays: one(x.retentionDays, RETENTION, 90),
    widget: {
      side: one(w.side, ["right", "left"] as const, "right"),
      name: line(w.name, 24),
      label: line(w.label, 28),
      logo: typeof w.logo === "string" && w.logo.length <= LOGO_MAX && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(w.logo) ? w.logo : null,
      font: one(w.font, ["muse", "store", "serif"] as const, "muse"),
      width: one(w.width, [480, 600, 720] as const, 600),
      mode: one(w.mode, ["light", "dark"] as const, "light"),
    },
  };
}

export function withSettings(m: Merchant, s: Settings): Merchant {
  const rules: MerchantRules = { blocked: s.blocked, priority: s.priority, aesthetics: s.aesthetics, priceMin: s.priceMin, priceMax: s.priceMax, audience: s.audience, personality: s.personality, guidelines: s.guidelines };
  return {
    ...m,
    voice: s.voice ?? m.voice,
    discountCap: s.discountCap ?? m.discountCap,
    theme: s.accent ? { ...m.theme, "--color-clay": s.accent, "--muse-accent": s.accent } : m.theme,
    muse: { ...m.muse, greeting: s.greeting ?? m.muse.greeting },
    excluded: s.excluded,
    rules,
  };
}

/** Why the merchant's rules keep a piece out of Muse's suggestions. Null means it may be suggested. */
export function ruledOut(m: Merchant, p: Product): string | null {
  const r = m.rules;
  if (m.excluded?.includes(p.id)) return "Excluded by you";
  if (r?.blocked.includes(p.category)) return `${p.category} are excluded`;
  if (r?.priceMin && p.price < r.priceMin) return "Below your price range";
  if (r?.priceMax && p.price > r.priceMax) return "Above your price range";
  return null;
}

/** What Muse may draw on: the merchant's catalogue, minus everything their rules leave out. */
export const recommendable = (m: Merchant): Product[] => m.products.filter((p) => !ruledOut(m, p));

/** The same, plus a piece the shopper picked themselves: they can still build a look around it. */
export const recommendableWith = (m: Merchant, lead: Product): Product[] => {
  const pool = recommendable(m);
  return pool.some((p) => p.id === lead.id) ? pool : [...pool, lead];
};
