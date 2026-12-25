// What Muse says around the looks. Built from what the code actually did, so it can't claim a change that didn't happen.
import { getProduct, isAvailable, merchantOf, totalFor } from "./catalogue";
import { compareLooks } from "./compare";
import { EVENTS, type EventId } from "./events";
import { explainLook, inr, replyFor } from "./explain";
import { noun, tradition } from "./garments";
import type { Merchant } from "./merchants/types";
import { inSize } from "./outfits";
import { gapLine, recommendSizes, SIZE_NOTE, type StyleProfile } from "./profile";
import type { LookNote, Topic } from "./turn";
import type { Brief, OutfitResult, Product, Slot } from "./types";

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const COUNT = ["no", "one", "two", "three"];
const SLOT_WORD: Record<Slot, string> = { top: "top", bottom: "trousers", footwear: "shoes", layer: "jacket", accessory: "accessory" };
const load = (ids: string[]) => ids.map((id) => getProduct(id)).filter((p): p is Product => !!p);

/** One question, with answers this merchant can actually serve. */
export function askReply(about: "occasion" | "direction" | "event", m: Merchant, event?: EventId): { reply: string; options: string[] } {
  const plan = about === "event" && event ? EVENTS[event].ask : undefined;
  if (plan) return { reply: plan.question, options: plan.answers.map((a) => a.option).reverse() };
  if (about === "occasion") return { reply: "Happy to help. Where are you going to wear it?", options: m.muse.occasions.map((o) => o.phrase) };
  const tops = m.products.filter((p) => p.slot === "top").map(tradition);
  const [indian, western] = [tops.some((t) => t === 2), tops.some((t) => t < 2)];
  const budget = `under ${inr(m.muse.budgets[1])}`;
  if (indian && western)
    return {
      reply: "Lovely. Do you see yourself in something traditional, contemporary, or a mix of both? If there's a budget to stay within, tell me that too.",
      options: [`Traditional, ${budget}`, "Traditional", "Contemporary", "A mix of both", "Surprise me"],
    };
  return indian
    ? { reply: "Lovely. Shall we keep it fully traditional, or finish it with something modern? If there's a budget to stay within, tell me that too.", options: [`Traditional, ${budget}`, "Traditional", "A mix of both", "Surprise me"] }
    : { reply: "Lovely. How dressed up should it feel, and is there a budget to stay within?", options: [`Dressed up, ${budget}`, "Relaxed", "Surprise me"] };
}

/** One plain phrase for what this turn changed, for the AI's opener. */
export function whatChanged(note: LookNote): string {
  const kept = load(note.kept).map(noun);
  if (note.changed.length && kept.length) return `new ${list(note.changed.map((s) => SLOT_WORD[s]))}; the ${list(kept)} stayed the same`;
  if (note.price) return note.price === "premium" ? "richer, more premium pieces" : "a lower total price";
  return "";
}

export function lookReply(brief: Brief, result: OutfitResult, shown: number, note: LookNote, storeName: string): string {
  const kept = load(note.kept);
  if (note.changed.length && kept.length) {
    const what = list(note.changed.map((s) => brief.kinds?.[s] ?? SLOT_WORD[s]));
    const colour = note.droppedColour ? ` and no ${note.droppedColour}` : "";
    const same = `the same ${list(kept.map(noun))}`;
    if (!shown) {
      const over = result.status === "limited" && result.limit === "budget" && result.cheapestTotal !== null ? ` within ${inr(brief.budget!)}. The nearest total is ${inr(result.cheapestTotal)}` : "";
      return `I couldn't find different ${what}${colour} in stock to go with ${same}${over}. Try letting go of one more piece.`;
    }
    const n = shown === 1 ? `one new choice of ${what}` : `${COUNT[shown]} new choices of ${what}`;
    return `${same[0].toUpperCase()}${same.slice(1)}, with ${n}${colour}.`;
  }
  const pins = load(brief.pinned ?? []);
  const base = replyFor(brief, result, storeName, shown);
  if (note.price === "premium" && shown) return `Richer pieces this time. ${base}`;
  return pins.length && shown ? `Built around the ${list(pins.map((p) => p.name))}. ${base}` : base;
}

export function stretchReply(brief: Brief, top: number): { reply: string; options: string[] } {
  const next = Math.ceil((brief.budget! * 1.5) / 500) * 500;
  return {
    reply: `You're already close to the top of ${inr(brief.budget!)}: the dearest look here is ${inr(top)}. Richer pieces need a little more room. How far would you go?`,
    options: [`Stretch to ${inr(next)}`, `Stretch to ${inr(brief.budget! * 2)}`, `Different looks`],
  };
}

/** Questions about size, price and stock are answered by code. The catalogue knows; a model would guess. */
export function factAnswer(topic: Topic, ids: string[], brief: Brief, profile: StyleProfile | null, all: string[][] = []): string | null {
  if (topic === "compare") {
    if (all.length < 2) return "There's only one look here to judge. Ask for different looks and I'll compare them.";
    return compareLooks(all.map((l) => ({ ids: l, title: "" })), brief)?.why ?? null;
  }
  const items = load(ids);
  if (topic === "price") return `${items.map((p) => `${p.name} ${inr(p.price)}`).join(", ")}. Together that's ${inr(totalFor(ids))}${brief.budget ? `, against your ${inr(brief.budget)}` : ""}.`;
  if (topic === "size" || topic === "stock") {
    const chart = merchantOf(ids[0])!.sizing;
    const mine = profile ? recommendSizes(profile, chart) : {};
    const known = items.filter((p) => p.slot !== "accessory" && mine[p.slot]);
    if (!known.length) {
      const gone = items.filter((p) => !isAvailable(p));
      if (topic === "stock") return `${gone.length ? `The ${list(gone.map((p) => p.name))} ${gone.length > 1 ? "are" : "is"} sold out.` : "Every piece is in stock in at least one size."} Tell me your usual sizes and I can check yours.`;
      return "Tell me your usual shirt, trouser and shoe size in your style profile and I'll check them against this store's size chart. Every size is also on each product page.";
    }
    const gone = known.filter((p) => !inSize(p, mine[p.slot as keyof typeof mine]));
    const sizes = `From your profile I'd take ${list(known.map((p) => `${mine[p.slot as keyof typeof mine]} in the ${noun(p)}`))}.`;
    const missing = items.filter((p) => p.slot !== "accessory" && !known.includes(p));
    return [sizes, gone.length ? `The ${list(gone.map((p) => p.name))} ${gone.length > 1 ? "are" : "is"} sold out in your size.` : "Those are in stock.", missing.length ? `I don't know your size for the ${list(missing.map(noun))} yet.` : "", gapLine(profile!, chart) ?? "", SIZE_NOTE].filter(Boolean).join(" ");
  }
  if (topic === "why") return explainLook(items, brief).join(" ");
  return null;
}

