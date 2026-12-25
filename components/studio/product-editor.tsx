"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ProductImage } from "@/components/product/product-image";
import { COLOURS } from "@/lib/colours";
import { inr } from "@/lib/explain";
import { merchantById } from "@/lib/merchants";
import { OCCASION_IDS } from "@/lib/merchants/overlay";
import { ruledOut } from "@/lib/merchants/settings";
import { OCCASION } from "@/lib/studio/analytics";
import { missingFrom } from "@/lib/studio/catalogue-check";
import { changesTo, originalOf, withEdit } from "@/lib/studio/catalogue-edit";
import { STYLE_CHOICES } from "@/lib/styles";
import type { Product } from "@/lib/types";
import { useStudio } from "./context";
import { FIELD, LINK, PRIMARY, SECONDARY, Tag } from "./ui";

export const TYPES: Record<string, string> = { top: "Tops", bottom: "Bottoms", footwear: "Shoes", layer: "Jackets", accessory: "Accessories" };
const PATTERNS = ["plain", "striped", "checked", "printed", "embroidered", "textured"];
const FITS = ["slim", "regular", "relaxed", "tailored"];

/** Everything about one product. Saving changes the store and what Muse suggests, straight away. */
export function ProductEditor({ product, onClose }: { product: Product; onClose: () => void }) {
  const { merchant, settings, change, catalogue, changeCatalogue, at } = useStudio();
  const base = merchantById(merchant.id)!;
  const original = originalOf(base, catalogue, product.id) ?? product;
  const [p, setP] = useState(product);
  const [price, setPrice] = useState(String(product.price));
  const [was, setWas] = useState(product.compareAt ? String(product.compareAt) : "");
  const [stock, setStock] = useState<Record<string, string>>(Object.fromEntries(product.variants.map((v) => [v.size, String(v.stock)])));
  const [find, setFind] = useState("");
  const [saved, setSaved] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const set = (patch: Partial<Product>) => {
    setP({ ...p, ...patch });
    setSaved(false);
  };

  const [n, w] = [Number(price), was.trim() ? Number(was) : undefined];
  const problems = {
    name: p.name.trim() ? null : "Every product needs a name.",
    price: Number.isInteger(n) && n > 0 && n <= 1_000_000 ? null : "Use a whole number of rupees.",
    was: w === undefined || (Number.isInteger(w) && w > n) ? null : "The old price has to be higher than the price.",
    stock: Object.values(stock).every((x) => /^\d{1,4}$/.test(x)) ? null : "Stock has to be a whole number, 0 or more.",
    occasions: p.occasions.length ? null : "Pick at least one, so Muse knows when to suggest it.",
  };
  const bad = Object.values(problems).some(Boolean);
  const next: Product = { ...p, name: p.name.trim(), price: n, compareAt: w, variants: p.variants.map((v) => ({ ...v, stock: Number(stock[v.size]) })) };
  const dirty = JSON.stringify(changesTo(product, next)) !== "{}";
  const edited = !!catalogue.edits[p.id];
  const gaps = missingFrom(next);
  const rule = ruledOut(merchant, product);
  const excluded = settings.excluded.includes(p.id);

  const close = () => (dirty && !leaving ? setLeaving(true) : onClose());
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key !== "Tab" || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input,select,textarea")];
      const [first, last] = [all[0], all.at(-1)];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = "";
      before?.focus();
    };
  }, []);

  const save = () => {
    changeCatalogue((now) => withEdit(now, p.id, changesTo(original, next)));
    setP(next);
    setSaved(true);
    setLeaving(false);
  };
  const restore = () => {
    changeCatalogue((now) => withEdit(now, p.id, {}));
    onClose();
  };

  const pairs = p.pairs ?? [];
  const q = find.trim().toLowerCase();
  const found = q ? merchant.products.filter((x) => x.slot !== p.slot && !pairs.includes(x.id) && `${x.name} ${x.id}`.toLowerCase().includes(q)).slice(0, 5) : [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0f172a]/40" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="edit-title" tabIndex={-1} className="flex h-dvh w-full max-w-[640px] flex-col bg-white outline-none">
        <header className="flex items-start gap-4 border-b border-[#e3e6ec] px-5 py-4 sm:px-6">
          <span className="relative h-20 w-16 shrink-0 overflow-hidden rounded-md bg-studio">
            <ProductImage product={product} sizes="64px" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="edit-title" className="text-[18px] font-semibold leading-snug">
              {product.name}
            </h2>
            <p className="mt-0.5 text-[13px] text-[#5b6475]">
              {p.id} · {TYPES[p.slot]}
              {p.imported && " · Added from a file"}
            </p>
            <p className="mt-1.5 flex flex-wrap gap-1.5">
              {gaps.length ? <Tag tone="warn">Missing {gaps.join(", ")}</Tag> : <Tag tone="good">Every detail filled in</Tag>}
              {edited && <Tag tone="info">Edited by you</Tag>}
            </p>
          </div>
          <button type="button" onClick={close} className={SECONDARY}>
            Close
          </button>
        </header>

        <div className="flex-1 space-y-7 overflow-y-auto px-5 py-6 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Row label="Name" error={problems.name} wide>
              <input value={p.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} className={FIELD} />
            </Row>
            <Row label="Price, in rupees" error={problems.price}>
              <input inputMode="numeric" value={price} onChange={(e) => { setPrice(e.target.value.replace(/[^\d]/g, "")); setSaved(false); }} className={FIELD} />
            </Row>
            <Row label="Price before a reduction" hint={w && w > n ? `Shoppers see ${Math.round((1 - n / w) * 100)}% off` : "Leave empty if there isn't one"} error={problems.was}>
              <input inputMode="numeric" value={was} onChange={(e) => { setWas(e.target.value.replace(/[^\d]/g, "")); setSaved(false); }} className={FIELD} />
            </Row>
            <Row label="Category">
              <select value={p.category} onChange={(e) => set({ category: e.target.value })} className={FIELD}>
                {[...new Set([p.category, ...merchant.products.filter((x) => x.slot === p.slot).map((x) => x.category)])].sort().map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Row>
            <Row label="Colour">
              <select value={p.colour} onChange={(e) => set({ colour: e.target.value })} className={FIELD}>
                {COLOURS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Row>
            <Row label="Fabric">
              <input value={p.fabric ?? ""} maxLength={60} onChange={(e) => set({ fabric: e.target.value || undefined })} className={FIELD} />
            </Row>
            <Row label="Pattern">
              <select value={p.pattern ?? "plain"} onChange={(e) => set({ pattern: e.target.value })} className={FIELD}>
                {[...new Set([...PATTERNS, p.pattern ?? "plain"])].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Row>
            {p.slot !== "footwear" && (
              <Row label="Fit">
                <input value={p.fit ?? ""} maxLength={40} list="fits" onChange={(e) => set({ fit: e.target.value || undefined })} className={FIELD} />
                <datalist id="fits">
                  {FITS.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </Row>
            )}
            <Row label="Description" wide>
              <textarea rows={3} value={p.description ?? ""} maxLength={600} onChange={(e) => set({ description: e.target.value || undefined })} className={`${FIELD} resize-y leading-relaxed`} />
            </Row>
          </div>

          <fieldset>
            <legend className="text-[13px] text-[#374151]">Stock in each size. Muse never suggests a size with none.</legend>
            <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-5">
              {p.variants.map((v) => (
                <label key={v.size} className="text-[13px] text-[#5b6475]">
                  {v.size}
                  <input inputMode="numeric" value={stock[v.size]} onChange={(e) => { setStock({ ...stock, [v.size]: e.target.value.replace(/[^\d]/g, "") }); setSaved(false); }} className={`${FIELD} mt-1 tabular-nums ${stock[v.size] === "0" ? "border-[#e0a100]" : ""}`} />
                </label>
              ))}
            </div>
            {problems.stock && <Problem>{problems.stock}</Problem>}
          </fieldset>

          <Choices label="Occasions" all={OCCASION_IDS.map((id) => ({ id, label: OCCASION[id] }))} on={p.occasions} onChange={(occasions) => set({ occasions })} error={problems.occasions} />
          <Choices label="Styles" all={STYLE_CHOICES} on={p.styles} onChange={(styles) => set({ styles })} />

          <div>
            <label htmlFor="pairs" className="text-[13px] text-[#374151]">
              Goes well with. Muse favours these together.
            </label>
            {pairs.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {pairs.map((id) => {
                  const x = merchant.products.find((y) => y.id === id);
                  return (
                    x && (
                      <li key={id}>
                        <button type="button" onClick={() => set({ pairs: pairs.filter((y) => y !== id) })} aria-label={`Stop pairing with ${x.name}`} className="min-h-9 rounded-full bg-[#f0f2f5] px-3.5 text-[13px] hover:bg-[#e3e6ec]">
                          {x.name} <span aria-hidden="true">×</span>
                        </button>
                      </li>
                    )
                  );
                })}
              </ul>
            )}
            <input id="pairs" type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search your products" className={`${FIELD} mt-2`} />
            {q && (
              <ul className="mt-1 divide-y divide-[#eef0f4]">
                {found.map((x) => (
                  <li key={x.id} className="flex items-center gap-3 py-2 text-[14px]">
                    <span className="relative h-10 w-9 shrink-0 overflow-hidden rounded-md bg-studio">
                      <ProductImage product={x} sizes="36px" />
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {x.name} <span className="text-[13px] text-[#5b6475]">{inr(x.price)}</span>
                    </span>
                    <button type="button" disabled={pairs.length >= 8} onClick={() => { set({ pairs: [...pairs, x.id] }); setFind(""); }} className={LINK}>
                      Pair
                    </button>
                  </li>
                ))}
                {found.length === 0 && <li className="py-3 text-[14px] text-[#5b6475]">Nothing else matches “{find.trim()}”.</li>}
              </ul>
            )}
          </div>

          <div className="space-y-4 border-t border-[#eef0f4] pt-6">
            <Switch label="On sale" note="Turn off to take it out of the store and out of Muse." on={p.active} onChange={(active) => set({ active })} />
            <Switch label="Muse may suggest it" note={excluded || !rule ? "Applies as soon as you change it. The product stays on sale either way." : `Your settings leave it out: ${rule.toLowerCase()}.`} on={!excluded} onChange={(on) => change({ excluded: on ? settings.excluded.filter((id) => id !== p.id) : [...settings.excluded, p.id] })} />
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
              <button type="button" onClick={save} disabled={!dirty || bad} className={PRIMARY}>
                Save
              </button>
              {edited && !dirty && (
                <button type="button" onClick={restore} className={SECONDARY}>
                  Undo all edits
                </button>
              )}
              <p role="status" className="text-[13px] text-[#4b5563]">
                {bad ? "Fix the marked fields to save." : dirty ? "Not saved yet." : saved ? "Saved. The store and Muse use this now." : ""}
              </p>
              {product.active && !dirty && (
                <Link href={at(`/product/${p.id.toLowerCase()}`)} className={`${LINK} ml-auto`}>
                  View in store
                </Link>
              )}
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

const Problem = ({ children }: { children: ReactNode }) => (
  <span role="alert" className="mt-1 block text-[13px] text-[#a11c1c]">
    {children}
  </span>
);

function Row({ label, hint, error, wide, children }: { label: string; hint?: string; error?: string | null; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`block text-[13px] text-[#374151] ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      <span className="mt-1.5 block">{children}</span>
      {error ? <Problem>{error}</Problem> : hint && <span className="mt-1 block text-[12px] text-[#5b6475]">{hint}</span>}
    </label>
  );
}

export function Choices<T extends string>({ label, note, all, on, onChange, max, error }: { label: string; note?: string; all: { id: T; label: string }[]; on: T[]; onChange: (next: T[]) => void; max?: number; error?: string | null }) {
  return (
    <fieldset>
      <legend className="text-[13px] text-[#374151]">{label}</legend>
      {note && <p className="text-[13px] text-[#5b6475]">{note}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {all.map((c) => {
          const yes = on.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={yes}
              disabled={!yes && max !== undefined && on.length >= max}
              onClick={() => onChange(yes ? on.filter((x) => x !== c.id) : [...on, c.id])}
              className={`min-h-10 rounded-lg border px-3.5 text-[14px] disabled:opacity-45 ${yes ? "border-[#2563eb] bg-[#eaf1fe] text-[#1d4ed8]" : "border-[#cfd4dd] hover:bg-[#f6f7f9]"}`}
            >
              {yes && <span aria-hidden="true">✓ </span>}
              {c.label}
            </button>
          );
        })}
      </div>
      {error && <Problem>{error}</Problem>}
    </fieldset>
  );
}

export function Switch({ label, note, on, onChange }: { label: string; note?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-6">
      <span className="text-[14px]">
        {label}
        {note && <span className="block text-[13px] leading-relaxed text-[#5b6475]">{note}</span>}
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 shrink-0 cursor-pointer accent-[#2563eb]" />
    </label>
  );
}
