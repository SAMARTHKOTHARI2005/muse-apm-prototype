// Lost looks: replay every recorded brief through the real outfit engine, find the demand Muse
// could not serve, and work out an action the merchant can approve. All numbers here are code.
import { inr } from "@/lib/explain";
import { recommendable } from "@/lib/merchants/settings";
import type { Merchant } from "@/lib/merchants/types";
import { OCCASIONS } from "@/lib/occasions";
import { buildOutfits } from "@/lib/outfits";
import type { Brief, Occasion } from "@/lib/types";
import type { DemoSession } from "./demo-sessions";

export interface Replayed {
  session: DemoSession;
  served: number; // looks Muse could build within budget
  bestTotal: number | null; // price of the top look it showed
  looks: string[][];
}

export interface Proposal {
  kind: "edit";
  productIds: string[];
  listTotal: number;
  discountPct: number;
  price: number;
  /** Lost sessions in this group whose stated budget covers the set price: a replay estimate, not a forecast. */
  covers: number;
}

export interface GapProposal {
  kind: "gap";
  cheapest: number | null;
  medianBudget: number;
}

export interface Opportunity {
  id: string;
  occasion: Occasion;
  kurta: boolean;
  band: string;
  asked: number;
  lost: number;
  stake: number; // sum of stated budgets in lost sessions
  lostBudgets: number[];
  samples: string[];
  proposal: Proposal | GapProposal;
}

export interface StudioStats {
  sessions: number;
  served: number;
  orders: number;
  revenue: number;
  aov: number;
  liveSessions: number;
}

/** Budget bands, scaled to what this merchant's looks cost. */
function bandsFor(m: Merchant): [number, string][] {
  const [a, b, c] = [3000, 4000, 5000].map((n) => n * m.demo.budgetScale);
  return [[a, `up to ${inr(a)}`], [b, `${inr(a)}–${b.toLocaleString("en-IN")}`], [c, `${inr(b)}–${c.toLocaleString("en-IN")}`], [Infinity, `above ${inr(c)}`]];
}

export function replay(sessions: DemoSession[], merchant: Merchant): Replayed[] {
  return sessions.map((session) => {
    const r = buildOutfits(session.brief, recommendable(merchant));
    return { session, served: r.outfits.length, bestTotal: r.outfits[0]?.total ?? null, looks: r.outfits.map((o) => o.items.map((p) => p.id)) };
  });
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
};

/**
 * The set that serves the most lost shoppers: try each stated budget from lowest up, and take the first
 * one the engine's best look can reach within the merchant's discount cap.
 */
function proposeFor(brief: Brief, lostBudgets: number[], merchant: Merchant): Proposal | GapProposal {
  for (const target of [...new Set(lostBudgets)].sort((a, b) => a - b)) {
    const look = buildOutfits({ ...brief, budget: Math.floor(target / (1 - merchant.discountCap / 100)) }, recommendable(merchant)).outfits[0];
    if (!look) continue;
    const discountPct = Math.min(merchant.discountCap, Math.max(0, Math.ceil(((look.total - target) / look.total) * 100)));
    const price = Math.round(look.total * (1 - discountPct / 100));
    return {
      kind: "edit",
      productIds: look.items.map((p) => p.id),
      listTotal: look.total,
      discountPct,
      price,
      covers: lostBudgets.filter((b) => b >= price).length,
    };
  }
  const all = buildOutfits({ ...brief, budget: null }, recommendable(merchant)).outfits;
  return { kind: "gap", cheapest: all.length ? Math.min(...all.map((o) => o.total)) : null, medianBudget: median(lostBudgets) };
}

export function findOpportunities(replayed: Replayed[], merchant: Merchant, limit = 3): Opportunity[] {
  const bands = bandsFor(merchant);
  const bandOf = (b: number) => bands.find(([max]) => b <= max)!;
  const groups = new Map<string, Replayed[]>();
  for (const r of replayed) {
    const b = r.session.brief;
    if (!b.occasion || b.budget === null) continue;
    const key = `${b.occasion}|${b.kinds?.top === "kurta" ? "kurta" : ""}|${bandOf(b.budget)[1]}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const opps: Opportunity[] = [];
  for (const [key, rs] of groups) {
    const lost = rs.filter((r) => r.served === 0);
    if (lost.length < 3) continue;
    const [occasion, kurta, band] = key.split("|");
    const lostBudgets = lost.map((r) => r.session.brief.budget!);
    const base: Brief = { ...lost[0].session.brief, budget: null };
    opps.push({
      id: `opp-${occasion}-${kurta || "any"}-${bandOf(lostBudgets[0])[0]}`.replace("Infinity", "top"),
      occasion: occasion as Occasion,
      kurta: kurta === "kurta",
      band,
      asked: rs.length,
      lost: lost.length,
      stake: lostBudgets.reduce((n, b) => n + b, 0),
      lostBudgets,
      samples: [...new Set(lost.map((r) => r.session.text))].slice(0, 5),
      proposal: proposeFor(base, lostBudgets, merchant),
    });
  }
  // Edits the merchant can act on first, then by money at stake. The same set is proposed once.
  const seen = new Set<string>();
  return opps
    .sort((a, b) => (a.proposal.kind === b.proposal.kind ? b.stake - a.stake : a.proposal.kind === "edit" ? -1 : 1))
    .filter((o) => {
      if (o.proposal.kind !== "edit") return true;
      const key = [...o.proposal.productIds].sort().join();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}

/** A fixed roll from 0 to 999 per session, so simulated steps never change between visits. */
export const dice = (id: string) => {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) % 1000;
};
/** Simulated: out of 1,000 sessions that got a look, how many go this far. Each step contains the next. */
export const ADDED = 260;
export const CHECKED_OUT = 145;
export const ORDERED = 95;

/** Illustrative funnel numbers. Purchases are simulated with a fixed seed for served sessions only. */
export function stats(replayed: Replayed[]): StudioStats {
  let orders = 0;
  let revenue = 0;
  for (const r of replayed) {
    if (!r.served || r.bestTotal === null) continue;
    if (dice(r.session.id) < ORDERED) {
      orders++;
      revenue += r.bestTotal;
    }
  }
  return {
    sessions: replayed.length,
    served: replayed.filter((r) => r.served > 0).length,
    orders,
    revenue,
    aov: orders ? Math.round(revenue / orders) : 0,
    liveSessions: replayed.filter((r) => r.session.source === "live").length,
  };
}

export const occasionLabel = (o: Occasion) => OCCASIONS[o].label;
