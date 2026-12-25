"use client";
// After the profile: the occasion, what to wear and the budget, in taps. It becomes one plain-language brief.
import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { useShop } from "@/components/shop/shop-provider";
import { getProduct } from "@/lib/catalogue";
import { inr } from "@/lib/explain";
import { profileLine } from "@/lib/profile";

const OCCASION_TILES = [
  { id: "engagement", label: "Engagement or wedding", phrase: "A friend's engagement or wedding", pic: "UT-BZ-06" },
  { id: "festive", label: "Sangeet or festive", phrase: "A sangeet or festive function", pic: "UT-KU-05" },
  { id: "office", label: "Office or client meeting", phrase: "An office day with a client meeting", pic: "UT-SH-01" },
  { id: "date", label: "Dinner date", phrase: "A dinner date", pic: "UT-SH-11" },
  { id: "casual", label: "Weekend", phrase: "A relaxed weekend", pic: "UT-PO-03" },
] as const;

const WEAR = [
  { label: "Anything", phrase: "A full look" },
  { label: "Traditional", phrase: "A traditional look" },
  { label: "Contemporary", phrase: "A contemporary look" },
  { label: "Fusion", phrase: "A fusion look" },
  { label: "Kurta", phrase: "A kurta look" },
  { label: "Shirt", phrase: "A shirt look" },
  { label: "Polo", phrase: "A polo look" },
  { label: "With a blazer", phrase: "A full look with a blazer" },
];

const BUDGETS = [3000, 5000, 8000, 12000];

export function MuseStart({ onSend }: { onSend: (message: string) => void }) {
  const shop = useShop();
  const profile = shop.profile!;
  const [occasion, setOccasion] = useState<string | null>(null);
  const [wear, setWear] = useState(0);
  const [budget, setBudget] = useState<number | null>(5000);
  const [extra, setExtra] = useState("");
  const tile = OCCASION_TILES.find((o) => o.id === occasion);
  const them = profile.forWhom === "someone";

  const go = () => {
    if (!tile) return;
    const parts = [tile.phrase, WEAR[wear].phrase, budget ? `Under ${inr(budget)}` : "No fixed budget", extra.trim()].filter(Boolean);
    onSend(parts.join(". ") + (extra.trim() ? "" : "."));
  };

  return (
    <div className="animate-fade pt-6">
      <div className="flex items-center justify-between gap-3 border border-line bg-white/70 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[12px] text-stone">{them ? `Styling ${profile.name || "them"}` : `Styling ${profile.name || "you"}`}</p>
          <p className="truncate text-[13px]">{profileLine(profile)}</p>
        </div>
        <button type="button" onClick={shop.editProfile} className="shrink-0 text-[12px] text-clay underline underline-offset-4">
          Edit profile
        </button>
      </div>

      <h3 className="mt-7 font-display text-[40px] leading-[1.02]">
        {profile.name && !them ? `${profile.name}, what` : "What"} are we dressing {them ? "them" : "you"} for?
      </h3>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {OCCASION_TILES.map((o) => {
          const pic = getProduct(o.pic);
          const on = occasion === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => setOccasion(o.id)}
              className={`overflow-hidden border text-left transition ${on ? "border-ink ring-1 ring-ink" : "border-edge hover:border-ink"}`}
            >
              <div className="relative aspect-[4/3] bg-studio">{pic && <ProductImage product={pic} sizes="170px" />}</div>
              <p className={`px-3 py-2.5 text-[13px] ${on ? "bg-ink text-paper" : "bg-white"}`}>{o.label}</p>
            </button>
          );
        })}
      </div>

      <p className="mb-2.5 mt-7 text-[13px] tracking-[0.08em] uppercase">What to wear</p>
      <div className="flex flex-wrap gap-1.5">
        {WEAR.map((w, i) => (
          <button
            key={w.label}
            type="button"
            aria-pressed={wear === i}
            onClick={() => setWear(i)}
            className={`rounded-full border px-4 py-2 text-[13px] transition ${wear === i ? "border-ink bg-ink text-paper" : "border-edge bg-white/60 hover:border-ink"}`}
          >
            {w.label}
          </button>
        ))}
      </div>

      <p className="mb-2.5 mt-7 text-[13px] tracking-[0.08em] uppercase">Budget for the whole look</p>
      <div className="flex flex-wrap gap-1.5">
        {BUDGETS.map((b) => (
          <button
            key={b}
            type="button"
            aria-pressed={budget === b}
            onClick={() => setBudget(b)}
            className={`rounded-full border px-4 py-2 text-[13px] tabular-nums transition ${budget === b ? "border-ink bg-ink text-paper" : "border-edge bg-white/60 hover:border-ink"}`}
          >
            Under {inr(b)}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={budget === null}
          onClick={() => setBudget(null)}
          className={`rounded-full border px-4 py-2 text-[13px] transition ${budget === null ? "border-ink bg-ink text-paper" : "border-edge bg-white/60 hover:border-ink"}`}
        >
          No limit
        </button>
      </div>

      <p className="mb-2.5 mt-7 flex justify-between text-[13px] tracking-[0.08em] uppercase">
        Anything else? <span className="normal-case tracking-normal text-stone">Optional</span>
      </p>
      <input
        value={extra}
        onChange={(e) => setExtra(e.target.value.slice(0, 160))}
        placeholder="e.g. I like ivory and sage, nothing too shiny"
        className="w-full border border-edge bg-white px-4 py-3 text-[16px] outline-none focus:border-ink"
      />

      <button
        type="button"
        disabled={!tile}
        onClick={go}
        className="mt-6 w-full bg-ink py-4 text-[13px] tracking-[0.12em] text-paper uppercase transition hover:bg-graphite disabled:opacity-35"
      >
        {tile ? "Show my looks" : "Pick an occasion"}
      </button>
      <p className="mt-4 text-[12px] leading-relaxed text-stone">Or type it in your own words below. Muse only suggests pieces in stock in your sizes, at catalogue prices.</p>
    </div>
  );
}
