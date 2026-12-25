"use client";
// A set the merchant puts together themselves. It passes the same checks as one Muse suggests before it can go live.
import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { isAvailable } from "@/lib/catalogue";
import { editItems, editPrice, setFormProblems, setTotal, SET_NEEDS } from "@/lib/edits";
import { inr } from "@/lib/explain";
import { OCCASION_IDS } from "@/lib/merchants/overlay";
import { ruledOut } from "@/lib/merchants/settings";
import { OCCASION } from "@/lib/studio/analytics";
import type { Edit, Occasion, Product, Slot } from "@/lib/types";
import { useStudio } from "./context";
import { Drawer, Problem } from "./drawer";
import { TYPES } from "./product-editor";
import { FIELD, PRIMARY, SECONDARY } from "./ui";

const SLOTS: Slot[] = ["top", "bottom", "footwear", "layer", "accessory"];

const newId = () => `own-${Date.now().toString(36)}`;

export function SetEditor({ edit, onClose, onSaved }: { edit: Edit | null; onClose: () => void; onSaved: (e: Edit) => void }) {
  const { merchant, edits, upsert } = useStudio();
  const [name, setName] = useState(edit?.name ?? "");
  const [occasion, setOccasion] = useState<Occasion | null>(edit?.occasion ?? null);
  const [ids, setIds] = useState<string[]>(edit?.productIds ?? []);
  const [discountPct, setDiscount] = useState(Math.min(merchant.discountCap, edit?.discountPct ?? 0));
  const [open, setOpen] = useState<Slot | null>(edit ? null : "top");
  const [tried, setTried] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const draft: Edit = { id: edit?.id ?? "", name: name.trim(), occasion: occasion ?? ("" as Occasion), productIds: ids, discountPct, active: edit?.active ?? true };
  const problems = setFormProblems(draft, merchant, edits.filter((e) => e.id !== edit?.id));
  const bad = Object.values(problems).some(Boolean);
  const items = editItems(draft);
  const dirty = edit ? JSON.stringify([edit.name, edit.occasion, edit.productIds, edit.discountPct]) !== JSON.stringify([draft.name, draft.occasion, ids, discountPct]) : !!(name || occasion || ids.length || discountPct);

  const close = () => (dirty && !leaving ? setLeaving(true) : onClose());
  const pick = (slot: Slot, p: Product | null) => {
    const by = new Map(items.map((x) => [x.slot, x.id]));
    if (p) by.set(slot, p.id);
    else by.delete(slot);
    setIds(SLOTS.flatMap((s) => by.get(s) ?? []));
    // On to the next piece the set still needs.
    if (p) setOpen(SET_NEEDS.find((s) => !by.has(s)) ?? null);
  };
  const save = () => {
    setTried(true);
    if (bad) return;
    const done: Edit = { ...draft, id: edit?.id ?? newId() };
    upsert(done);
    onSaved(done);
  };

  return (
    <Drawer titleId="set-title" onClose={close}>
      <header className="flex items-start justify-between gap-4 border-b border-[#e3e6ec] px-5 py-4 sm:px-6">
        <div>
          <h2 id="set-title" className="text-[18px] font-semibold leading-snug">
            {edit ? "Edit set" : "Create a set"}
          </h2>
          <p className="mt-0.5 text-[13px] text-[#5b6475]">Muse shows it first when a shopper&apos;s occasion, budget and size match.</p>
        </div>
        <button type="button" onClick={close} className={SECONDARY}>
          Close
        </button>
      </header>

      <div className="flex-1 space-y-7 overflow-y-auto px-5 py-6 sm:px-6">
        <label className="block text-[13px] text-[#374151]">
          Name
          <input value={name} maxLength={32} placeholder="The Sangeet Edit" onChange={(e) => setName(e.target.value)} className={`${FIELD} mt-1.5`} />
          {tried && problems.name ? <Problem>{problems.name}</Problem> : <span className="mt-1 block text-[12px] text-[#5b6475]">Shoppers see this as the look&apos;s title.</span>}
        </label>

        <fieldset>
          <legend className="text-[13px] text-[#374151]">Occasion</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {OCCASION_IDS.map((id) => (
              <button key={id} type="button" aria-pressed={occasion === id} onClick={() => setOccasion(id)} className={`min-h-10 rounded-lg border px-3.5 text-[14px] ${occasion === id ? "border-[#2563eb] bg-[#eaf1fe] text-[#1d4ed8]" : "border-[#cfd4dd] hover:bg-[#f6f7f9]"}`}>
                {occasion === id && <span aria-hidden="true">✓ </span>}
                {OCCASION[id]}
              </button>
            ))}
          </div>
          {tried && problems.occasion && <Problem>{problems.occasion}</Problem>}
        </fieldset>

        <fieldset>
          <legend className="text-[13px] text-[#374151]">Pieces</legend>
          <ul className="mt-2 divide-y divide-[#eef0f4] rounded-lg border border-[#e3e6ec]">
            {SLOTS.filter((s) => merchant.products.some((p) => p.slot === s)).map((slot) => {
              const p = items.find((x) => x.slot === slot);
              const needed = SET_NEEDS.includes(slot);
              return (
                <li key={slot} className="p-3">
                  <div className="flex items-center gap-3">
                    <span className="relative h-14 w-12 shrink-0 overflow-hidden rounded-md bg-[#f0f2f5]">{p && <ProductImage product={p} sizes="48px" />}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] text-[#5b6475]">
                        {TYPES[slot]}
                        {!needed && " (optional)"}
                      </p>
                      <p className="truncate text-[14px]">{p ? p.name : "None picked"}</p>
                      {p && (
                        <p className="text-[12px] text-[#5b6475]">
                          {inr(p.price)} · {inStock(p)}
                        </p>
                      )}
                    </div>
                    {p && !needed && (
                      <button type="button" onClick={() => pick(slot, null)} aria-label={`Remove ${p.name}`} className="min-h-10 px-1 text-[13px] text-[#a11c1c] hover:underline">
                        Remove
                      </button>
                    )}
                    <button type="button" aria-expanded={open === slot} onClick={() => setOpen(open === slot ? null : slot)} className={SECONDARY}>
                      {open === slot ? "Done" : p ? "Change" : "Pick"}
                      <span className="sr-only"> {TYPES[slot].toLowerCase()}</span>
                    </button>
                  </div>
                  {open === slot && <Picker slot={slot} occasion={occasion} chosen={p?.id} onPick={(x) => pick(slot, x)} />}
                </li>
              );
            })}
          </ul>
          {problems.pieces && (tried || items.length >= SET_NEEDS.length) && <Problem>{problems.pieces}</Problem>}
          {occasion && items.some((p) => !p.occasions.includes(occasion)) && (
            <p className="mt-2 text-[13px] text-[#8a4b00]">
              {items.filter((p) => !p.occasions.includes(occasion)).map((p) => p.name).join(", ")}: not marked for {OCCASION[occasion].toLowerCase()} in your catalogue. You can still use it.
            </p>
          )}
        </fieldset>

        <div className="rounded-lg border border-[#e3e6ec] p-4">
          <label className="block">
            <span className="flex items-center justify-between text-[13px] text-[#374151]">
              Discount <span className="text-[14px] font-semibold tabular-nums">{discountPct}%</span>
            </span>
            <input type="range" min={0} max={merchant.discountCap} value={discountPct} disabled={!merchant.discountCap} onChange={(e) => setDiscount(Number(e.target.value))} aria-label="Discount" className="mt-2 w-full accent-[#2563eb]" />
          </label>
          <p className="text-[12px] text-[#5b6475]">Up to {merchant.discountCap}%, the limit in your settings. It applies once every piece is in the bag.</p>
          {tried && problems.discount && <Problem>{problems.discount}</Problem>}
          <p role="status" className="mt-3 text-[13px] text-[#4b5563]">
            {items.length ? (
              <>
                Set price <span className="ml-1 text-[22px] font-semibold tabular-nums text-[#0f172a]">{inr(editPrice(draft))}</span>
                {discountPct > 0 && <span className="ml-2 line-through">{inr(setTotal(draft))}</span>}
              </>
            ) : (
              "Pick pieces to see the price."
            )}
          </p>
        </div>
      </div>

      <footer className="flex flex-wrap items-center gap-3 border-t border-[#e3e6ec] px-5 py-3.5 sm:px-6">
        {leaving ? (
          <>
            <p role="alert" className="mr-auto text-[14px]">
              Leave without saving?
            </p>
            <button type="button" onClick={() => setLeaving(false)} className={SECONDARY}>
              Keep editing
            </button>
            <button type="button" onClick={onClose} className={PRIMARY}>
              Leave
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={save} disabled={!!edit && !dirty} className={PRIMARY}>
              {edit ? "Save changes" : "Publish set"}
            </button>
            {tried && bad && <p role="alert" className="text-[13px] text-[#a11c1c]">Fix the marked parts first.</p>}
          </>
        )}
      </footer>
    </Drawer>
  );
}

const inStock = (p: Product) => {
  const sizes = p.variants.filter((v) => v.stock > 0).map((v) => v.size);
  return sizes.length === p.variants.length ? "every size in stock" : `in stock: ${sizes.join(", ") || "none"}`;
};

function Picker({ slot, occasion, chosen, onPick }: { slot: Slot; occasion: Occasion | null; chosen?: string; onPick: (p: Product) => void }) {
  const { merchant } = useStudio();
  const [find, setFind] = useState("");
  const q = find.trim().toLowerCase();
  const whyNot = (p: Product) => (!p.active ? "Not on sale" : !isAvailable(p) ? "Sold out" : ruledOut(merchant, p));
  const rank = (p: Product) => (whyNot(p) ? 2 : occasion && !p.occasions.includes(occasion) ? 1 : 0);
  const list = merchant.products.filter((p) => p.slot === slot && (!q || `${p.name} ${p.id} ${p.colour} ${p.category}`.toLowerCase().includes(q))).sort((a, b) => rank(a) - rank(b));
  return (
    <div className="mt-3">
      <input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label={`Search ${TYPES[slot].toLowerCase()}`} placeholder="Search by name or colour" className={FIELD} />
      <ul className="mt-2 grid max-h-[320px] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
        {list.map((p) => {
          const no = whyNot(p);
          return (
            <li key={p.id}>
              <button type="button" disabled={!!no} aria-pressed={p.id === chosen} onClick={() => onPick(p)} className={`h-full w-full rounded-lg border p-2 text-left disabled:cursor-not-allowed ${p.id === chosen ? "border-[#2563eb] bg-[#eaf1fe]" : "border-[#e3e6ec] hover:enabled:bg-[#f6f7f9]"}`}>
                <span className={`relative block aspect-square overflow-hidden rounded-md bg-studio ${no ? "opacity-40" : ""}`}>
                  <ProductImage product={p} sizes="180px" />
                </span>
                <span className="mt-1.5 block text-[13px] leading-snug">{p.name}</span>
                <span className="block text-[12px] text-[#5b6475]">{no ?? (occasion && !p.occasions.includes(occasion) ? `${inr(p.price)} · other occasions` : inr(p.price))}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {list.length === 0 && <p className="py-3 text-[14px] text-[#5b6475]">Nothing matches “{find.trim()}”.</p>}
    </div>
  );
}
