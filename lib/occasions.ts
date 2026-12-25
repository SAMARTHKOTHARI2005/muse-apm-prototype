import type { Brief, Occasion } from "./types";

export const OCCASIONS: Record<Occasion, { label: string; formality: number }> = {
  engagement: { label: "a wedding or engagement", formality: 4 },
  festive: { label: "a festive day", formality: 3 },
  office: { label: "the office", formality: 4 },
  date: { label: "an evening out", formality: 3 },
  casual: { label: "off-duty days", formality: 1 },
};

/** True when they asked for less formal than the occasion usually calls for. */
export function wantsRelaxed(brief: Brief): boolean {
  return !!brief.notFormal || (!!brief.occasion && brief.formality < OCCASIONS[brief.occasion].formality);
}
