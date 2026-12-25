// The A/B test: the same store with and without Muse. The visitors are simulated from a fixed seed; the statistics are real.
import type { Merchant } from "@/lib/merchants/types";

export interface Arm {
  visitors: number;
  orders: number;
  revenue: number;
  /** Sum of squared order values, for the spread of revenue per visitor. */
  revenueSq: number;
  returns: number;
}

export interface Estimate {
  a: number;
  b: number;
  diff: number;
  low: number;
  high: number;
  p: number;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `days` of visitors, split evenly. Each visitor either orders or doesn't, so the totals carry real sampling noise. */
export function runTest(m: Merchant, days: number): [Arm, Arm] {
  const { visitors, rate, order, returns } = m.demo.test;
  const r = rng([...m.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) | 0);
  const arms: [Arm, Arm] = [0, 1].map(() => ({ visitors: 0, orders: 0, revenue: 0, revenueSq: 0, returns: 0 })) as [Arm, Arm];
  for (let i = 0; i < visitors * 2 * days; i++) {
    const k = r() < 0.5 ? 0 : 1;
    const arm = arms[k];
    arm.visitors++;
    if (r() >= rate[k]) continue;
    // Averages out at order[k], with many small baskets and a few big ones.
    const value = Math.round(order[k] * (0.4 - 0.6 * Math.log(1 - r())));
    arm.orders++;
    arm.revenue += value;
    arm.revenueSq += value * value;
    if (r() < returns[k]) arm.returns++;
  }
  return arms;
}

/** Area under the normal curve beyond |z|, both sides. Abramowitz & Stegun 7.1.26. */
export function pValue(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  return Math.min(1, t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x));
}

const estimate = (a: number, b: number, varA: number, varB: number): Estimate => {
  const diff = b - a;
  const se = Math.sqrt(varA + varB);
  return { a, b, diff, low: diff - 1.96 * se, high: diff + 1.96 * se, p: se ? pValue(diff / se) : 1 };
};

export function compare([a, b]: [Arm, Arm]) {
  const rate = (x: number, n: number): [number, number] => { const p = n ? x / n : 0; return [p, n ? (p * (1 - p)) / n : 0]; };
  const perVisitor = (x: Arm): [number, number] => { const mean = x.revenue / x.visitors; return [mean, (x.revenueSq / x.visitors - mean * mean) / x.visitors]; };
  const orderValue = (x: Arm): [number, number] => { const mean = x.orders ? x.revenue / x.orders : 0; return [mean, x.orders ? (x.revenueSq / x.orders - mean * mean) / x.orders : 0]; };
  const of = (f: (x: Arm) => [number, number]) => { const [ma, va] = f(a), [mb, vb] = f(b); return estimate(ma, mb, va, vb); };
  // If the split itself is lopsided, nothing else can be trusted.
  const n = a.visitors + b.visitors;
  const splitP = pValue((b.visitors - n / 2) / Math.sqrt(n / 4));
  return { conversion: of((x) => rate(x.orders, x.visitors)), revenue: of(perVisitor), order: of(orderValue), returns: of((x) => rate(x.returns, x.orders)), splitP };
}

/** Visitors each side needs to spot a relative lift this big, 80% of the time, at 5% significance. */
export function visitorsNeeded(baseRate: number, lift: number): number {
  const p2 = baseRate * (1 + lift);
  return Math.ceil(((1.96 + 0.8416) ** 2 * (baseRate * (1 - baseRate) + p2 * (1 - p2))) / (p2 - baseRate) ** 2);
}

/** The smallest lift worth detecting. Fixed before the test starts, so nobody stops it the moment it looks good. */
export const TARGET_LIFT = 0.1;

export type Verdict = "better" | "worse" | "unclear" | "early" | "invalid";

/** Decides on revenue per visitor, because conversion alone can rise while baskets shrink. */
export function verdict(c: ReturnType<typeof compare>, visitors: number, needed: number): Verdict {
  if (c.splitP < 0.001) return "invalid";
  if (visitors < needed) return "early";
  if (c.revenue.low > 0) return "better";
  if (c.revenue.high < 0) return "worse";
  return "unclear";
}
