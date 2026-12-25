// Words about a look, built only from catalogue fields. An LLM can replace these in Milestone 3.
import { EVENTS } from "./events";
import { noun, tradition } from "./garments";
import { OCCASIONS, wantsRelaxed } from "./occasions";
import { toneOf } from "./colours";
import type { Brief, OutfitResult, Product } from "./types";

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (xs: string[], word = "and") => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${word} ${xs.at(-1)}`);
const piece = (p: Product) => `${p.colour} ${noun(p)}`;
const isPlural = (p: Product) => /s$/.test(noun(p));

const FORMALITY = ["", "off-duty", "relaxed", "smart but easy", "dressed up", "formal"];

export function lookTitle(items: Product[]): string {
  if (items.length === 1) return items[0].name;
  const [a, b] = items;
  return cap(a.colour === b.colour ? `all ${a.colour}` : `${a.colour} and ${b.colour}`);
}

export function explainLook(items: Product[], brief: Brief): string[] {
  const reasons: string[] = [];
  const accents = items.filter((p) => !p.neutral);
  const quiet = items.filter((p) => p.neutral);

  if (accents.length === 1 && quiet.length) {
    const a = accents[0];
    reasons.push(`The ${piece(a)} ${isPlural(a) ? "bring" : "brings"} the colour. The ${list(quiet.map(piece))} ${quiet.length > 1 || isPlural(quiet[0]) ? "keep" : "keeps"} it calm.`);
  } else if (accents.length === 0 && items.length > 1) {
    reasons.push(`An easy, neutral mix: ${list(items.map(piece))}.`);
  } else if (items.length > 1) {
    reasons.push(`A bolder mix, with ${list(accents.map((p) => p.colour))} together.`);
  }

  const indian = brief.direction && brief.direction !== "contemporary" ? items.filter((p) => tradition(p) > (p.slot === "footwear" ? 1 : 0)) : [];
  if (indian.length) reasons.push(brief.direction === "fusion" && indian.length < items.length ? `The ${list(indian.map(noun))} ${indian.length > 1 || isPlural(indian[0]) ? "bring" : "brings"} the tradition; the rest is modern.` : `The ${list(indian.map(noun))} ${indian.length > 1 || isPlural(indian[0]) ? "keep" : "keeps"} it traditional.`);
  if (brief.goal === "taller") {
    const [top, bottom] = [items.find((p) => p.slot === "top"), items.find((p) => p.slot === "bottom")];
    if (top && bottom && toneOf(top.colour) === toneOf(bottom.colour)) reasons.push("Similar tones from top to bottom make one long line, which tends to look taller.");
  }

  const liked = [...new Set(items.filter((p) => brief.palette?.includes(p.colour)).map((p) => p.colour))];
  if (liked.length) reasons.push(`${cap(list(liked))} ${liked.length > 1 ? "are colours" : "is a colour"} you told me you like.`);

  if (brief.owned) {
    reasons.push(`Chosen to go with your ${brief.owned.colour ? `${brief.owned.colour} ` : ""}${brief.owned.garment}.`);
  }

  const dressiest = Math.max(...items.map((p) => p.formality));
  const relaxed = wantsRelaxed(brief);
  if (relaxed && dressiest <= 3) reasons.push("Smart, without tipping into formal.");
  else if (relaxed) {
    const dressy = items.filter((p) => p.formality === dressiest);
    reasons.push(`This is the dressier option, because of the ${list(dressy.map(noun))}.`);
  } else {
    const average = Math.round(items.reduce((n, p) => n + p.formality, 0) / items.length);
    reasons.push(`The overall feel is ${FORMALITY[average]}.`);
  }
  return reasons;
}

const COUNT = ["No", "One", "Two", "Three"];

/** Muse's one-paragraph reply above the looks. */
export function replyFor(brief: Brief, result: OutfitResult, storeName: string, shownCount?: number): string {
  const n = shownCount ?? result.outfits.length;
  const target = brief.owned
    ? ` to go with your ${brief.owned.colour ? `${brief.owned.colour} ` : ""}${brief.owned.garment}`
    : brief.occasion
      ? ` for ${brief.event ? EVENTS[brief.event].label : OCCASIONS[brief.occasion].label}`
      : "";
  const limit = brief.budget === null ? "" : ` within ${inr(brief.budget)}`;
  const without = brief.avoidColours.length ? `, without ${list(brief.avoidColours, "or")}` : "";

  if (result.status === "ok" || n >= 3) {
    const price = brief.budget === null ? " You didn't mention a budget, so I haven't limited the price." : "";
    return `Three options${target}${limit}${without}.${price}`;
  }
  if (result.limit === "budget") {
    const floor = result.cheapestTotal === null ? "" : ` The lowest price for this is ${inr(result.cheapestTotal)}.`;
    const near = result.nearest[0];
    if (n === 0 && near) return `Nothing${target} fits ${inr(brief.budget ?? 0)}${without}. The closest I can do is ${inr(near.total)}, which is ${inr(near.total - brief.budget!)} over. ${result.nearest.length > 1 ? "The first is the lowest-priced look I can build; the second costs a little more and suits you better" : "It's the lowest-priced look I can build"}.`;
    return n === 0
      ? `Nothing${target} fits ${inr(brief.budget ?? 0)}${without}.${floor}`
      : `${COUNT[n]} ${n === 1 ? "option fits" : "options fit"}${target}${limit}${without}. I'd rather show fewer than go over your budget.`;
  }
  if (n === 0 && brief.exclude) return "You've now seen everything in stock that matches. Try changing the colour, the budget or the occasion.";
  return n === 0
    ? `${storeName} has nothing in stock${target}${without} that matches. Try changing the colour or the piece you asked for.`
    : `${COUNT[n]} ${n === 1 ? "option" : "options"}${target}${limit}${without}. That's everything in stock that matches${brief.exclude ? ", apart from what you've already seen" : ""}.`;
}
