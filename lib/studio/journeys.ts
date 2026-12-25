// One record per visit to Muse: what the shopper asked for, saw, tried, changed, bagged and bought.
// Real visits are read from this browser's events. The rest are synthetic, so Studio has a history to show; every page says so.
import { getProduct, isAvailable, totalFor } from "@/lib/catalogue";
import { recommendable } from "@/lib/merchants/settings";
import type { Merchant } from "@/lib/merchants/types";
import { OCCASIONS } from "@/lib/occasions";
import { isStyle } from "@/lib/styles";
import type { Occasion, Style } from "@/lib/types";
import type { MuseEvent } from "@/lib/client/local-store";
import { DEMO_TODAY, demoSessions } from "./demo-sessions";
import { replay } from "./opportunities";

export interface Swap {
  from: string;
  to: string;
  /** The rest of the look at the time. */
  with: string[];
}

export interface Journey {
  id: string;
  at: string;
  /** One shopper can visit more than once. */
  who: string;
  source: "demo" | "live";
  asked: boolean;
  occasion: Occasion | null;
  budget: number | null;
  styles: Style[];
  colours: string[];
  looks: string[][];
  viewed: string[];
  /** Try-ons opened, and the ones that finished drawing. */
  tryStarted: number;
  tried: string[][];
  swaps: Swap[];
  removed: string[];
  added: string[];
  checkout: boolean;
  /** Only pieces that came from Muse, at the price paid. */
  order: { ids: string[]; total: number } | null;
}

const EMPTY = { asked: false, occasion: null, budget: null, styles: [], colours: [], looks: [], viewed: [], tryStarted: 0, tried: [], swaps: [], removed: [], added: [], checkout: false, order: null };

// ---- Synthetic history ----

/** A fixed roll from 0 to 1 for this name, so the demo never changes between visits. */
const roll = (name: string): number => {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

export const WEEKS = 26;
/** Requests in a week, counting back from this one: Muse is a little busier each week. */
export const weekSize = (week: number) => (week === 0 ? 360 : Math.round(360 * (1 - 0.027 * week) * (0.93 + 0.14 * roll(`week/${week}`))));
const TASTE: Record<Occasion, Style[]> = {
  engagement: ["classic", "contemporary-indian", "old-money"], festive: ["festive", "contemporary-indian", "classic"], office: ["business-formal", "smart-casual", "minimal"],
  date: ["smart-casual", "minimal", "old-money"], casual: ["streetwear", "minimal", "athleisure"],
} as Record<Occasion, Style[]>;

/** Each product draws shoppers in, and wins them over, to its own fixed degree. That is what gives the demo something to find. */
const pull = (id: string, what: "try" | "add" | "swap") => 0.45 + 1.1 * roll(`${what}/${id}`);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** Six months of made-up visits, busier each week, against the store's catalogue as set up. */
export function demoJourneys(m: Merchant, today = DEMO_TODAY): Journey[] {
  const out: Journey[] = [];
  const pool = recommendable(m).filter(isAvailable);
  for (let week = 0; week < WEEKS; week++) {
    const end = new Date(today.getTime() - week * 7 * 86_400_000);
    const count = weekSize(week);
    for (const { session, looks } of replay(demoSessions(m, count, end, week), m)) {
      const r = (what: string) => roll(`${session.id}/${what}`);
      const { occasion, budget, likeColours = [] } = session.brief;
      const j: Journey = {
        ...EMPTY, id: session.id, at: session.at, source: "demo", asked: true, occasion, budget, colours: likeColours, looks,
        who: r("again") < 0.22 ? `D${Math.floor(r("who") * 900)}` : session.id,
        styles: occasion && r("style") < 0.7 ? [TASTE[occasion][Math.floor(r("which") * 3)]] : [],
      };
      out.push(j);
      if (!looks.length) continue;
      let look = looks[Math.min(looks.length - 1, r("look") < 0.55 ? 0 : r("look") < 0.83 ? 1 : 2)];
      if (r("view") < 0.4) j.viewed = [look[Math.floor(r("viewed") * look.length)]];
      const tries = r("try") < 0.34 * mean(look.map((id) => pull(id, "try")));
      if (tries) {
        j.tryStarted = 1;
        if (r("drawn") < 0.95) j.tried = [look];
      }
      const weakest = [...look].sort((a, b) => pull(b, "swap") - pull(a, "swap"))[0];
      if (r("swap") < 0.24 * pull(weakest, "swap")) {
        const old = getProduct(weakest)!;
        const like = pool.filter((p) => p.slot === old.slot && p.id !== old.id && occasion && p.occasions.includes(occasion) && Math.abs(p.price - old.price) <= old.price * 0.5);
        const [a, b, c] = like.sort((x, y) => pull(y.id, "add") - pull(x.id, "add"));
        const to = r("swapTo") < 0.6 ? a : r("swapTo") < 0.85 ? (b ?? a) : (c ?? a);
        if (to) {
          j.swaps = [{ from: old.id, to: to.id, with: look.filter((id) => id !== old.id) }];
          look = look.map((id) => (id === old.id ? to.id : id));
        }
      } else if (r("remove") < 0.05) {
        j.removed = [weakest];
        look = look.filter((id) => id !== weakest);
      }
      const chance = 0.24 * mean(look.map((id) => pull(id, "add"))) * (tries ? 1.45 : 1);
      if (r("add") >= chance) continue;
      // Some shoppers take most of a look and leave the piece that convinces them least.
      j.added = r("part") < 0.35 && look.length > 2 ? [...look].sort((a, b) => pull(b, "add") - pull(a, "add")).slice(0, -1) : look;
      j.checkout = r("checkout") < 0.56;
      if (j.checkout && r("order") < 0.64) j.order = { ids: j.added, total: totalFor(j.added) };
    }
    // People who opened Muse and left without asking for anything.
    for (let i = 0; i < Math.round(count * 0.3); i++) {
      const id = `O${week}-${i}`;
      out.push({ ...EMPTY, id, at: new Date(end.getTime() - Math.floor(roll(`${id}/at`) * 7 * 24 * 60) * 60_000).toISOString(), who: id, source: "demo" });
    }
  }
  return out;
}

// ---- This browser ----

const strings = (v: unknown, max = 60): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max) : []);

/** Turns the storefront's events into visits. A visit counts once Muse has been opened, asked or used. */
export function liveJourneys(events: MuseEvent[]): Journey[] {
  const visits = new Map<string, Journey & { used: boolean }>();
  let lastTime = 0, unnamed = 0;
  for (const e of events) {
    if (!e.s && e.t - lastTime > 1_800_000) unnamed++; // older events have no visit, so half an hour apart is a new one
    lastTime = e.t;
    const id = e.s ?? `earlier-${unnamed}`;
    let j = visits.get(id);
    if (!j) visits.set(id, (j = { ...EMPTY, id: `L-${id}`, at: new Date(e.t).toISOString(), who: "this-browser", source: "live", styles: [], colours: [], looks: [], viewed: [], tried: [], swaps: [], removed: [], added: [], used: false }));
    const d = e.data ?? {};
    const own = typeof d.id === "string" ? [d.id] : [];
    if (["muse_opened", "brief", "looks_shown", "try_on", "add_look", "image_read"].includes(e.type)) j.used = true;
    if (e.type === "brief") {
      j.asked = true;
      if (typeof d.occasion === "string" && Object.hasOwn(OCCASIONS, d.occasion)) j.occasion = d.occasion as Occasion;
      if (typeof d.budget === "number") j.budget = d.budget;
      j.styles = [...new Set([...j.styles, ...strings(d.styles).filter(isStyle)])];
      j.colours = [...new Set([...j.colours, ...strings(d.colours)])];
    } else if (e.type === "looks_shown" && Array.isArray(d.looks)) j.looks.push(...d.looks.map((l) => strings(l, 8)));
    else if (e.type === "product_viewed") j.viewed.push(...own);
    else if (e.type === "try_on") j.tryStarted++;
    else if (e.type === "try_on_done") j.tried.push(strings(d.ids, 8));
    else if (e.type === "swap" && typeof d.from === "string" && typeof d.to === "string") j.swaps.push({ from: d.from, to: d.to, with: strings(d.with, 8) });
    else if (e.type === "piece_removed") j.removed.push(...own);
    else if (e.type === "add_look") {
      const look = strings(d.ids, 8);
      j.added.push(...look);
      if (!j.looks.length) j.looks.push(look); // from the For you page, where no request comes first
    }
    else if (e.type === "add_item" && d.from === "bag") j.added.push(...own);
    else if (e.type === "checkout_started" && j.added.length) j.checkout = true;
    else if (e.type === "purchase") {
      const styled = strings(d.styled);
      const items = (Array.isArray(d.items) ? d.items : []) as { id?: string; qty?: number; price?: number }[];
      const mine = items.filter((i) => i.id && styled.includes(i.id));
      if (mine.length) {
        j.used = true;
        j.checkout = true;
        const [was, total] = [j.order, mine.reduce((n, i) => n + (i.price ?? 0) * (i.qty ?? 1), 0)];
        j.order = { ids: [...(was?.ids ?? []), ...mine.map((i) => i.id!)], total: (was?.total ?? 0) + total };
      }
    }
  }
  return [...visits.values()].filter((j) => j.used).map(({ used: _, ...j }) => j);
}

/** Visits sent by the browser, checked before they are counted: only this store's products, only sensible sizes. */
export function parseJourneys(v: unknown, m: Merchant): Journey[] {
  const own = new Set(m.products.map((p) => p.id));
  const ids = (x: unknown) => strings(x).filter((id) => own.has(id));
  const lists = (x: unknown) => (Array.isArray(x) ? x.slice(0, 60).map(ids).filter((l) => l.length) : []);
  return (Array.isArray(v) ? v : []).slice(-300).flatMap((x, i) => {
    if (!x || typeof x !== "object") return [];
    const j = x as Record<string, unknown>;
    const at = new Date(String(j.at));
    if (Number.isNaN(at.getTime())) return [];
    const o = j.order as { ids?: unknown; total?: unknown } | null;
    const bought = ids(o?.ids);
    const swaps = (Array.isArray(j.swaps) ? j.swaps : []).slice(0, 60).flatMap((s: Record<string, unknown>) => (own.has(s?.from as string) && own.has(s?.to as string) ? [{ from: s.from as string, to: s.to as string, with: ids(s.with) }] : []));
    return [{
      id: `L${i}`, at: at.toISOString(), who: "this-browser", source: "live" as const, asked: j.asked === true,
      occasion: typeof j.occasion === "string" && Object.hasOwn(OCCASIONS, j.occasion) ? (j.occasion as Occasion) : null,
      budget: typeof j.budget === "number" && j.budget > 0 ? j.budget : null,
      styles: strings(j.styles).filter(isStyle), colours: strings(j.colours, 12).map((c) => c.slice(0, 20)),
      looks: lists(j.looks), viewed: ids(j.viewed), tryStarted: Math.min(500, Math.max(0, Math.floor(Number(j.tryStarted) || 0))), tried: lists(j.tried), swaps,
      removed: ids(j.removed), added: ids(j.added), checkout: j.checkout === true,
      order: bought.length && typeof o?.total === "number" && o.total > 0 && o.total < 10_000_000 ? { ids: bought, total: Math.round(o.total) } : null,
    }];
  });
}
