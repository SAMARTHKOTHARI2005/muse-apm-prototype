// Plans, usage and invoices for the billing page. The prices are made up to show how billing would work. They are not Razorpay's.
import type { Month } from "./metrics";

export type PlanId = "starter" | "growth" | "scale";
export interface Plan {
  id: PlanId;
  name: string;
  /** Rupees a month. */
  price: number;
  requests: number;
  tryOns: number;
  /** Rupees for each one past what's included. Zero means Muse simply stops counting. */
  extraRequest: number;
  extraTryOn: number;
  includes: string[];
}

export const PLANS: Plan[] = [
  { id: "starter", name: "Starter", price: 1499, requests: 500, tryOns: 100, extraRequest: 2, extraTryOn: 10, includes: ["Stylist, bag and checkout hand-over", "Brand voice and widget design", "Overview and catalogue checks"] },
  { id: "growth", name: "Growth", price: 4999, requests: 2500, tryOns: 500, extraRequest: 1.5, extraTryOn: 8, includes: ["Everything in Starter", "Analytics, insights and reports", "Sets and the experiment"] },
  { id: "scale", name: "Scale", price: 14999, requests: 10000, tryOns: 2500, extraRequest: 1, extraTryOn: 5, includes: ["Everything in Growth", "More than one store", "A named person to call"] },
];
export const planById = (id: unknown): Plan => PLANS.find((p) => p.id === id) ?? PLANS[1];

export interface PlanState {
  id: PlanId;
  /** A smaller plan, or none, that starts next month. */
  next: { id: PlanId | "none"; from: string } | null;
  /** Every plan so far, and the day it began, so an old bill keeps its old price. */
  log: { id: PlanId; from: string }[];
}
export const START: PlanState = { id: "growth", next: null, log: [{ id: "growth", from: "2026-01-01" }] };

const isPlan = (v: unknown): v is PlanId => PLANS.some((p) => p.id === v);

/** The plan as it stands this month. A change that was waiting for this month has happened. */
export function settle(v: unknown, month: string): PlanState {
  const x = (v && typeof v === "object" ? v : {}) as Partial<PlanState>;
  const past = (Array.isArray(x.log) ? x.log : []).filter((e) => isPlan(e?.id) && /^\d{4}-\d\d-\d\d$/.test(e.from)).slice(-60);
  const id = planById(x.id).id;
  const state: PlanState = { id, next: null, log: past.length ? past : [{ id, from: START.log[0].from }] };
  const n = x.next;
  if (!n || typeof n.from !== "string" || !(n.id === "none" || isPlan(n.id))) return state;
  if (n.from > month || n.id === "none") return { ...state, next: { id: n.id, from: n.from } };
  return moveTo(state, n.id, `${n.from}-01`);
}
export const moveTo = (s: PlanState, id: PlanId, day: string): PlanState => ({ id, next: null, log: [...s.log, { id, from: day }] });
export const ended = (s: PlanState, month: string) => s.next?.id === "none" && s.next.from <= month;

export const nextMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};
const daysInMonth = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();

/** What a bigger plan costs for the rest of this month. */
export const upgradeCost = (from: Plan, to: Plan, today: string) => {
  const total = daysInMonth(today.slice(0, 7));
  return Math.round(((to.price - from.price) * (total - Number(today.slice(8, 10)) + 1)) / total);
};

export interface Invoice {
  id: string;
  month: string;
  plan: string;
  base: number;
  extra: number;
  total: number;
}
export const extras = (p: Plan, u: { asked: number; tryOns: number }) => Math.round(Math.max(0, u.asked - p.requests) * p.extraRequest + Math.max(0, u.tryOns - p.tryOns) * p.extraTryOn);

/** What one month costs: the plan it began with, any upgrade part-way through, and usage past the plan it ended with. */
export function costOf(month: string, usage: { asked: number; tryOns: number }, state: PlanState) {
  const at = state.log.filter((e) => e.from <= `${month}-01`).at(-1) ?? state.log[0];
  let plan = planById(at.id), base = plan.price;
  for (const e of state.log.filter((x) => x.from.startsWith(month) && x.from > `${month}-01`)) {
    const to = planById(e.id);
    base += Math.max(0, upgradeCost(plan, to, e.from));
    plan = to;
  }
  const extra = extras(plan, usage);
  return { plan: plan.name, base, extra, total: base + extra };
}

/** Bills for the months already finished, worked out from that month's usage. */
export const invoices = (months: Month[], current: string, state: PlanState): Invoice[] =>
  months
    .filter((m) => m.month < current)
    .slice(1) // the first month in the history is only a few days long
    .filter((m) => !(ended(state, m.month)))
    .map((m) => ({ id: `DEMO-${m.month.replace("-", "")}`, month: m.month, ...costOf(m.month, m, state) }))
    .reverse();
