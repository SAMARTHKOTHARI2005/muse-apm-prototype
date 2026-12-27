// Plans, usage and invoices for the billing page. The prices are proposals, the same ones as in the pitch deck. They are not Razorpay's.
import type { Month } from "./metrics";

export type PlanId = "starter" | "growth" | "enterprise";
export interface Plan {
  id: PlanId;
  name: string;
  /** Rupees a month, before GST. */
  price: number;
  /** True when the price is where the plan starts, not what everyone pays. */
  from?: boolean;
  /** The store traffic the plan is meant for. */
  visits: string;
  /** Styling sessions included each month. One session is one visit in which a shopper asked for a look. */
  sessions: number;
  includes: string[];
}

export const PLANS: Plan[] = [
  { id: "starter", name: "Starter", price: 1999, visits: "15,000 to 50,000 store visits a month", sessions: 1000, includes: ["Stylist and 3D try-on", "Lost looks"] },
  { id: "growth", name: "Growth", price: 4999, visits: "50,000 to 2.5 lakh store visits a month", sessions: 2500, includes: ["Everything in Starter", "Full Studio: sets, tests and analytics"] },
  { id: "enterprise", name: "Enterprise", price: 24999, from: true, visits: "Above 2.5 lakh store visits a month", sessions: 12500, includes: ["Everything in Growth", "Insights Pro", "Several stores and staff roles"] },
];

/** Rupees for one styling session past what's included. It rises with the store's average order. */
export const SESSION_STEPS = [
  { below: 2500, price: 2 },
  { below: 3200, price: 3 },
  { below: 4000, price: 4 },
  { below: Infinity, price: 5 },
] as const;
export const sessionPrice = (averageOrder: number) => SESSION_STEPS.find((s) => averageOrder < s.below)!.price;

/** Sold on top of a plan. None of them is switched on in the prototype, so none is ever billed here. */
export const ADD_ONS = [
  { name: "AI photo try-on", price: "₹15 a picture", note: "Planned. The 3D figure and the photo overlay are part of every plan." },
  { name: "Insights Pro", price: "₹1,999 a month", note: "Included in Enterprise" },
  { name: "Data access (API)", price: "₹15,000 a month", note: "" },
  { name: "Enterprise set-up", price: "₹75,000 once", note: "Waived when a store moves up from Growth" },
] as const;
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
/** The biggest plan used to be called Scale. A browser that saved that name still finds its plan. */
const renamed = (v: unknown) => (v === "scale" ? "enterprise" : v);

/** The plan as it stands this month. A change that was waiting for this month has happened. */
export function settle(v: unknown, month: string): PlanState {
  const x = (v && typeof v === "object" ? v : {}) as Partial<PlanState>;
  const past = (Array.isArray(x.log) ? x.log : []).map((e) => ({ ...e, id: renamed(e?.id) as PlanId })).filter((e) => isPlan(e?.id) && /^\d{4}-\d\d-\d\d$/.test(e.from)).slice(-60);
  const id = planById(renamed(x.id)).id;
  const state: PlanState = { id, next: null, log: past.length ? past : [{ id, from: START.log[0].from }] };
  const n = x.next && { ...x.next, id: renamed(x.next.id) as PlanId | "none" };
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
/** What the sessions past the allowance cost. `averageOrder` is the store's own, in rupees. */
export const extras = (p: Plan, asked: number, averageOrder: number) => Math.max(0, asked - p.sessions) * sessionPrice(averageOrder);

/** What one month costs: the plan it began with, any upgrade part-way through, and usage past the plan it ended with. */
export function costOf(month: string, asked: number, averageOrder: number, state: PlanState) {
  const at = state.log.filter((e) => e.from <= `${month}-01`).at(-1) ?? state.log[0];
  let plan = planById(at.id), base = plan.price;
  for (const e of state.log.filter((x) => x.from.startsWith(month) && x.from > `${month}-01`)) {
    const to = planById(e.id);
    base += Math.max(0, upgradeCost(plan, to, e.from));
    plan = to;
  }
  const extra = extras(plan, asked, averageOrder);
  return { plan: plan.name, base, extra, total: base + extra };
}

/** Bills for the months already finished, worked out from that month's usage. */
export const invoices = (months: Month[], current: string, averageOrder: number, state: PlanState): Invoice[] =>
  months
    .filter((m) => m.month < current)
    .slice(1) // the first month in the history is only a few days long
    .filter((m) => !(ended(state, m.month)))
    .map((m) => ({ id: `DEMO-${m.month.replace("-", "")}`, month: m.month, ...costOf(m.month, m.asked, averageOrder, state) }))
    .reverse();
