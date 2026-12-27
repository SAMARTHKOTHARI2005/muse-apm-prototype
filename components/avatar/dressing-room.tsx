"use client";
// The dressing room: real catalogue pieces on the shopper's own figure. Mix, compare two looks, save, add to bag.
import { AssistantName } from "@/components/muse/assistant-name";
import { AssistantMark } from "@/components/muse/assistant-mark";
import { useStore } from "@/components/shop/store-context";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { productHref } from "@/components/product/product-card";
import { useShop } from "@/components/shop/shop-provider";
import { CheckIcon, CloseIcon, HeartIcon } from "@/components/ui/icons";
import { getProduct, isAvailable, sells, totalFor } from "@/lib/catalogue";
import { useLocal } from "@/lib/client/local-store";
import { inr, lookTitle } from "@/lib/explain";
import { lookKey } from "@/lib/feed";
import { SLOT_ORDER } from "@/lib/garments";
import { recommendableWith } from "@/lib/merchants/settings";
import { onShelf, type Merchant } from "@/lib/merchants";
import { buildOutfits, inSize } from "@/lib/outfits";
import { applyProfile, BLANK_PROFILE, recommendSizes, sizeLine, type StyleProfile } from "@/lib/profile";
import { briefAround } from "@/lib/turn";
import type { LookView, Occasion, Product, Slot } from "@/lib/types";
import { Figure } from "./figure";
import { FigureEditor } from "./figure-editor";
import { StageSwitch } from "./figure-sheet";
import { PhotoStage } from "./photo-stage";

const NO_ROOM: string[] = [];
const NO_SAVED: { key: string; occasion: Occasion; heading: string; look: LookView }[] = [];

/** One known, active piece of this merchant's per slot, in dressing order. */
const wearable = (merchant: Merchant, ids: string[]) => {
  const bySlot = new Map<Slot, string>();
  for (const id of ids) {
    const p = getProduct(id);
    if (p?.active && sells(merchant, id)) bySlot.set(p.slot, p.id);
  }
  return SLOT_ORDER.flatMap((s) => bySlot.get(s) ?? []);
};

export function DressingRoom() {
  const { merchant, keys, log, settings } = useStore();
  const { products } = merchant;
  // The merchant's own shelves, minus the ones that cut across kinds of piece.
  const rails = merchant.store.shelves.filter((s) => s.categories || s.slot);
  const valid = (ids: string[]) => wearable(merchant, ids);
  const shop = useShop();
  const asked = useSearchParams().get("wear");
  const [stored, setStored] = useLocal<string[]>(keys.room, NO_ROOM);
  const [saved, setSaved] = useLocal(keys.saved, NO_SAVED);
  /** Pieces from a link ("See it on my figure") win until the first change. */
  const [touched, setTouched] = useState(false);
  const linked = asked ? valid(asked.toUpperCase().split(",").slice(0, 5)) : [];
  const base = valid(stored).length ? valid(stored) : merchant.muse.starter;
  // One linked piece is worn with whatever is already on; a full look replaces everything.
  const wearing = !touched && linked.length ? (linked.length > 1 ? linked : valid([...base, ...linked])) : base;
  const [other, setOther] = useState<string[] | null>(null);
  const [draft, setDraft] = useState<StyleProfile | null>(null);
  const [panel, setPanel] = useState<"wardrobe" | "figure">("wardrobe");
  const [rail, setRail] = useState(0);
  const [sizes, setSizes] = useState<Record<string, string>>({});

  const person = draft ?? shop.profile ?? BLANK_PROFILE;
  const mine = recommendSizes(person, merchant.sizing);
  const wear = (ids: string[]) => {
    setTouched(true);
    setStored(valid(ids));
  };
  const toggle = (p: Product) => wear(wearing.includes(p.id) ? wearing.filter((id) => id !== p.id) : [...wearing.filter((id) => getProduct(id)?.slot !== p.slot), p.id]);

  const items = wearing.map((id) => getProduct(id)!);
  const skuFor = (p: Product) => {
    const want = sizes[p.id] ?? mine[p.slot as keyof typeof mine];
    return p.variants.find((v) => v.size === want && v.stock > 0)?.sku ?? null;
  };
  const ready = items.length > 0 && items.every(skuFor);
  const total = totalFor(wearing);
  const key = `room:${lookKey(wearing)}`;
  const isSaved = saved.some((s) => s.key === key);

  const save = () => {
    if (isSaved) return setSaved(saved.filter((s) => s.key !== key));
    const occasion = (items[0]?.occasions[0] ?? "casual") as Occasion;
    setSaved([{ key, occasion, heading: "From your dressing room", look: { ids: wearing, title: lookTitle(items), note: "A look you put together yourself." } }, ...saved].slice(0, 40));
    log("look_saved", { ids: wearing, from: "room" });
    shop.notify("Look saved.");
  };

  const add = () => {
    const skus = items.map(skuFor).filter((s): s is string => !!s);
    const refused = shop.add(skus);
    log("add_look", { ids: wearing, skus, from: "room" });
    shop.notify(refused.length ? "Some sizes just sold out and weren't added." : `Added ${skus.length} ${skus.length === 1 ? "piece" : "pieces"} to your bag.`);
  };

  /** Keeps the lead piece and lets Muse's own rules choose the rest, in their sizes. */
  const finish = () => {
    const lead = items.find((p) => p.slot === "top") ?? items[0];
    if (!lead) return shop.openMuse();
    const looks = buildOutfits(applyProfile(briefAround(lead), person, merchant.sizing), recommendableWith(merchant, lead)).outfits.map((o) => o.items.map((p) => p.id));
    const next = looks.find((ids) => lookKey(ids) !== lookKey(wearing));
    if (next) wear(next);
    else shop.notify("Nothing else in your size suits this piece right now.");
  };

  const stage = other ? "h-[36dvh] min-h-[250px] lg:h-[calc(100dvh-300px)] lg:min-h-[440px]" : "h-[44dvh] min-h-[300px] lg:h-[calc(100dvh-250px)] lg:min-h-[480px]";

  const photo = shop.onPhoto && settings.uploads;
  if (!settings.tryOn)
    return (
      <div className="muse bg-paper px-6 py-28 text-center text-ink">
        <h1 className="font-display text-[34px]">The dressing room is closed.</h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-graphite">{merchant.name} has turned off try-on for now. <AssistantName /> can still put a look together for you.</p>
        <button type="button" onClick={() => shop.openMuse()} className="mt-6 min-h-12 bg-ink px-6 text-[14px] text-paper">Style a look</button>
      </div>
    );

  const tab = (id: typeof panel, label: string) => (
    <button type="button" aria-pressed={panel === id} onClick={() => setPanel(id)} className={`min-h-11 flex-1 rounded-none border-b-2 text-[13px] transition ${panel === id ? "border-ink text-ink" : "border-line text-stone hover:text-ink"}`}>
      {label}
    </button>
  );

  return (
    <div className="muse bg-paper text-ink">
    <div className="mx-auto max-w-[1440px] px-4 pb-28 pt-5 sm:px-8 lg:pb-16">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="flex items-center gap-3 font-display text-[32px] leading-none sm:text-[40px]">
          <AssistantMark size={36} /> Dressing room
        </h1>
        <StageSwitch />
        <p className="w-full max-w-2xl text-[13px] leading-relaxed text-stone">{photo ? "Product photos laid over your own photo, on this device. A visual preview, not a fit prediction." : "Drag the figure to turn it. This is a style preview on an approximate figure, not a fit prediction. Sides and back are rebuilt from each product's front photo."}</p>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-8">
        <div className="sticky top-[calc(68px+var(--demo-bar))] z-10 -mx-4 bg-paper px-4 pb-2 sm:top-[calc(72px+var(--demo-bar))] lg:mx-0 lg:self-start lg:px-0">
          <div className={`grid gap-2 ${other ? "grid-cols-2" : ""}`}>
            {other && (
              <div className="relative">
                {photo ? <PhotoStage ids={other} className={stage} /> : <Figure ids={other} profile={person} className={stage} />}
                <p className="absolute left-3 top-3 bg-paper px-2.5 py-1 text-[12px]">Look A · {inr(totalFor(other))}</p>
                <button type="button" onClick={() => { wear(other); setOther(null); }} className="mt-1 min-h-11 w-full border border-edge text-[13px] transition hover:border-ink hover:bg-white">
                  Choose A
                </button>
              </div>
            )}
            <div className="relative">
              {photo ? <PhotoStage ids={wearing} className={stage} /> : <Figure ids={wearing} profile={person} className={stage} />}
              {other && <p className="absolute left-3 top-3 bg-paper px-2.5 py-1 text-[12px]">Look B · {inr(total)}</p>}
              {other && (
                <button type="button" onClick={() => setOther(null)} className="mt-1 min-h-11 w-full border border-edge text-[13px] transition hover:border-ink hover:bg-white">
                  Choose B
                </button>
              )}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={finish} className="flex min-h-11 flex-1 items-center justify-center gap-2 border border-ink px-3 text-[13px] transition hover:bg-ink hover:text-paper">
              <AssistantMark size={20} /> <AssistantName />, finish this look
            </button>
            <button type="button" onClick={() => setOther(other ? null : wearing)} disabled={!items.length} className="min-h-11 border border-edge px-4 text-[13px] transition hover:border-ink disabled:opacity-40">
              {other ? "Stop comparing" : "Compare"}
            </button>
            <button type="button" onClick={save} disabled={!items.length} aria-pressed={isSaved} className={`flex min-h-11 items-center gap-2 border px-4 text-[13px] transition disabled:opacity-40 ${isSaved ? "border-alert text-alert" : "border-edge hover:border-ink"}`}>
              <HeartIcon size={17} filled={isSaved} /> {isSaved ? "Saved" : "Save"}
            </button>
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex">
            {tab("wardrobe", "Wardrobe")}
            {tab("figure", "My figure")}
          </div>

          {panel === "figure" ? (
            <div className="pt-5">
              <FigureEditor person={person} onChange={setDraft} />
              <div className="mt-6 bg-linen p-4 text-[13px] leading-relaxed text-graphite">
                {sizeLine(mine, merchant.sizing) ? <>Your sizes here: {sizeLine(mine, merchant.sizing)}. They come from your profile, not from this drawing.</> : <>The drawing never sets a size. <button type="button" onClick={() => shop.editProfile("sizes")} className="text-clay underline underline-offset-4">Add your usual sizes</button> for that.</>} {draft ? "Save to use this figure across the store." : shop.profile ? "This is your saved profile." : "This is an average figure. Adjust it to make it yours."} Your measurements stay in this browser and are never sent to Google&apos;s AI.
              </div>
              {draft && (
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => { shop.saveProfile(draft); setDraft(null); shop.notify("Your figure is saved."); }} className="min-h-12 flex-1 bg-ink text-[13px] text-paper hover:bg-graphite">
                    Save my figure
                  </button>
                  <button type="button" onClick={() => setDraft(null)} className="min-h-12 border border-edge px-5 text-[13px] hover:border-ink">
                    Undo
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5 py-4" role="group" aria-label="Kind of piece">
                {rails.map((r, i) => (
                  <button key={r.label} type="button" aria-pressed={rail === i} onClick={() => setRail(i)} className={`min-h-10 rounded-full border px-4 text-[13px] transition ${rail === i ? "border-ink bg-ink text-paper" : "border-edge hover:border-ink"}`}>
                    {r.label}
                  </button>
                ))}
              </div>
              <ul className="grid max-h-none grid-cols-3 gap-2 sm:grid-cols-4 lg:max-h-[40dvh] lg:grid-cols-3 lg:overflow-y-auto lg:pr-1">
                {products.filter((p) => isAvailable(p) && onShelf(p, rails[rail])).map((p) => {
                  const on = wearing.includes(p.id);
                  const fits = inSize(p, mine[p.slot as keyof typeof mine]);
                  return (
                    <li key={p.id}>
                      <button type="button" aria-pressed={on} onClick={() => toggle(p)} className={`block w-full border text-left transition ${on ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink"}`}>
                        <span className="relative block aspect-square bg-studio">
                          <ProductImage product={p} sizes="140px" />
                          {on && <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-paper"><CheckIcon size={14} /></span>}
                        </span>
                        <span className="block px-2 py-2">
                          <span className="line-clamp-2 min-h-[34px] text-[12px] leading-snug">{p.name}</span>
                          <span className="mt-1 block text-[12px] tabular-nums text-stone">{inr(p.price)}</span>
                          {!fits && <span className="block text-[12px] text-alert">Not in your size</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <section className="mt-6 border-t border-line pt-4" aria-label="What you're wearing">
            {items.length === 0 && <p className="text-[14px] text-graphite">Nothing on yet. Pick a piece from the wardrobe.</p>}
            <ul className="divide-y divide-line">
              {items.map((p) => {
                const sku = skuFor(p);
                return (
                  <li key={p.id} className="flex items-center gap-3 py-2.5">
                    <Link href={productHref(p)} className="min-w-0 flex-1 truncate text-[14px] underline-offset-4 hover:underline">
                      {p.name}
                    </Link>
                    <select
                      aria-label={`Size for ${p.name}`}
                      value={sku ? p.variants.find((v) => v.sku === sku)!.size : ""}
                      onChange={(e) => setSizes((s) => ({ ...s, [p.id]: e.target.value }))}
                      className={`min-h-10 border bg-white px-2 text-[13px] ${sku ? "border-edge" : "border-alert text-alert"}`}
                    >
                      {!sku && <option value="">Size?</option>}
                      {p.variants.map((v) => (
                        <option key={v.sku} value={v.size} disabled={!v.stock}>
                          {v.size}
                          {v.stock ? "" : " (sold out)"}
                        </option>
                      ))}
                    </select>
                    <span className="w-14 text-right text-[14px] tabular-nums">{inr(p.price)}</span>
                    <button type="button" onClick={() => toggle(p)} aria-label={`Take off the ${p.name}`} className="flex h-10 w-8 items-center justify-center text-stone hover:text-ink">
                      <CloseIcon size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
            {items.length > 0 && !ready && <p className="mt-2 text-[13px] text-alert">One piece is sold out in your size. Pick another size or another piece.</p>}
            <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-line bg-paper px-4 py-3 lg:static lg:mt-3 lg:border-0 lg:p-0" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
              <p className="text-[20px] tabular-nums">{inr(total)}</p>
              <button type="button" disabled={!ready} onClick={add} className="min-h-12 flex-1 bg-ink text-[13px] text-paper transition hover:bg-graphite disabled:opacity-40">
                Add {items.length || ""} to bag
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
    </div>
  );
}
