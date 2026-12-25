"use client";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ProductImage } from "@/components/product/product-image";
import { inr } from "@/lib/explain";
import { merchantById } from "@/lib/merchants";
import { accentProblem, DEFAULT_SETTINGS, PLATFORM_DISCOUNT_MAX, VOICES, type Settings } from "@/lib/merchants/settings";
import { MuseMark } from "@/components/muse/muse-mark";
import { useStudio } from "../context";
import { Card, FIELD, LINK, plural, PRIMARY, SECONDARY, Tag } from "../ui";

export function BrandView() {
  const { merchant, settings, change, at } = useStudio();
  const base = merchantById(merchant.id)!;
  const [draft, setDraft] = useState<Settings | null>(null); // null until something is changed
  const [saved, setSaved] = useState(false);
  const [find, setFind] = useState("");
  const d = draft ?? settings;
  const set = (patch: Partial<Settings>) => {
    setDraft({ ...d, ...patch });
    setSaved(false);
  };

  const startAccent = base.theme["--color-clay"] ?? "#755838";
  const accent = d.accent ?? startAccent;
  const [typed, setTyped] = useState<string | null>(null);
  const hex = typed ?? accent;
  const badHex = !/^#[0-9a-f]{6}$/i.test(hex);
  const accentIssue = badHex ? "Use a colour code like #7a1f2b." : accentProblem(hex, base);
  const pickAccent = (value: string) => {
    setTyped(value);
    if (/^#[0-9a-f]{6}$/i.test(value) && !accentProblem(value, base)) set({ accent: value.toLowerCase() === startAccent.toLowerCase() ? null : value });
  };

  const voice = d.voice ?? base.voice;
  const cap = d.discountCap ?? base.discountCap;
  const q = find.trim().toLowerCase();
  const matches = q ? base.products.filter((p) => p.active && `${p.name} ${p.id} ${p.category}`.toLowerCase().includes(q)).slice(0, 8) : [];
  const toggle = (id: string) => set({ excluded: d.excluded.includes(id) ? d.excluded.filter((x) => x !== id) : [...d.excluded, id] });
  const custom = JSON.stringify(settings) !== JSON.stringify(DEFAULT_SETTINGS);
  const blocked = typed !== null && !!accentIssue;

  const store = () => {
    change(d);
    setDraft(null);
    setTyped(null);
    setSaved(true);
  };

  return (
    <>
      <Card title="Muse in your store" right={d.paused ? <Tag tone="warn">Paused</Tag> : <Tag tone="good">On</Tag>}>
        <label className="flex cursor-pointer items-center justify-between gap-6">
          <span className="text-[14px]">
            Show Muse to shoppers
            <span className="block text-[13px] text-[#5b6475]">Turn it off and your store carries on as normal.</span>
          </span>
          <input type="checkbox" role="switch" checked={!d.paused} onChange={(e) => set({ paused: !e.target.checked })} className="h-5 w-5 cursor-pointer accent-[#2563eb]" />
        </label>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card title="How Muse sounds" note="Muse writes its messages in this voice. It never changes which products, prices or sizes shoppers see.">
          <fieldset>
            <legend className="sr-only">Voice</legend>
            <div className="flex flex-wrap gap-2">
              {VOICES.map((v) => (
                <button
                  key={v.label}
                  type="button"
                  aria-pressed={voice === v.voice}
                  onClick={() => set({ voice: v.voice === base.voice ? null : v.voice })}
                  className={`min-h-10 rounded-lg border px-3.5 text-[14px] ${voice === v.voice ? "border-[#2563eb] bg-[#eaf1fe] text-[#1d4ed8]" : "border-[#cfd4dd] hover:bg-[#f6f7f9]"}`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="mt-4 block text-[13px] text-[#374151]">
            In your own words
            <textarea rows={3} maxLength={200} value={voice} onChange={(e) => set({ voice: e.target.value === base.voice ? null : e.target.value })} className={`${FIELD} mt-1.5 resize-y leading-relaxed`} />
          </label>
          <label className="mt-4 block text-[13px] text-[#374151]">
            Greeting, shown above Muse&apos;s first question
            <input value={d.greeting ?? ""} maxLength={120} placeholder={`Welcome to ${merchant.name}`} onChange={(e) => set({ greeting: e.target.value || null })} className={`${FIELD} mt-1.5`} />
          </label>
          <div className="mt-4">
            <label htmlFor="accent" className="block text-[13px] text-[#374151]">
              Accent colour
            </label>
            <div className="mt-1.5 flex gap-2">
              <input type="color" aria-label="Pick an accent colour" value={badHex ? accent : hex} onChange={(e) => pickAccent(e.target.value)} className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-[#cfd4dd] bg-white p-1" />
              <input id="accent" value={hex} maxLength={7} onChange={(e) => pickAccent(e.target.value)} aria-invalid={!!accentIssue} aria-describedby="accent-note" className={`${FIELD} max-w-[140px] font-mono`} />
            </div>
            <p id="accent-note" className={`mt-1.5 text-[13px] ${accentIssue ? "text-[#a11c1c]" : "text-[#5b6475]"}`}>
              {accentIssue ?? (d.accent ? "Used across your store and inside Muse. Easy to read on both." : "Your store's own accent. Muse keeps its blue until you choose a colour here.")}
            </p>
          </div>
        </Card>

        <Card title="Preview">
          <div className="overflow-hidden rounded-lg border border-[#e3e6ec]" style={(d.accent ? { "--muse-accent": accentIssue ? accent : hex } : {}) as CSSProperties}>
            <div className="muse bg-paper text-ink">
              <div className="flex items-center gap-3 bg-night px-5 py-4 text-paper">
                <MuseMark size={36} />
                <div>
                  <p className="text-[17px] font-medium leading-tight">Muse</p>
                  <p className="text-[12px] text-paper/75">Your AI stylist at {merchant.name}, by Razorpay</p>
                </div>
              </div>
              <div className="p-5">
              {d.greeting && <p className="text-[15px] text-graphite">{d.greeting}</p>}
              <p className="mt-3 font-display text-[32px] leading-[1.05]">What are we dressing you for?</p>
              <p className="mt-4 text-[13px] text-clay underline underline-offset-4">Why this works</p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card title="What Muse may do">
        <label className="block max-w-[520px]">
          <span className="flex justify-between text-[14px]">
            Largest discount on a set <strong className="font-semibold tabular-nums">{cap}%</strong>
          </span>
          <input type="range" min={0} max={PLATFORM_DISCOUNT_MAX} value={cap} onChange={(e) => set({ discountCap: Number(e.target.value) === base.discountCap ? null : Number(e.target.value) })} className="mt-3 w-full accent-[#2563eb]" />
          <span className="mt-1 block text-[13px] text-[#5b6475]">Muse never suggests more, and sets above it stop running. The most any store can choose is {PLATFORM_DISCOUNT_MAX}%.</span>
        </label>

        <div className="mt-7 max-w-[640px]">
          <label htmlFor="exclude" className="block text-[14px]">
            Products Muse shouldn&apos;t suggest
          </label>
          <p className="text-[13px] text-[#5b6475]">They stay on sale. Shoppers can still find them and style them themselves.</p>
          <input id="exclude" type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search your products" className={`${FIELD} mt-2`} />
          {q && (
            <ul className="mt-2 divide-y divide-[#eef0f4]">
              {matches.map((p) => {
                const out = d.excluded.includes(p.id);
                return (
                  <li key={p.id} className="flex items-center gap-3 py-2 text-[14px]">
                    <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-md bg-studio">
                      <ProductImage product={p} sizes="44px" />
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {p.name} <span className="text-[13px] text-[#5b6475]">{inr(p.price)}</span>
                    </span>
                    <button type="button" onClick={() => toggle(p.id)} className={LINK}>
                      {out ? "Allow" : "Leave out"}
                    </button>
                  </li>
                );
              })}
              {matches.length === 0 && <li className="py-3 text-[14px] text-[#5b6475]">No product matches “{find.trim()}”.</li>}
            </ul>
          )}
          {d.excluded.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Left out">
              {d.excluded.map((id) => (
                <li key={id}>
                  <button type="button" onClick={() => toggle(id)} aria-label={`Allow ${base.products.find((p) => p.id === id)?.name} again`} className="min-h-9 rounded-full bg-[#f0f2f5] px-3.5 text-[13px] hover:bg-[#e3e6ec]">
                    {base.products.find((p) => p.id === id)?.name} <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-7 border-t border-[#eef0f4] pt-5">
          <p className="text-[14px]">Always on, for every store</p>
          <ul className="mt-2 grid gap-x-8 gap-y-1.5 text-[13px] text-[#4b5563] sm:grid-cols-2">
            <li>Only products you have in stock, in the shopper&apos;s size</li>
            <li>Prices and totals come from your catalogue, never the AI</li>
            <li>A shopper&apos;s budget is a hard limit</li>
            <li>No set goes live until you approve it</li>
          </ul>
        </div>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-[#e3e6ec] bg-white px-4 py-3 sm:mx-0 sm:rounded-t-xl sm:border-x sm:px-6">
        <button type="button" onClick={store} disabled={!draft || blocked} className={PRIMARY}>
          Save and apply
        </button>
        {draft && (
          <button type="button" onClick={() => { setDraft(null); setTyped(null); }} className={SECONDARY}>
            Undo changes
          </button>
        )}
        {!draft && custom && (
          <button type="button" onClick={() => { change(DEFAULT_SETTINGS); setTyped(null); setSaved(false); }} className={SECONDARY}>
            Back to starting settings
          </button>
        )}
        <p role="status" className="text-[13px] text-[#4b5563]">
          {draft ? (blocked ? "Fix the accent colour to save." : "Not saved yet.") : saved ? (
            <>
              Saved. Your store uses this now.{" "}
              <Link href={at("/")} className={LINK}>
                See it
              </Link>
            </>
          ) : custom ? `Running with your settings${settings.excluded.length ? `, ${plural(settings.excluded.length, "product")} left out` : ""}.` : "Running with the starting settings."}
        </p>
      </div>
    </>
  );
}
