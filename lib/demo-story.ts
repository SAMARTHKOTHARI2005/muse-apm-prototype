// Links from the shopper side of the demo to the matching place in Studio.
import type { Occasion } from "./types";

/** Studio's Insights page, opened at the lost looks closest to this request. */
export const lostLooksHref = (merchantId: string, occasion: Occasion, budget: number | null) => `/studio/${merchantId}/insights#lost-${occasion}-${budget ?? 0}`;

interface Lost {
  id: string;
  occasion: string;
  lostBudgets: number[];
}

/** Which suggestion an Insights address points at: one by name, or the nearest in budget for an occasion. */
export function lostLookFor<T extends Lost>(hash: string, open: T[]): T | undefined {
  const named = open.find((o) => `#${o.id}` === hash);
  if (named) return named;
  const m = /^#lost-([a-z]+)-(\d+)$/.exec(hash);
  if (!m) return undefined;
  const gap = (o: Lost) => Math.min(...o.lostBudgets.map((b) => Math.abs(b - Number(m[2]))));
  const same = open.filter((o) => o.occasion === m[1]).sort((a, b) => gap(a) - gap(b));
  return same[0] ?? open[0];
}
