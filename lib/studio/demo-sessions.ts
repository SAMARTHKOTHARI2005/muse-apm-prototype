// Illustrative Muse sessions for the Studio demo. Synthetic: generated from templates with a fixed seed.
// Each session stores the shopper's words and the brief Muse read from them. Whether a look could be built
// is NOT stored here: Studio works that out by replaying each brief through the real outfit engine.
import type { Merchant } from "@/lib/merchants/types";
import { OCCASIONS } from "@/lib/occasions";
import type { Brief, Occasion } from "@/lib/types";

export interface DemoSession {
  id: string;
  at: string; // ISO date
  text: string;
  brief: Brief;
  source: "demo" | "live";
}

export function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fmt = (n: number, r: () => number) => {
  const k = n % 1000 === 0 ? `${n / 1000}k` : null;
  const opts = [`₹${n.toLocaleString("en-IN")}`, `under ${n}`, `budget ${n.toLocaleString("en-IN")}`, k ? `${k} max` : `Rs ${n}`];
  return opts[Math.floor(r() * opts.length)];
};

interface Template {
  occasion: Occasion;
  weight: number;
  budgets: number[];
  lines: string[];
  kurta?: number; // share of briefs that ask for a kurta
  notFormal?: number;
}

/** Colours demo shoppers mention, repeated by how often. */
const COLOURS_ASKED = ["navy", "navy", "sage", "sage", "sage", "lavender", "lavender", "ivory", "ivory", "wine", "wine", "teal", "pink", "pink", "black", "green", "mustard"];

const TEMPLATES: Template[] = [
  {
    occasion: "festive",
    weight: 30,
    budgets: [3500, 3500, 4000, 4000, 4500, 5000, 5000, 5500, 6000, 7000],
    kurta: 0.7,
    lines: [
      "cousin's sangeet next week, want a kurta look {b}",
      "mehendi function, something light and festive {b}",
      "diwali puja at home, kurta and something comfortable {b}",
      "sangeet outfit pls, not too heavy {b}",
      "haldi ceremony, I like ivory or sage {b}",
      "festive look for my sister's mehendi {b}",
      "need a kurta set for a family puja, {b}",
    ],
  },
  {
    occasion: "engagement",
    weight: 24,
    budgets: [4000, 5000, 5000, 5500, 6000, 7000, 8000, 9000],
    notFormal: 0.45,
    lines: [
      "friend's engagement, classy but not too formal {b}",
      "roka ceremony this sunday, want to look sharp {b}",
      "sagai of my best friend, something elegant {b}",
      "engagement cocktail evening, dressy but modern {b}",
      "cousin's engagement, smart look, {b}",
    ],
  },
  {
    occasion: "office",
    weight: 18,
    budgets: [4500, 5000, 5000, 6000, 7000],
    lines: ["office presentation, sharp but not stiff {b}", "first week at a new job {b}", "client meeting look {b}", "interview outfit {b}"],
  },
  {
    occasion: "date",
    weight: 16,
    budgets: [4000, 4500, 5000, 5000, 6000],
    lines: ["dinner date this friday {b}", "birthday dinner, smart casual {b}", "date night, relaxed but put together {b}"],
  },
  {
    occasion: "casual",
    weight: 12,
    budgets: [3000, 3500, 4000, 4500, 5000],
    lines: ["weekend brunch look {b}", "college fest, easy and cool {b}", "travel outfit for goa {b}"],
  },
];

export const DEMO_TODAY = new Date("2026-12-25T23:59:00+05:30");

/** One week of requests ending `today`. Earlier weeks use another seed and another ID prefix. */
export function demoSessions(merchant: Merchant, count = 360, today = DEMO_TODAY, week = 0): DemoSession[] {
  const r = rng(20261225 - week);
  const templates = TEMPLATES.map((t) => ({ ...t, weight: merchant.demo.weights?.[t.occasion] ?? t.weight, budgets: t.budgets.map((b) => b * merchant.demo.budgetScale) }));
  const total = templates.reduce((n, t) => n + t.weight, 0);
  const tint = rng(77 + week);
  const out: DemoSession[] = [];
  for (let i = 0; i < count; i++) {
    let roll = r() * total;
    const t = templates.find((x) => (roll -= x.weight) < 0) ?? templates[0];
    const budget = t.budgets[Math.floor(r() * t.budgets.length)];
    const kurta = !!t.kurta && r() < t.kurta;
    const notFormal = !!t.notFormal && r() < t.notFormal;
    let text = t.lines[Math.floor(r() * t.lines.length)].replace("{b}", fmt(budget, r));
    if (kurta && !/kurta/.test(text)) text = text.replace(/look|outfit/, "kurta look");
    const liked = tint() < 0.55 ? COLOURS_ASKED[Math.floor(tint() * COLOURS_ASKED.length)] : null;
    if (liked && !/ivory|sage/.test(text)) text += `, ${liked} if you have it`;
    const brief: Brief = {
      occasion: t.occasion,
      budget,
      styles: t.occasion === "festive" ? ["festive"] : [],
      avoidColours: [],
      formality: notFormal ? 3 : OCCASIONS[t.occasion].formality,
      ...(kurta ? { kinds: { top: "kurta" } } : {}),
      ...(notFormal ? { notFormal: true } : {}),
      ...(liked ? { likeColours: [liked] } : {}),
    };
    const at = new Date(today.getTime() - Math.floor(r() * 7 * 24 * 60) * 60000).toISOString();
    out.push({ id: `S${week ? `${week}-` : ""}${String(i + 1).padStart(4, "0")}`, at, text, brief, source: "demo" });
  }
  return out;
}
