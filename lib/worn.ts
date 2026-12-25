// What the figure wears for a pile of pieces, such as a bag: one per slot, with anything missing borrowed and named as borrowed.
import { getProduct, sells } from "./catalogue";
import { CORE_SLOTS, SLOT_ORDER } from "./garments";
import type { Merchant } from "./merchants";
import type { Product, Slot } from "./types";

export interface Worn {
  /** Everything on the figure, in dressing order. */
  ids: string[];
  /** Pieces on the figure that aren't in the pile. Never add these to a bag or a total. */
  borrowed: string[];
  /** Slots where the pile holds more than one piece, so the shopper can switch. */
  choices: { slot: Slot; ids: string[] }[];
}

/** `pile` runs oldest to newest and the newest piece wins, unless `picks` names another one for that slot. */
export function wornFrom(merchant: Merchant, pile: string[], picks: string[] = []): Worn {
  const pieces = [...new Set(pile)].filter((id) => sells(merchant, id)).map((id) => getProduct(id)!);
  const inSlot = (slot: Slot) => pieces.filter((p) => p.slot === slot);
  const worn: Product[] = [], borrowed: string[] = [];
  for (const slot of SLOT_ORDER) {
    const mine = inSlot(slot);
    const own = mine.findLast((p) => picks.includes(p.id)) ?? mine.at(-1);
    if (own) worn.push(own);
    else if (pieces.length && CORE_SLOTS.includes(slot)) {
      const spare = merchant.muse.starter.map((id) => getProduct(id)).find((p) => p?.slot === slot);
      if (spare) { worn.push(spare); borrowed.push(spare.id); }
    }
  }
  return {
    ids: worn.map((p) => p.id),
    borrowed,
    choices: SLOT_ORDER.map((slot) => ({ slot, ids: inSlot(slot).map((p) => p.id) })).filter((c) => c.ids.length > 1),
  };
}
