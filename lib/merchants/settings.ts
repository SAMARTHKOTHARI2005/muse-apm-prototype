// What a merchant can change in Muse Studio. Applied on top of their settings file, on the storefront and on the server alike.
import { contrast } from "@/lib/contrast";
import type { Product } from "@/lib/types";
import type { Merchant } from "./types";

export interface Settings {
  paused: boolean;
  /** Null means "as set up". */
  voice: string | null;
  greeting: string | null;
  accent: string | null;
  discountCap: number | null;
  /** Products Muse may not recommend. They stay on sale in the store. */
  excluded: string[];
}

export const DEFAULT_SETTINGS: Settings = { paused: false, voice: null, greeting: null, accent: null, discountCap: null, excluded: [] };

/** No merchant can let Muse discount more than this, whatever they choose. */
export const PLATFORM_DISCOUNT_MAX = 25;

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

/** Settings come from the browser in this prototype, so every field is checked and bounded. */
export function parseSettings(v: unknown, m: Merchant): Settings {
  const x = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const cap = x.discountCap;
  const accent = typeof x.accent === "string" && /^#[0-9a-f]{6}$/i.test(x.accent) && !accentProblem(x.accent, m) ? x.accent : null;
  const own = new Set(m.products.map((p) => p.id));
  return {
    paused: x.paused === true,
    voice: line(x.voice, 200),
    greeting: line(x.greeting, 120),
    accent,
    discountCap: typeof cap === "number" && Number.isInteger(cap) && cap >= 0 && cap <= PLATFORM_DISCOUNT_MAX ? cap : null,
    excluded: Array.isArray(x.excluded) ? [...new Set(x.excluded.filter((id): id is string => typeof id === "string" && own.has(id)))] : [],
  };
}

export function withSettings(m: Merchant, s: Settings): Merchant {
  return {
    ...m,
    voice: s.voice ?? m.voice,
    discountCap: s.discountCap ?? m.discountCap,
    theme: s.accent ? { ...m.theme, "--color-clay": s.accent, "--muse-accent": s.accent } : m.theme,
    muse: { ...m.muse, greeting: s.greeting ?? m.muse.greeting },
    excluded: s.excluded,
  };
}

/** What Muse may draw on: the merchant's catalogue, minus anything they've told it to leave out. */
export const recommendable = (m: Merchant): Product[] => (m.excluded?.length ? m.products.filter((p) => !m.excluded!.includes(p.id)) : m.products);

/** The same, plus a piece the shopper picked themselves: they can still build a look around it. */
export const recommendableWith = (m: Merchant, lead: Product): Product[] => {
  const pool = recommendable(m);
  return pool.some((p) => p.id === lead.id) ? pool : [...pool, lead];
};
