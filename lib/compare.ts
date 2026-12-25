// Puts looks side by side and says which one Muse would pick. Every score comes from catalogue facts and what the shopper said.
import { getProduct, isAvailable, merchantOf, totalFor } from "./catalogue";
import { inr } from "./explain";
import { noun } from "./garments";
import { OCCASIONS } from "./occasions";
import { fitMatches } from "./profile";
import { EVENTS } from "./events";
import { styleLabel } from "./styles";
import type { Brief, LookView, Product } from "./types";

export interface Compared {
  index: number;
  title: string;
  items: Product[];
  total: number;
  /** Null when no budget was given. Negative means over. */
  left: number | null;
  /** 0 to 5, with the fact behind each. */
  occasion: { score: number; why: string };
  style: { score: number; why: string } | null;
  versatility: { score: number; why: string };
  overall: number;
}
export interface Comparison {
  looks: Compared[];
  best: number;
  why: string;
}

const clamp = (n: number) => Math.max(0, Math.min(5, Math.round(n)));
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

function occasionScore(items: Product[], b: Brief): Compared["occasion"] {
  const target = b.occasion;
  const off = items.reduce((n, p) => n + Math.abs(p.formality - b.formality), 0) / items.length;
  if (!target) return { score: clamp(5 - off * 1.5), why: off < 0.8 ? "Matches how dressed up you wanted to be" : "A little off how dressed up you wanted to be" };
  const made = items.filter((p) => p.occasions.includes(target));
  const label = b.event ? EVENTS[b.event].label : OCCASIONS[target].label;
  const odd = items.find((p) => !p.occasions.includes(target));
  const average = items.reduce((n, p) => n + p.formality, 0) / items.length;
  const level = off < 0.7 ? "right dress level" : average > b.formality ? "a little dressy for it" : "a little relaxed for it";
  return { score: clamp((made.length / items.length) * 5 - off), why: `${odd ? `The ${noun(odd)} ${/s$/.test(noun(odd)) ? "aren't" : "isn't"} an obvious pick for ${label}` : `Every piece suits ${label}`}, ${level}` };
}

function styleScore(items: Product[], b: Brief): Compared["style"] {
  const checks: { ok: number; say: string }[] = [];
  const share = (f: (p: Product) => boolean) => items.filter(f).length / items.length;
  if (b.styles.length) checks.push({ ok: share((p) => p.styles.some((s) => b.styles.includes(s))), say: `${styleLabel(b.styles[0]).toLowerCase()} pieces` });
  const liked = [...(b.likeColours ?? []), ...(b.palette ?? [])];
  const has = [...new Set(items.filter((p) => liked.includes(p.colour)).map((p) => p.colour))];
  if (liked.length) checks.push({ ok: Math.min(1, has.length / Math.min(2, liked.length)), say: has.length ? `${list(has)}, which you like` : "none of your colours" });
  if (b.fit) checks.push({ ok: Math.min(1, share((p) => fitMatches(p, b.fit)) * 2), say: `${b.fit} cuts` });
  if (b.dislikes?.length) checks.push({ ok: 1 - share((p) => p.styles.some((s) => b.dislikes!.includes(s))), say: "little you dislike" });
  if (!checks.length) return null;
  const good = checks.filter((c) => c.ok >= 0.4);
  return { score: clamp((checks.reduce((n, c) => n + c.ok, 0) / checks.length) * 5), why: good.length ? `Has ${list(good.map((c) => c.say))}` : "Not much from your profile in this one" };
}

/** How far the pieces go outside this outfit: neutral colours, several occasions, and other things here to wear them with. */
function versatilityScore(items: Product[]): Compared["versatility"] {
  const shelf = merchantOf(items[0].id)?.products.filter(isAvailable) ?? [];
  const neutral = items.filter((p) => p.neutral).length;
  const occasions = items.reduce((n, p) => n + p.occasions.length, 0) / items.length;
  const reach = items.reduce((n, p) => n + shelf.filter((q) => q.slot !== p.slot && Math.abs(q.formality - p.formality) <= 1 && (q.neutral || p.neutral) && q.occasions.some((o) => p.occasions.includes(o))).length, 0);
  return { score: clamp((neutral / items.length) * 2.2 + Math.min(occasions, 3) * 0.6 + Math.min(reach / items.length / 12, 1)), why: `${neutral} of ${items.length} pieces are neutral. They pair with ${Math.round(reach / items.length)} other pieces here on average` };
}

export function compareLooks(looks: Pick<LookView, "ids" | "title" | "edit">[], brief: Brief): Comparison | null {
  const rows = looks.flatMap((l, index) => {
    const items = l.ids.map((id) => getProduct(id)).filter((p): p is Product => !!p);
    if (!items.length) return [];
    const total = l.edit?.price ?? totalFor(l.ids);
    const [occasion, style, versatility] = [occasionScore(items, brief), styleScore(items, brief), versatilityScore(items)];
    const left = brief.budget === null ? null : brief.budget - total;
    // The occasion matters most. A look over budget can't win against one inside it.
    const overall = occasion.score * 0.45 + (style?.score ?? 3) * 0.3 + versatility.score * 0.25 - (left !== null && left < 0 ? 5 : 0);
    return [{ index, title: l.title, items, total, left, occasion, style, versatility, overall }];
  });
  if (rows.length < 2) return null;
  const best = [...rows].sort((a, b) => b.overall - a.overall || a.total - b.total)[0];
  const others = rows.filter((r) => r !== best);
  const wins: string[] = [];
  if (others.every((o) => best.occasion.score > o.occasion.score)) wins.push(`it suits ${brief.event ? EVENTS[brief.event].label : brief.occasion ? OCCASIONS[brief.occasion].label : "what you asked for"} best`);
  if (best.style && others.every((o) => best.style!.score > (o.style?.score ?? 0))) wins.push("it is closest to your taste");
  if (others.every((o) => best.versatility.score > o.versatility.score)) wins.push("you'd get the most wear out of the pieces");
  if (others.every((o) => best.total < o.total)) wins.push(`it costs the least, at ${inr(best.total)}`);
  const close = !wins.length;
  const cheaper = [...others].sort((a, b) => a.total - b.total)[0];
  const trade = cheaper.total < best.total && !(best.left !== null && best.left < 0) ? ` Look ${cheaper.index + 1} saves you ${inr(best.total - cheaper.total)} if price matters more.` : "";
  return { looks: rows, best: best.index, why: `${close ? `They are close, but I'd go with look ${best.index + 1}. It has the best balance of occasion, taste and wear.` : `I'd go with look ${best.index + 1}: ${list(wins)}.`}${trade}` };
}
