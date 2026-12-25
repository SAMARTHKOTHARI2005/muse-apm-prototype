// Edits: merchant-approved sets of pieces sold together. Prices and eligibility are plain code.
import { getProduct, isAvailable, merchantOf } from "./catalogue";
import { isKind } from "./garments";
import { ruledOut } from "./merchants/settings";
import type { Merchant } from "./merchants/types";
import { OCCASIONS } from "./occasions";
import { inSize, suitsDirection } from "./outfits";
import type { Brief, Edit, Product, Slot } from "./types";

/** The merchant's own cap from their settings file, when no Studio setting is passed in. */
const defaultCap = (edit: Edit): number => merchantOf(edit.productIds[0])?.discountCap ?? 0;

export function editItems(edit: Edit): Product[] {
  return edit.productIds.map((id) => getProduct(id)).filter((p): p is Product => !!p);
}

export function setTotal(edit: Edit): number {
  return editItems(edit).reduce((n, p) => n + p.price, 0);
}

export function editPrice(edit: Edit): number {
  return Math.round(setTotal(edit) * (1 - edit.discountPct / 100));
}

/** Why an Edit can't be used. Empty means it is valid. */
export function editProblems(edit: Edit, cap = defaultCap(edit)): string[] {
  const problems: string[] = [];
  if (!edit.name.trim()) problems.push("needs a name");
  if (!Object.hasOwn(OCCASIONS, edit.occasion)) problems.push("unknown occasion");
  if (!Number.isInteger(edit.discountPct) || edit.discountPct < 0 || edit.discountPct > cap)
    problems.push(`discount must be a whole number from 0 to ${cap}%`);
  if (edit.productIds.length < 2) problems.push("needs at least two pieces");
  for (const id of edit.productIds) {
    const p = getProduct(id);
    if (!p) problems.push(`${id} is not in the catalogue`);
    else if (!isAvailable(p)) problems.push(`${p.name} is out of stock`);
  }
  if (new Set(edit.productIds.map(merchantOf)).size > 1) problems.push("pieces from different merchants");
  const slots = editItems(edit).map((p) => p.slot);
  if (new Set(slots).size !== slots.length) problems.push("two pieces for the same slot");
  return problems;
}

/** Why an approved set isn't being offered right now, given the merchant's current settings. Empty means it can run. */
export function editBlocks(edit: Edit, merchant: Merchant): string[] {
  const out = editItems(edit).flatMap((p) => { const why = ruledOut(merchant, p); return why ? [`${p.name}: ${why.toLowerCase()}`] : []; });
  if (edit.discountPct > merchant.discountCap) out.unshift(`Its ${edit.discountPct}% discount is over your ${merchant.discountCap}% limit`);
  return [...editProblems(edit, Math.max(merchant.discountCap, edit.discountPct)), ...out];
}

/** The server reads this many sets per request, so a store can't have more. */
export const MAX_SETS = 20;
/** Muse calls every look complete, so a set has to be one. */
export const SET_NEEDS: Slot[] = ["top", "bottom", "footwear"];
const NEED: Partial<Record<Slot, string>> = { top: "a top", bottom: "bottoms", footwear: "shoes" };

/** What stops a merchant's own set from going live, part by part. The last word is editBlocks, the check every set gets. */
export function setFormProblems(edit: Edit, merchant: Merchant, others: Edit[]) {
  const same = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join();
  const items = editItems(edit);
  const needs = SET_NEEDS.filter((s) => !items.some((p) => p.slot === s)).map((s) => NEED[s]!);
  const taken = others.find((e) => e.occasion === edit.occasion && same(e.productIds, edit.productIds));
  const name = !edit.name.trim() ? "Give the set a name." : others.some((e) => e.name.trim().toLowerCase() === edit.name.trim().toLowerCase()) ? "You already have a set with this name." : null;
  const occasion = Object.hasOwn(OCCASIONS, edit.occasion) ? null : "Pick the occasion it's for.";
  const discount = Number.isInteger(edit.discountPct) && edit.discountPct >= 0 && edit.discountPct <= merchant.discountCap ? null : `Use a whole number from 0 to ${merchant.discountCap}%.`;
  const rest = name || occasion || discount ? editBlocks({ ...edit, name: "-", occasion: "casual", discountPct: 0 }, merchant) : editBlocks(edit, merchant);
  const pieces = needs.length ? `Muse only shows complete looks. Add ${new Intl.ListFormat("en").format(needs)}.` : taken ? `These are the same pieces as ${taken.name}.` : rest.length ? `${rest.join(". ")}.` : null;
  return { name, occasion, discount, pieces };
}

/** The sets shoppers can see and get a discount from. */
export const runningEdits = (edits: Edit[], merchant: Merchant): Edit[] => edits.filter((e) => e.active && editBlocks(e, merchant).length === 0);

/** Edits arrive from the browser, so check their shape before trusting any field. */
export function parseEdits(value: unknown, cap?: number): Edit[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_SETS).flatMap((e) => {
    if (!e || typeof e !== "object") return [];
    const x = e as Record<string, unknown>;
    const edit: Edit = {
      id: String(x.id ?? "").slice(0, 40),
      name: String(x.name ?? "").slice(0, 60),
      occasion: x.occasion as Edit["occasion"],
      productIds: Array.isArray(x.productIds) ? x.productIds.filter((i): i is string => typeof i === "string").slice(0, 6) : [],
      discountPct: Number(x.discountPct),
      active: x.active === true,
    };
    return edit.id && edit.active && editProblems(edit, cap).length === 0 ? [edit] : [];
  });
}

/** The best live Edit for this brief, if one fits every hard rule the shopper gave. */
export function editForBrief(brief: Brief, edits: Edit[]): Edit | null {
  if (!brief.occasion || brief.owned || brief.slots || brief.pinned) return null;
  return (
    edits
      .filter((e) => e.active && e.occasion === brief.occasion)
      .filter((e) => brief.budget === null || editPrice(e) <= brief.budget)
      .filter((e) =>
        editItems(e).every(
          (p) =>
            !brief.avoidColours.includes(p.colour) &&
            !brief.exclude?.includes(p.id) &&
            // Muse says every piece is in their size, so a merchant's set has to be too.
            inSize(p, brief.sizes?.[p.slot]) &&
            suitsDirection(p, brief) &&
            (!brief.kindColours?.[p.slot] || brief.kindColours[p.slot]!.includes(p.colour)),
        ),
      )
      // If they named a garment (say, a kurta), the set must contain one.
      .filter((e) => Object.entries(brief.kinds ?? {}).every(([slot, kind]) => editItems(e).some((p) => p.slot === slot && isKind(p, kind))))
      .sort((a, b) => b.discountPct - a.discountPct)[0] ?? null
  );
}

/** Set discounts earned by a basket: each live Edit whose pieces are all in the bag, once. */
export function basketEditSavings(productIdsInBag: string[], edits: Edit[]): { edit: Edit; saving: number }[] {
  const free = new Set(productIdsInBag); // a piece counts towards one set only
  const out: { edit: Edit; saving: number }[] = [];
  for (const edit of edits.filter((e) => e.active).sort((a, b) => b.discountPct - a.discountPct)) {
    if (!edit.productIds.every((id) => free.has(id))) continue;
    const saving = setTotal(edit) - editPrice(edit);
    if (saving <= 0) continue;
    edit.productIds.forEach((id) => free.delete(id));
    out.push({ edit, saving });
  }
  return out;
}
