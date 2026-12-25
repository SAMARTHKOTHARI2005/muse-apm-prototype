// What Muse has noticed from how someone shops. Suggestions only: they become part of the profile when the shopper says so.
import { getProduct } from "./catalogue";
import type { MuseEvent } from "./client/local-store";
import type { Learned, StyleProfile } from "./profile";
import { STYLE_CHOICES } from "./styles";
import type { Product, Style } from "./types";

export interface Noticed {
  key: string;
  kind: "colour" | "category" | "style" | "avoid";
  value: string;
  text: string;
  because: string;
}

export interface TasteSettings {
  /** The shopper lets these nudge suggestions before confirming them. Off until they turn it on. */
  use: boolean;
  dismissed: string[];
}
export const NO_TASTE: TasteSettings = { use: false, dismissed: [] };

/** One rejection says nothing about a colour or a style, so it takes several different pieces. */
const ENOUGH_LIKED = 3;
const ENOUGH_PASSED = 4;

const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" ? [v] : []);

/** Pieces they chose and pieces they passed on, each counted once however often it came up. */
export function readChoices(events: MuseEvent[]): { chosen: Product[]; passed: Product[] } {
  const chosen = new Set<string>(), passed = new Set<string>();
  for (const { type, data = {} } of events) {
    if (type === "add_item") ids(data.id).forEach((x) => chosen.add(x));
    if (type === "add_look" || type === "look_saved") ids(data.ids).forEach((x) => chosen.add(x));
    if (type === "purchase") (Array.isArray(data.items) ? data.items : []).forEach((x) => ids((x as { id?: unknown })?.id).forEach((i) => chosen.add(i)));
    if (type === "swap") { ids(data.to).forEach((x) => chosen.add(x)); ids(data.from).forEach((x) => passed.add(x)); }
    if (type === "look_skipped" || type === "piece_removed") ids(data.ids ?? data.id).slice(0, 1).forEach((x) => passed.add(x));
  }
  const load = (s: Set<string>) => [...s].map((id) => getProduct(id)).filter((p): p is Product => !!p);
  return { chosen: load(chosen), passed: load(passed).filter((p) => !chosen.has(p.id)) };
}

const tally = (list: Product[], of: (p: Product) => string[]) => {
  const n = new Map<string, number>();
  for (const p of list) for (const v of of(p)) n.set(v, (n.get(v) ?? 0) + 1);
  return n;
};

export function noticed(events: MuseEvent[], p: StyleProfile, dismissed: string[] = []): Noticed[] {
  const { chosen, passed } = readChoices(events);
  const out: Noticed[] = [];
  const add = (kind: Noticed["kind"], value: string, text: string, because: string) => {
    const key = `${kind}:${value}`;
    if (!dismissed.includes(key)) out.push({ key, kind, value, text, because });
  };
  const scan = (of: (x: Product) => string[], known: string[], liked: (v: string, n: number) => void, notLiked?: (v: string, n: number) => void) => {
    const [yes, no] = [tally(chosen, of), tally(passed, of)];
    for (const [v, n] of yes) if (n >= ENOUGH_LIKED && n >= 2 * (no.get(v) ?? 0) && !known.includes(v)) liked(v, n);
    if (notLiked) for (const [v, n] of no) if (n >= ENOUGH_PASSED && !yes.get(v) && !known.includes(v)) notLiked(v, n);
  };
  const colours = [...p.likeColours, ...p.avoidColours];
  scan((x) => [x.colour], colours, (v, n) => add("colour", v, `You often choose ${v}`, `${n} different ${v} pieces you added, saved or swapped in`), (v, n) => add("avoid", v, `You often pass on ${v}`, `${n} different ${v} pieces you skipped or swapped out`));
  scan((x) => [x.category], p.categories, (v, n) => add("category", v, `You keep coming back to ${v.toLowerCase()}`, `${n} you added, saved or swapped in`));
  scan((x) => x.styles, [...p.styles, ...p.dislikes], (v, n) => n >= ENOUGH_LIKED + 2 && add("style", v, `${STYLE_CHOICES.find((s) => s.id === v)?.label ?? v} pieces suit you`, `${n} of the pieces you chose`));
  return out.slice(0, 6);
}

/** The part that may quietly nudge suggestions. "You often pass on" never does: that needs the shopper's word. */
export const learnedFrom = (found: Noticed[]): Learned => ({
  likeColours: found.filter((f) => f.kind === "colour").map((f) => f.value),
  categories: found.filter((f) => f.kind === "category").map((f) => f.value),
});

export function acceptNoticed(p: StyleProfile, f: Noticed): StyleProfile {
  if (f.kind === "colour") return { ...p, likeColours: [...p.likeColours, f.value] };
  if (f.kind === "avoid") return { ...p, avoidColours: [...p.avoidColours, f.value] };
  if (f.kind === "category") return { ...p, categories: [...p.categories, f.value] };
  return { ...p, styles: [...p.styles, f.value as Style] };
}
