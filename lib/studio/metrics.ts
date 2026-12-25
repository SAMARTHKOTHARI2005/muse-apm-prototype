// Studio's numbers, counted from visits. One function per page section; nothing here guesses.
import { getProduct, isAvailable } from "@/lib/catalogue";
import type { Merchant } from "@/lib/merchants/types";
import { styleLabel } from "@/lib/styles";
import { OCCASION } from "./analytics";
import type { Journey } from "./journeys";

const DAY = 86_400_000;
const IST = 5.5 * 3_600_000;
/** The merchant's own day, as YYYY-MM-DD. */
export const dayOf = (t: number) => new Date(t + IST).toISOString().slice(0, 10);
const startOf = (day: string) => new Date(`${day}T00:00:00+05:30`).getTime();

export interface Range {
  /** Both ends included, in the merchant's time zone. */
  from: string;
  to: string;
}
export const isDay = (v: unknown): v is string => typeof v === "string" && /^20\d\d-[01]\d-[0-3]\d$/.test(v) && !Number.isNaN(startOf(v));
export const lastDays = (n: number, today: number): Range => ({ from: dayOf(today - (n - 1) * DAY), to: dayOf(today) });
export const daysIn = (r: Range) => Math.round((startOf(r.to) - startOf(r.from)) / DAY) + 1;
/** The same number of days, just before. */
export const before = (r: Range): Range => ({ from: dayOf(startOf(r.from) - daysIn(r) * DAY), to: dayOf(startOf(r.from) - DAY) });
export const within = (js: Journey[], r: Range) => {
  const [a, b] = [startOf(r.from), startOf(r.to) + DAY];
  return js.filter((j) => { const t = Date.parse(j.at); return t >= a && t < b; });
};

export interface Totals {
  sessions: number;
  shoppers: number;
  asked: number;
  completed: number;
  outfits: number;
  tryOns: number;
  added: number;
  checkouts: number;
  orders: number;
  revenue: number;
  conversion: number;
  aov: number;
  itemsPerOrder: number;
  live: number;
}

const share = (n: number, of: number) => (of ? n / of : 0);
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((n, x) => n + f(x), 0);

export function totals(js: Journey[]): Totals {
  const orders = js.filter((j) => j.order);
  const revenue = sum(orders, (j) => j.order!.total);
  return {
    sessions: js.length,
    shoppers: new Set(js.map((j) => j.who)).size,
    asked: js.filter((j) => j.asked).length,
    completed: js.filter((j) => j.looks.length).length,
    outfits: sum(js, (j) => j.looks.length),
    tryOns: sum(js, (j) => j.tried.length),
    added: sum(js, (j) => j.added.length),
    checkouts: js.filter((j) => j.checkout).length,
    orders: orders.length,
    revenue,
    conversion: share(orders.length, js.length),
    aov: Math.round(share(revenue, orders.length)),
    itemsPerOrder: share(sum(orders, (j) => j.order!.ids.length), orders.length),
    live: js.filter((j) => j.source === "live").length,
  };
}

export interface Bucket {
  /** First day of the bucket. */
  day: string;
  sessions: number;
  completed: number;
  tryOns: number;
  orders: number;
  revenue: number;
}

/** Days for a short range, weeks for a long one. Empty days stay in, as zero. */
export function overTime(js: Journey[], r: Range): { unit: "day" | "week"; buckets: Bucket[] } {
  const n = daysIn(r);
  const unit = n > 31 ? "week" : "day";
  const size = unit === "week" ? 7 : 1;
  const start = startOf(r.to) + DAY - Math.ceil(n / size) * size * DAY; // whole weeks, counted back from the last day
  const buckets = Array.from({ length: Math.ceil(n / size) }, (_, i) => ({ day: dayOf(Math.max(startOf(r.from), start + i * size * DAY)), sessions: 0, completed: 0, tryOns: 0, orders: 0, revenue: 0 }));
  for (const j of js) {
    const b = buckets[Math.floor((Date.parse(j.at) - start) / (size * DAY))];
    if (!b) continue;
    b.sessions++;
    if (j.looks.length) b.completed++;
    b.tryOns += j.tried.length;
    if (j.order) {
      b.orders++;
      b.revenue += j.order.total;
    }
  }
  return { unit, buckets };
}

export interface Month {
  month: string; // YYYY-MM
  asked: number;
  tryOns: number;
  orders: number;
}
export function byMonth(js: Journey[]): Month[] {
  const m = new Map<string, Month>();
  for (const j of js) {
    const month = dayOf(Date.parse(j.at)).slice(0, 7);
    const row = m.get(month) ?? { month, asked: 0, tryOns: 0, orders: 0 };
    if (j.asked) row.asked++;
    row.tryOns += j.tried.length;
    if (j.order) row.orders++;
    m.set(month, row);
  }
  return [...m.values()].sort((a, b) => a.month.localeCompare(b.month));
}

/** Each step contains the next, so the bars can only narrow. */
export function funnel(js: Journey[]) {
  const reached = js.map((j) => (j.order ? 5 : j.checkout ? 4 : j.added.length ? 3 : j.looks.length ? 2 : j.asked ? 1 : 0));
  return ["Opened Muse", "Asked for a look", "Got a complete look", "Added to bag", "Started checkout", "Ordered"].map((label, i) => ({ label, count: reached.filter((n) => n >= i).length }));
}

export interface ProductRow {
  id: string;
  /** Visits in which Muse suggested it, and what followed. */
  shown: number;
  viewed: number;
  tried: number;
  added: number;
  ordered: number;
  swappedOut: number;
  swappedIn: number;
  removed: number;
}

export function productRows(js: Journey[]): ProductRow[] {
  const rows = new Map<string, ProductRow>();
  const at = (id: string) => {
    let r = rows.get(id);
    if (!r) rows.set(id, (r = { id, shown: 0, viewed: 0, tried: 0, added: 0, ordered: 0, swappedOut: 0, swappedIn: 0, removed: 0 }));
    return r;
  };
  const each = (ids: string[], key: Exclude<keyof ProductRow, "id">) => new Set(ids).forEach((id) => at(id)[key]++);
  for (const j of js) {
    each(j.looks.flat(), "shown");
    each(j.viewed, "viewed");
    each(j.tried.flat(), "tried");
    each(j.added, "added");
    each(j.order?.ids ?? [], "ordered");
    each(j.swaps.map((s) => s.from), "swappedOut");
    each(j.swaps.map((s) => s.to), "swappedIn");
    each(j.removed, "removed");
  }
  return [...rows.values()].filter((r) => getProduct(r.id)).sort((a, b) => b.shown - a.shown);
}

export interface Pair {
  a: string;
  b: string;
  count: number;
}
const topPairs = (lists: string[][], limit: number): Pair[] => {
  const n = new Map<string, number>();
  for (const l of lists) {
    const ids = [...new Set(l)].sort();
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => n.set(`${a}|${b}`, (n.get(`${a}|${b}`) ?? 0) + 1)));
  }
  return [...n].sort((x, y) => y[1] - x[1]).slice(0, limit).map(([k, count]) => { const [a, b] = k.split("|"); return { a, b, count }; });
};

export interface SwapRow extends Pair {
  /** What it was worn with most often when shoppers changed it. */
  with: string | null;
}

export interface ColourPair {
  top: string;
  bottom: string;
  shown: number;
  /** Share of visits shown this pairing that went on to try it on or bag it. */
  rate: number;
}

export interface Behaviour {
  occasions: { label: string; count: number }[];
  styles: { label: string; count: number }[];
  colours: { label: string; count: number }[];
  budget: { median: number | null; given: number };
  triedFirst: { tried: number; notTried: number };
}

const tally = (xs: string[]) => {
  const n = new Map<string, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
};

export function behaviour(js: Journey[]): Behaviour {
  const asked = js.filter((j) => j.asked);
  const budgets = asked.flatMap((j) => j.budget ?? []).sort((a, b) => a - b);
  const [tried, not] = [js.filter((j) => j.tried.length), js.filter((j) => j.looks.length && !j.tried.length)];
  const bagged = (l: Journey[]) => share(l.filter((j) => j.added.length).length, l.length);
  return {
    occasions: tally(asked.flatMap((j) => (j.occasion ? [OCCASION[j.occasion]] : []))),
    styles: tally(asked.flatMap((j) => j.styles.map(styleLabel))).slice(0, 8),
    colours: tally(asked.flatMap((j) => j.colours)).slice(0, 8),
    budget: { median: budgets.length ? budgets[Math.floor((budgets.length - 1) / 2)] : null, given: budgets.length },
    triedFirst: { tried: bagged(tried), notTried: bagged(not) },
  };
}

/** The garment a swapped piece was worn with. Shoes only if there was nothing else. */
const worn = (ids: string[]): string | null => {
  const ranked = tally(ids).map((x) => x.label);
  return ranked.find((id) => ["top", "bottom", "layer"].includes(getProduct(id)?.slot ?? "")) ?? ranked[0] ?? null;
};

export interface Combos {
  swaps: SwapRow[];
  together: Pair[];
  colours: ColourPair[];
}

export function combos(js: Journey[]): Combos {
  const swaps = new Map<string, { count: number; with: string[] }>();
  for (const s of js.flatMap((j) => j.swaps)) {
    const k = `${s.from}|${s.to}`;
    const row = swaps.get(k) ?? { count: 0, with: [] };
    row.count++;
    row.with.push(...s.with);
    swaps.set(k, row);
  }
  const colours = new Map<string, { shown: number; liked: number }>();
  for (const j of js) {
    const liked = [...j.tried, j.added];
    const seen = new Map<string, boolean>();
    for (const l of j.looks) {
      const [top, bottom] = ["top", "bottom"].map((slot) => l.map(getProduct).find((p) => p?.slot === slot));
      if (!top || !bottom) continue;
      const k = `${top.colour}|${bottom.colour}`;
      seen.set(k, !!seen.get(k) || liked.some((x) => x.includes(top.id) && x.includes(bottom.id)));
    }
    for (const [k, yes] of seen) {
      const c = colours.get(k) ?? { shown: 0, liked: 0 };
      c.shown++;
      if (yes) c.liked++;
      colours.set(k, c);
    }
  }
  return {
    swaps: [...swaps].map(([k, v]) => { const [a, b] = k.split("|"); return { a, b, count: v.count, with: worn(v.with) }; }).filter((s) => getProduct(s.a) && getProduct(s.b)).sort((x, y) => y.count - x.count).slice(0, 12),
    together: topPairs(js.map((j) => j.added), 8).filter((p) => getProduct(p.a) && getProduct(p.b)),
    colours: [...colours].map(([k, c]) => { const [top, bottom] = k.split("|"); return { top, bottom, shown: c.shown, rate: share(c.liked, c.shown) }; }).sort((a, b) => b.shown - a.shown),
  };
}

/** Pieces shoppers were shown that are sold out in some of their sizes today. The closest thing to fit data without returns. */
export function sizeGaps(rows: ProductRow[], m: Merchant) {
  const byId = new Map(m.products.map((p) => [p.id, p]));
  return rows
    .flatMap((r) => {
      const p = byId.get(r.id);
      const out = p?.variants.filter((v) => v.stock === 0).map((v) => v.size) ?? [];
      return p && isAvailable(p) && out.length ? [{ id: r.id, shown: r.shown, out, of: p.variants.length }] : [];
    })
    .slice(0, 8);
}
