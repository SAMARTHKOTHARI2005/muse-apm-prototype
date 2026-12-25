"use client";
import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { getProduct, totalFor } from "@/lib/catalogue";
import { inr } from "@/lib/explain";
import { merchantById } from "@/lib/merchants";
import { recommendable, VOICES, withSettings, type Settings } from "@/lib/merchants/settings";
import { STYLE_CHOICES } from "@/lib/styles";
import type { AiMeta, StyleReply } from "@/lib/types";
import { useStudio } from "../context";
import { Choices } from "../product-editor";
import { Card, FIELD, plural, PRIMARY, Segmented } from "../ui";
import { SaveBar, useDraft } from "../use-draft";

const MINE: (keyof Settings)[] = ["voice", "personality", "audience", "guidelines", "aesthetics", "blocked", "priority", "priceMin", "priceMax"];
type Rule = "favour" | "normal" | "out";

export function BrandView() {
  const { merchant } = useStudio();
  const base = merchantById(merchant.id)!;
  const draft = useDraft(MINE);
  const { d, set } = draft;
  const [low, setLow] = useState<string | null>(null);
  const [high, setHigh] = useState<string | null>(null);
  const lowText = low ?? (d.priceMin ? String(d.priceMin) : "");
  const highText = high ?? (d.priceMax ? String(d.priceMax) : "");
  const voice = d.voice ?? base.voice;

  const stocked = { ...merchant, excluded: undefined, rules: undefined };
  const left = recommendable(withSettings(stocked, d));
  const slots = new Set(left.map((p) => p.slot));
  const dressable = ["top", "bottom", "footwear"].every((s) => slots.has(s as never));
  const problem = d.priceMin && d.priceMax && d.priceMax < d.priceMin ? "The highest price has to be above the lowest." : !dressable ? "These rules leave no tops, no bottoms or no shoes, so Muse couldn't build a look." : null;

  const ruleFor = (c: string): Rule => (d.blocked.includes(c) ? "out" : d.priority.includes(c) ? "favour" : "normal");
  const setRule = (c: string, r: Rule) => set({ blocked: r === "out" ? [...d.blocked, c] : d.blocked.filter((x) => x !== c), priority: r === "favour" ? [...d.priority, c] : d.priority.filter((x) => x !== c) });
  const price = (text: string) => (text ? Number(text) : null);
  const line = (key: "personality" | "audience" | "guidelines", label: string, hint: string, max: number, placeholder: string, rows = 2) => (
    <label className="block text-[13px] text-[#374151]">
      {label}
      <textarea rows={rows} maxLength={max} value={d[key] ?? ""} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value || null })} className={`${FIELD} mt-1.5 resize-y leading-relaxed`} />
      <span className="mt-1 block text-[12px] text-[#5b6475]">{hint}</span>
    </label>
  );

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card title="How Muse speaks" note="This changes Muse's wording only. Products, prices, sizes and budgets are always checked against your catalogue.">
          <div className="space-y-5">
            <Choices label="Tone" all={VOICES.map((v) => ({ id: v.voice, label: v.label }))} on={[voice]} onChange={(next) => { const v = next.find((x) => x !== voice) ?? base.voice; set({ voice: v === base.voice ? null : v }); }} />
            <label className="block text-[13px] text-[#374151]">
              Tone, in your own words
              <textarea rows={2} maxLength={200} value={voice} onChange={(e) => set({ voice: e.target.value === base.voice ? null : e.target.value })} className={`${FIELD} mt-1.5 resize-y leading-relaxed`} />
            </label>
            {line("personality", "Brand personality", "What the brand is like, as if it were a person.", 160, "e.g. Understated and well read. Dresses up without showing off")}
            {line("audience", "Who you sell to", "Muse keeps them in mind. It never assumes this about a shopper.", 160, "e.g. Men of 24 to 38 in big cities, buying for weddings and work")}
            {line("guidelines", "Styling notes", "Advice for Muse's wording. For firm limits, use the rules below.", 400, "e.g. Talk about cloth before colour. Never call anything a must-have", 3)}
          </div>
        </Card>
        <TryItOut d={d} blocked={!!problem} />
      </div>

      <Card title="What Muse favours" note="A shopper's own request, budget, size and dislikes always come first. These settle what's left.">
        <div className="space-y-8">
          <Choices label="Looks you want to be known for" note="Up to five." all={STYLE_CHOICES} on={d.aesthetics} max={5} onChange={(aesthetics) => set({ aesthetics })} />
          <div>
            <p className="text-[13px] text-[#374151]">Categories</p>
            <p className="text-[13px] text-[#5b6475]">Anything you leave out stays on sale. Muse just won&apos;t suggest it.</p>
            <ul className="mt-2 divide-y divide-[#eef0f4]">
              {[...new Set(merchant.products.map((p) => p.category))].sort().map((c) => (
                <li key={c} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <span className="text-[14px]">
                    {c} <span className="text-[13px] text-[#5b6475]">{merchant.products.filter((p) => p.category === c).length}</span>
                  </span>
                  <Segmented<Rule> label={c} value={ruleFor(c)} options={[{ value: "favour", label: "Favour" }, { value: "normal", label: "Normal" }, { value: "out", label: "Leave out" }]} onChange={(r) => setRule(c, r)} />
                </li>
              ))}
            </ul>
          </div>
          <fieldset>
            <legend className="text-[13px] text-[#374151]">Price of each piece, in rupees</legend>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <input aria-label="Lowest price" inputMode="numeric" placeholder="No lowest" value={lowText} onChange={(e) => { const t = e.target.value.replace(/[^\d]/g, "").slice(0, 7); setLow(t); set({ priceMin: price(t) || null }); }} className={`${FIELD} max-w-[150px]`} />
              <span className="text-[14px]">to</span>
              <input aria-label="Highest price" inputMode="numeric" placeholder="No highest" value={highText} onChange={(e) => { const t = e.target.value.replace(/[^\d]/g, "").slice(0, 7); setHigh(t); set({ priceMax: price(t) || null }); }} className={`${FIELD} max-w-[150px]`} />
            </div>
          </fieldset>
          <p role="status" className={`text-[14px] ${problem ? "text-[#a11c1c]" : "text-[#374151]"}`}>
            {problem ?? `With these rules Muse can suggest ${plural(left.length, "product")} of ${merchant.products.length}.`}
          </p>
        </div>
      </Card>
      <SaveBar draft={draft} problem={problem} onUndo={() => { setLow(null); setHigh(null); }} />
    </>
  );
}

/** Asks the real stylist, with the settings on this page, before anything is saved. */
function TryItOut({ d, blocked }: { d: Settings; blocked: boolean }) {
  const { merchant, catalogue, assistant } = useStudio();
  const [ask, setAsk] = useState(merchant.store.prompts[0] ?? "A smart look for dinner");
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const [reply, setReply] = useState<(StyleReply & { ai: AiMeta }) | null>(null);
  const run = async () => {
    setState("busy");
    try {
      const res = await fetch("/api/muse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ merchant: merchant.id, message: ask, settings: { ...d, paused: false }, catalogue }) });
      if (!res.ok) throw new Error();
      setReply((await res.json()) as StyleReply & { ai: AiMeta });
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  const look = reply?.kind === "looks" ? reply.looks[0] : null;
  return (
    <Card title="Try it" note={`Ask ${assistant} something with the settings on this page, saved or not.`}>
      <form onSubmit={(e) => { e.preventDefault(); if (ask.trim() && !blocked) void run(); }}>
        <textarea aria-label="Ask as a shopper" rows={2} maxLength={200} value={ask} onChange={(e) => setAsk(e.target.value)} className={`${FIELD} resize-y leading-relaxed`} />
        <button type="submit" disabled={state === "busy" || !ask.trim() || blocked} className={`${PRIMARY} mt-3`}>
          {state === "busy" ? "Asking…" : reply ? "Ask again" : "Ask"}
        </button>
      </form>
      <div aria-live="polite">
        {state === "failed" && <p className="mt-4 text-[14px] text-[#a11c1c]">The stylist couldn&apos;t be reached. Try again in a moment.</p>}
        {reply && (
          <div className={`muse mt-5 rounded-xl bg-paper p-5 text-ink ${state === "busy" ? "opacity-50" : ""}`}>
            <p className="text-[17px] leading-snug">{reply.reply}</p>
            {look && (
              <>
                <div className="mt-4 flex gap-2">
                  {look.ids.map(getProduct).map((p) => p && (
                    <span key={p.id} title={p.name} className="relative h-20 w-16 overflow-hidden rounded-md bg-studio">
                      <ProductImage product={p} sizes="64px" />
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-[14px] leading-relaxed text-graphite">{look.note}</p>
                <p className="mt-1 text-[14px] font-medium">{inr(look.edit?.price ?? totalFor(look.ids))}</p>
              </>
            )}
            <p className="mt-3 text-[12px] text-stone">{reply.ai.notes === "gemini" ? "Worded by Gemini in your tone." : "Standard wording: the AI wasn't available, so tone can't be shown."}</p>
          </div>
        )}
      </div>
    </Card>
  );
}
