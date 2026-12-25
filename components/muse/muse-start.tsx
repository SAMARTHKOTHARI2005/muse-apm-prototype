"use client";
// The start of a conversation. Typing is the main way in; pictures, examples and tapping through an occasion are shortcuts to the same place.
import { AssistantName } from "@/components/muse/assistant-name";
import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { useStore } from "@/components/shop/store-context";
import { useShop } from "@/components/shop/shop-provider";
import { ArrowRightIcon, CameraIcon } from "@/components/ui/icons";
import { getProduct } from "@/lib/catalogue";
import { inr } from "@/lib/explain";
import { profileLine, profileParts, sellsNote } from "@/lib/profile";

export function MuseStart({ onSend, onPicture }: { onSend: (message: string, complete: boolean) => void; onPicture: () => void }) {
  const { merchant, settings } = useStore();
  const { occasions, wear: choices, budgets } = merchant.muse;
  const shop = useShop();
  const profile = shop.profile;
  const [occasion, setOccasion] = useState<string | null>(null);
  const [wear, setWear] = useState(0);
  const [budget, setBudget] = useState<number | null>(budgets[1]);
  const tile = occasions.find((o) => o.id === occasion);
  const them = profile?.forWhom === "someone";
  const missing = profile ? profileParts(profile).filter((x) => !x.done) : [];
  const note = profile && sellsNote(profile.shopping, merchant.sells, merchant.name);
  const examples = [...(occasions.some((o) => o.id === "office") ? ["I'm going for an office offsite with my colleagues. Suggest something."] : []), ...merchant.store.prompts].slice(0, 4);

  const go = () => tile && onSend([tile.phrase, choices[wear].phrase, budget ? `Under ${inr(budget)}` : "No fixed budget"].join(". ") + ".", true);
  const chip = (on: boolean) => `min-h-10 rounded-full border px-4 text-[13px] tabular-nums transition ${on ? "border-ink bg-ink text-paper" : "border-edge bg-white/60 hover:border-ink"}`;

  return (
    <div className="animate-fade pt-7">
      {merchant.muse.greeting && <p className="mb-3 text-[15px] text-graphite">{merchant.muse.greeting}</p>}
      <h3 className="font-display text-[34px] leading-[1.06] sm:text-[40px]">
        {profile?.name && !them ? `${profile.name}, what` : "What"} are we dressing {them ? profile?.name || "them" : "you"} for?
      </h3>
      <p className="mt-2 text-[15px] leading-relaxed text-graphite">Say it the way you&apos;d tell a friend: where you&apos;re going, who&apos;ll be there, what you like, what you want to spend.</p>

      <ul className="mt-4">
        {examples.map((e) => (
          <li key={e}>
            <button type="button" onClick={() => onSend(e, false)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-none border-b border-line py-2.5 text-left text-[14px] transition hover:text-clay" style={{ borderRadius: 0 }}>
              {e} <ArrowRightIcon size={16} className="shrink-0 text-stone" />
            </button>
          </li>
        ))}
      </ul>
      {settings.uploads && (
        <button type="button" onClick={onPicture} className="mt-4 flex min-h-14 w-full items-center gap-3 bg-linen px-4 py-3 text-left hover:bg-sand">
          <CameraIcon size={22} className="shrink-0" />
          <span className="flex-1"><span className="block text-[14px] font-medium">Show me a look you like</span><span className="block text-[13px] text-graphite">A screenshot or a photo. I&apos;ll find the closest pieces here.</span></span>
          <ArrowRightIcon size={18} />
        </button>
      )}

      <div className="mt-4 border border-line bg-white px-4 py-3" style={{ borderRadius: 12 }}>
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-[14px]">
            {profile ? <><span className="text-stone">{them ? `Styling ${profile.name || "them"}: ` : "Your profile: "}</span>{profileLine(profile, merchant.sizing)}</> : "Add your sizes and tastes, and every look fits you better."}
          </p>
          <button type="button" onClick={() => shop.editProfile(missing[0]?.id ?? "about")} className="min-h-10 shrink-0 text-[13px] text-clay underline underline-offset-4">
            {!profile ? "Add them" : missing.length ? `Add ${missing[0].label.toLowerCase()}` : "Edit"}
          </button>
        </div>
        {!profile && <p className="text-[13px] text-stone">Optional. You can do it any time.</p>}
        {note && <p className="mt-1 text-[13px] leading-relaxed text-graphite">{note}</p>}
      </div>

      <h4 className="mt-9 text-[17px] font-medium">Or tap an occasion</h4>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {occasions.map((o) => {
          const pic = getProduct(o.pic);
          const on = occasion === o.id;
          return (
            <button key={o.id} type="button" aria-pressed={on} onClick={() => setOccasion(on ? null : o.id)} className={`overflow-hidden border text-left transition ${on ? "border-ink ring-1 ring-ink" : "border-edge hover:border-ink"}`}>
              <div className="relative aspect-[4/3] bg-studio">{pic && <ProductImage product={pic} sizes="170px" />}</div>
              <p className={`px-3 py-2.5 text-[13px] ${on ? "bg-ink text-paper" : "bg-white"}`}>{o.label}</p>
            </button>
          );
        })}
      </div>
      {tile && (
        <div className="animate-fade">
          <p className="mb-2.5 mt-6 text-[14px]">What to wear</p>
          <div className="flex flex-wrap gap-1.5">
            {choices.map((w, i) => <button key={w.label} type="button" aria-pressed={wear === i} onClick={() => setWear(i)} className={chip(wear === i)}>{w.label}</button>)}
          </div>
          <p className="mb-2.5 mt-6 text-[14px]">Budget for the whole look</p>
          <div className="flex flex-wrap gap-1.5">
            {budgets.map((b) => <button key={b} type="button" aria-pressed={budget === b} onClick={() => setBudget(b)} className={chip(budget === b)}>Under {inr(b)}</button>)}
            <button type="button" aria-pressed={budget === null} onClick={() => setBudget(null)} className={chip(budget === null)}>No limit</button>
          </div>
          <button type="button" onClick={go} className="mt-6 min-h-12 w-full bg-ink text-[14px] font-medium text-paper transition hover:bg-graphite">Show my looks</button>
        </div>
      )}
      <p className="mt-7 text-[12px] leading-relaxed text-stone"><AssistantName /> only suggests pieces {merchant.name} has in stock, at the prices on their pages.</p>
    </div>
  );
}
