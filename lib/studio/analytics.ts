// What shoppers asked for, set against what the store stocks today. Every figure is arithmetic on recorded requests.
import { getProduct, isAvailable } from "@/lib/catalogue";
import { recommendable } from "@/lib/merchants/settings";
import type { Merchant } from "@/lib/merchants/types";
import { inr } from "@/lib/explain";
import type { Occasion } from "@/lib/types";
import type { Replayed } from "./opportunities";

export interface Split {
  label: string;
  served: number;
  lost: number;
}

export interface Analytics {
  occasions: Split[];
  budgets: Split[];
  colours: { colour: string; asked: number; askedShare: number; shelf: number; shelfShare: number }[];
  products: { shown: { id: string; count: number }[]; never: string[]; total: number };
}

export const OCCASION: Record<Occasion, string> = { engagement: "Weddings and engagements", festive: "Festive", office: "Office", date: "Evenings out", casual: "Weekend" };
const share = (n: number, of: number) => (of ? n / of : 0);

export function analyse(replayed: Replayed[], merchant: Merchant): Analytics {
  const split = (key: (r: Replayed) => string | null, order: string[]): Split[] => {
    const m = new Map(order.map((label) => [label, { label, served: 0, lost: 0 }]));
    for (const r of replayed) {
      const s = m.get(key(r) ?? "");
      if (s) s[r.served ? "served" : "lost"]++;
    }
    return [...m.values()].filter((s) => s.served + s.lost > 0);
  };

  const step = 1000 * merchant.demo.budgetScale;
  const edges = [3, 4, 5, 6, 7].map((n) => n * step);
  const bandLabels = [`Up to ${inr(edges[0])}`, ...edges.slice(1).map((e, i) => `${inr(edges[i])} to ${e.toLocaleString("en-IN")}`), `Above ${inr(edges.at(-1)!)}`];
  const bandOf = (b: number) => { const i = edges.findIndex((e) => b <= e); return bandLabels[i < 0 ? edges.length : i]; };

  const pool = recommendable(merchant).filter(isAvailable);
  const asks = new Map<string, number>();
  for (const r of replayed) for (const c of r.session.brief.likeColours ?? []) asks.set(c, (asks.get(c) ?? 0) + 1);
  const askTotal = [...asks.values()].reduce((a, b) => a + b, 0);
  // Shoes and trousers are mostly neutral, so compare with the pieces that carry a look's colour.
  const lead = pool.filter((p) => p.slot === "top" || p.slot === "layer");

  const seen = new Map<string, number>();
  for (const r of replayed) for (const id of new Set(r.looks.flat())) seen.set(id, (seen.get(id) ?? 0) + 1);

  return {
    occasions: split((r) => (r.session.brief.occasion ? OCCASION[r.session.brief.occasion] : null), Object.values(OCCASION)).sort((a, b) => b.served + b.lost - a.served - a.lost),
    budgets: split((r) => (r.session.brief.budget === null ? null : bandOf(r.session.brief.budget)), bandLabels),
    colours: [...asks]
      .map(([colour, asked]) => {
        const shelf = lead.filter((p) => p.colour === colour).length;
        return { colour, asked, askedShare: share(asked, askTotal), shelf, shelfShare: share(shelf, lead.length) };
      })
      .sort((a, b) => b.asked - a.asked)
      .slice(0, 8),
    products: {
      shown: [...seen].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, count]) => ({ id, count })),
      never: pool.filter((p) => !seen.has(p.id)).map((p) => p.id),
      total: pool.length,
    },
  };
}

/** Colours shoppers ask for much more than the store stocks. */
export const colourGaps = (a: Analytics) => a.colours.filter((c) => c.asked >= 8 && c.askedShare > c.shelfShare * 1.6).sort((x, y) => y.askedShare - y.shelfShare - (x.askedShare - x.shelfShare));

export const nameOf = (id: string) => getProduct(id)?.name ?? id;
