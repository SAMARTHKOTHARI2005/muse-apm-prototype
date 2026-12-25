"use client";
// The style profile's questions. The short setup in Muse and the full profile page ask them with the same parts, so an answer given once is never asked again.
import { AssistantName } from "@/components/muse/assistant-name";
import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { Swatch } from "@/components/product/product-card";
import { useStore } from "@/components/shop/store-context";
import { getProduct } from "@/lib/catalogue";
import { feedOccasions } from "@/lib/feed";
import { COLOUR_IDEAS, FITS, gapLine, MEASURES, recommendSizes, sellsNote, SHOE_SIZES, SHOPPING, SIZE_NOTE, sizeLine, SKIN_TONES, STYLE_CHOICES, TOP_SIZES, TROUSER_SIZES, type StyleProfile } from "@/lib/profile";
import type { Occasion, Style } from "@/lib/types";

export type SetProfile = (patch: Partial<StyleProfile>) => void;
interface Props {
  p: StyleProfile;
  set: SetProfile;
}

export const ftIn = (cm: number) => {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}′${inches % 12}″`;
};

export function Choice({ on, onClick, children, className = "" }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 border px-4 py-2.5 text-[14px] transition ${className.includes("text-center") ? "" : "text-left"} ${on ? "border-ink bg-ink text-paper" : "border-edge bg-white/60 hover:border-ink"} ${className}`}
    >
      {children}
    </button>
  );
}

export function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <p className="mb-2.5 mt-7 flex items-baseline justify-between gap-3 text-[14px] first:mt-0">
      {children}
      {hint && <span className="shrink-0 text-[12px] text-stone">{hint}</span>}
    </p>
  );
}

const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export function AboutFields({ p, set }: Props) {
  const { merchant } = useStore();
  const them = p.forWhom === "someone";
  const note = sellsNote(p.shopping, merchant.sells, merchant.name);
  return (
    <>
      <Label>What are you shopping for today?</Label>
      <div className="grid grid-cols-2 gap-2">
        {SHOPPING.map((s) => (
          <Choice key={s.id} on={p.shopping === s.id} onClick={() => set({ shopping: p.shopping === s.id ? null : s.id })}>
            {s.label}
          </Choice>
        ))}
      </div>
      {note && <p className="mt-3 border-l-2 border-clay pl-3 text-[13px] leading-relaxed text-graphite">{note}</p>}
      {p.shopping === "other" && <p className="mt-3 text-[13px] text-graphite">No problem. Tell <AssistantName /> in your own words what you&apos;re after, and it will look through everything here.</p>}
      <Label>Who is it for?</Label>
      <div className="grid grid-cols-2 gap-2">
        <Choice on={!them} onClick={() => set({ forWhom: "me" })}>
          Me
        </Choice>
        <Choice on={them} onClick={() => set({ forWhom: "someone" })}>
          Someone else
        </Choice>
      </div>
      <Label hint="Optional">{them ? "Their first name" : "Your first name"}</Label>
      <input
        value={p.name}
        onChange={(e) => set({ name: e.target.value.slice(0, 40) })}
        aria-label={them ? "Their first name" : "Your first name"}
        autoComplete="off"
        className="w-full border border-edge bg-white px-4 py-3 text-[16px] outline-none focus:border-ink"
      />
    </>
  );
}

function Sizes<T extends string | number>({ label, hint, value, options, onPick }: { label: string; hint?: string; value: T | null; options: readonly T[]; onPick: (v: T | null) => void }) {
  return (
    <>
      <Label hint={hint}>{label}</Label>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((o) => (
          <Choice key={o} on={value === o} onClick={() => onPick(value === o ? null : o)} className="min-w-12 flex-1 px-1 text-center tabular-nums">
            {o}
          </Choice>
        ))}
      </div>
    </>
  );
}

export function SizeFields({ p, set }: Props) {
  const { merchant } = useStore();
  const chart = merchant.sizing;
  const line = sizeLine(recommendSizes(p, chart), chart);
  const gap = gapLine(p, chart);
  const them = p.forWhom === "someone";
  const given = MEASURES.filter((m) => p.body[m.id]).length;
  return (
    <>
      <Sizes label={`${them ? "Their" : "Your"} usual shirt or top size`} value={p.topSize} options={TOP_SIZES} onPick={(topSize) => set({ topSize })} />
      <Sizes label="Usual trouser size" hint="Waist, in inches" value={p.trouserSize} options={TROUSER_SIZES} onPick={(trouserSize) => set({ trouserSize })} />
      <Sizes label="Shoe size" hint={`UK. This store has ${chart.shoes[0]} to ${chart.shoes[1]}`} value={p.shoeUk} options={SHOE_SIZES} onPick={(shoeUk) => set({ shoeUk })} />
      <Label>How should clothes fit?</Label>
      <div className="grid grid-cols-3 gap-2">
        {FITS.map((f) => (
          <Choice key={f.id} on={p.fit === f.id} onClick={() => set({ fit: p.fit === f.id ? null : f.id })}>
            <span className="block">{f.label}</span>
            <span className={`block text-[12px] ${p.fit === f.id ? "text-paper/75" : "text-stone"}`}>{f.note}</span>
          </Choice>
        ))}
      </div>
      <Label hint={p.heightCm ? `${p.heightCm} cm · ${ftIn(p.heightCm)}` : "Optional"}>Height</Label>
      <div className="flex items-center gap-3">
        <input
          type="range" min={145} max={205} value={p.heightCm ?? 170}
          onChange={(e) => set({ heightCm: Number(e.target.value) })}
          className={`h-8 w-full accent-ink ${p.heightCm ? "" : "opacity-50"}`}
          aria-label="Height in centimetres" aria-valuetext={p.heightCm ? `${p.heightCm} centimetres` : "Not given"}
        />
        {p.heightCm && (
          <button type="button" onClick={() => set({ heightCm: null })} className="min-h-11 shrink-0 text-[13px] underline underline-offset-4">
            Clear
          </button>
        )}
      </div>
      <details className="group mt-6 border-y border-line py-3" open={given > 0}>
        <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between text-[14px]">
          Add exact measurements
          <span className="text-[12px] text-stone">{given ? `${given} added` : "Optional"}</span>
        </summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {MEASURES.map((m) => <Inches key={m.id} label={m.label} how={m.how} range={m.range} value={p.body[m.id]} onChange={(n) => set({ body: { ...p.body, [m.id]: n } })} />)}
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-stone">Chest and waist are used before your usual size when you give them. Hips and inseam are kept for product size guides that need them.</p>
      </details>
      <div className="mt-6 bg-linen px-4 py-4" aria-live="polite">
        <p className="text-[12px] text-stone">At {merchant.name}, that suggests</p>
        <p className="mt-1 text-[18px]"><span className="inline-block first-letter:uppercase">{line || "nothing yet"}</span></p>
        <p className="mt-1 text-[12px] leading-relaxed text-stone">{line ? SIZE_NOTE : <>Without sizes, <AssistantName /> shows everything in stock and you choose the size on each piece.</>}</p>
        {gap && <p className="mt-2 text-[13px] text-alert">{gap}</p>}
      </div>
    </>
  );
}

function Inches({ label, how, range, value, onChange }: { label: string; how: string; range: [number, number]; value?: number; onChange: (n: number | undefined) => void }) {
  const [text, setText] = useState(value ? String(value) : "");
  const n = Number(text);
  const wrong = text !== "" && !(n >= range[0] && n <= range[1]);
  return (
    <label className="block text-[13px]">
      {label} <span className="text-stone">in inches</span>
      <input
        inputMode="decimal" value={text} aria-invalid={wrong}
        onChange={(e) => {
          const next = e.target.value.replace(/[^\d.]/g, "").slice(0, 5);
          setText(next);
          const v = Number(next);
          onChange(next && v >= range[0] && v <= range[1] ? v : undefined);
        }}
        className={`mt-1 w-full border bg-white px-3 py-2.5 text-[16px] tabular-nums outline-none focus:border-ink ${wrong ? "border-alert" : "border-edge"}`}
      />
      <span className={`mt-1 block text-[12px] ${wrong ? "text-alert" : "text-stone"}`}>{wrong ? `Use a number from ${range[0]} to ${range[1]}` : how}</span>
    </label>
  );
}

/** What the figure, a photo preview and a size suggestion each do and don't tell you. */
export function ThreeThings() {
  return (
    <details className="mt-5 text-[13px] leading-relaxed text-graphite">
      <summary className="flex min-h-10 cursor-pointer items-center underline decoration-line underline-offset-4">Figure, photo preview or size: what&apos;s the difference?</summary>
      <dl className="mt-2 space-y-2">
        <div><dt className="inline font-medium text-ink">Your figure </dt><dd className="inline">is an approximate drawing. It shows how pieces look together, not how they fit.</dd></div>
        <div><dt className="inline font-medium text-ink">Photo preview </dt><dd className="inline">is a made-up picture of a look on your own photo. It&apos;s for the overall impression only.</dd></div>
        <div><dt className="inline font-medium text-ink">Size suggestion </dt><dd className="inline">compares what you told us with this store&apos;s size chart. It&apos;s an estimate, not a promise.</dd></div>
      </dl>
    </details>
  );
}

function StyleCard({ style, on, onClick }: { style: (typeof STYLE_CHOICES)[number]; on: boolean; onClick: () => void }) {
  const { merchant } = useStore();
  const pics = (merchant.muse.stylePics[style.id] ?? []).map((id) => getProduct(id)).filter((x) => !!x);
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`overflow-hidden border text-left transition ${on ? "border-ink ring-1 ring-ink" : "border-edge hover:border-ink"}`}>
      <div className="grid aspect-[4/3] grid-cols-[1.6fr_1fr] gap-px bg-line">
        <div className="relative row-span-2 bg-studio">{pics[0] && <ProductImage product={pics[0]} sizes="150px" />}</div>
        {pics.slice(1, 3).map((x) => (
          <div key={x.id} className="relative bg-studio"><ProductImage product={x} sizes="90px" /></div>
        ))}
      </div>
      <div className={`px-3 py-2 ${on ? "bg-ink text-paper" : "bg-white"}`}>
        <p className="text-[14px]">{style.label}</p>
        <p className={`text-[12px] ${on ? "text-paper/75" : "text-stone"}`}>{style.note}</p>
      </div>
    </button>
  );
}

/** Styles this store has something to show for. */
export const useStyleChoices = () => {
  const { merchant } = useStore();
  return STYLE_CHOICES.filter((c) => merchant.muse.stylePics[c.id]);
};

export function StyleFields({ p, set }: Props) {
  const { merchant } = useStore();
  const [at, setAt] = useState<Occasion | null>(null);
  const styles = useStyleChoices();
  const chosen = at ? (p.stylesFor[at] ?? []) : p.styles;
  const pick = (id: Style) => {
    const next = toggle(chosen, id);
    if (at) set({ stylesFor: { ...p.stylesFor, [at]: next } });
    else set({ styles: next, dislikes: p.dislikes.filter((d) => d !== id) });
  };
  const tabs = feedOccasions(merchant);
  return (
    <>
      <div className="no-scrollbar -mx-1 mb-3 mt-5 flex gap-1 overflow-x-auto px-1" role="group" aria-label="Which occasion these styles are for">
        {[{ id: null, label: "Most of the time" }, ...tabs].map((t) => {
          const n = t.id ? (p.stylesFor[t.id]?.length ?? 0) : p.styles.length;
          return (
            <button key={t.label} type="button" aria-pressed={at === t.id} onClick={() => setAt(t.id)} className={`min-h-10 shrink-0 rounded-full px-3.5 text-[13px] transition ${at === t.id ? "bg-night text-paper" : "text-graphite hover:bg-linen"}`}>
              {t.label}{n ? ` (${n})` : ""}
            </button>
          );
        })}
      </div>
      <p className="mb-3 text-[13px] text-stone">
        {at ? (chosen.length ? "Used for this occasion instead of your usual styles." : "Nothing picked, so your usual styles apply here.") : "Pick as many as you like."}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {styles.map((s) => <StyleCard key={s.id} style={s} on={chosen.includes(s.id)} onClick={() => pick(s.id)} />)}
      </div>
    </>
  );
}

function ColourChips({ colours, on, onPick, bad }: { colours: string[]; on: string[]; onPick: (c: string) => void; bad?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {colours.map((c) => {
        const picked = on.includes(c);
        return (
          <button key={c} type="button" aria-pressed={picked} onClick={() => onPick(c)} className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] capitalize transition ${picked ? (bad ? "border-alert text-alert line-through" : "border-ink bg-ink text-paper") : "border-edge bg-white/60 hover:border-ink"}`}>
            <Swatch colour={c} /> {c}
          </button>
        );
      })}
    </div>
  );
}

export function ColourFields({ p, set }: Props) {
  const { merchant } = useStore();
  const colours = [...new Set(merchant.products.map((x) => x.colour))].sort();
  const like = (c: string) => set({ likeColours: toggle(p.likeColours, c), avoidColours: p.avoidColours.filter((x) => x !== c) });
  const avoid = (c: string) => set({ avoidColours: toggle(p.avoidColours, c), likeColours: p.likeColours.filter((x) => x !== c) });
  const ideas = p.skinTone ? COLOUR_IDEAS[p.skinTone].filter((c) => colours.includes(c)) : [];
  return (
    <>
      <Label hint="Pick any">Colours you like wearing</Label>
      <ColourChips colours={colours} on={p.likeColours} onPick={like} />
      <Label hint="Optional">Colours to leave out</Label>
      <ColourChips colours={colours.filter((c) => !p.likeColours.includes(c))} on={p.avoidColours} onPick={avoid} bad />
      <Label hint="Optional">Skin tone</Label>
      <div className="grid grid-cols-4 gap-2">
        {SKIN_TONES.map((t) => (
          <button key={t.id} type="button" aria-pressed={p.skinTone === t.id} onClick={() => set({ skinTone: p.skinTone === t.id ? null : t.id })} className={`flex flex-col items-center gap-2 border px-1 py-3 text-[12px] transition sm:text-[13px] ${p.skinTone === t.id ? "border-ink bg-white" : "border-edge bg-white/60 hover:border-ink"}`}>
            <span className={`h-9 w-9 rounded-full ring-2 ${p.skinTone === t.id ? "ring-ink" : "ring-transparent"}`} style={{ background: t.swatch }} />
            {t.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-stone">Draws your figure and offers a few colours to try. It never decides what you&apos;re shown.</p>
      {ideas.length > 0 && (
        <div className="animate-fade mt-4">
          <p className="mb-2 text-[13px] text-graphite">A few to try. Tap one to add it to your colours.</p>
          <ColourChips colours={ideas} on={p.likeColours} onPick={like} />
        </div>
      )}
    </>
  );
}

export function CategoryFields({ p, set }: Props) {
  const { merchant } = useStore();
  const styles = useStyleChoices().filter((s) => !p.styles.includes(s.id));
  const categories = [...new Set(merchant.products.map((x) => x.category))].sort();
  const chip = (on: boolean, bad = false) => `min-h-10 rounded-full border px-4 text-[13px] transition ${on ? (bad ? "border-alert text-alert line-through" : "border-ink bg-ink text-paper") : "border-edge bg-white/60 hover:border-ink"}`;
  return (
    <>
      <Label hint="Optional">Favourite categories</Label>
      <div className="flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <button key={c} type="button" aria-pressed={p.categories.includes(c)} onClick={() => set({ categories: toggle(p.categories, c) })} className={chip(p.categories.includes(c))}>{c}</button>
        ))}
      </div>
      <Label hint="Optional">Styles you don&apos;t enjoy</Label>
      <div className="flex flex-wrap gap-1.5">
        {styles.map((s) => (
          <button key={s.id} type="button" aria-pressed={p.dislikes.includes(s.id)} onClick={() => set({ dislikes: toggle(p.dislikes, s.id) })} className={chip(p.dislikes.includes(s.id), true)}>{s.label}</button>
        ))}
      </div>
    </>
  );
}
