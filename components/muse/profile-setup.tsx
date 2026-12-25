"use client";
// The short version of the style profile, inside Muse. Every question can be skipped, and every answer is saved as it is given.
import { AssistantName } from "@/components/muse/assistant-name";
import Link from "next/link";
import { useState } from "react";
import { Figure } from "@/components/avatar/figure";
import { AboutFields, ColourFields, SizeFields, StyleFields, ThreeThings } from "@/components/profile/fields";
import { useStore } from "@/components/shop/store-context";
import { useShop } from "@/components/shop/shop-provider";
import { CheckIcon } from "@/components/ui/icons";
import { BLANK_PROFILE, profileParts, type StyleProfile } from "@/lib/profile";

export type Step = "about" | "sizes" | "style" | "colours";
const STEPS: { id: Step; tab: string }[] = [
  { id: "about", tab: "Shopping for" },
  { id: "sizes", tab: "Sizes" },
  { id: "style", tab: "Style" },
  { id: "colours", tab: "Colours" },
];

export function ProfileSetup({ onDone }: { onDone?: () => void }) {
  const { merchant, at } = useStore();
  const shop = useShop();
  const p = shop.profile ?? BLANK_PROFILE;
  const [step, setStep] = useState(() => Math.max(0, STEPS.findIndex((s) => s.id === shop.profileStep)));
  const set = (patch: Partial<StyleProfile>) => shop.saveProfile({ ...p, ...patch }, true);
  const done = profileParts(p);
  const them = p.forWhom === "someone";
  const last = step === STEPS.length - 1;
  const at_ = STEPS[step].id;
  const answered = done.find((d) => d.id === at_)!.done;

  const finish = () => {
    if (shop.profile) shop.saveProfile(shop.profile);
    shop.doneEditingProfile();
    onDone?.();
  };

  return (
    <div className="animate-fade flex min-h-0 flex-1 flex-col">
      <nav aria-label="Style profile" className="grid grid-cols-4 gap-1.5 px-5 pt-5 sm:px-7">
        {STEPS.map((s, i) => {
          const ok = done.find((d) => d.id === s.id)!.done;
          return (
            <button key={s.id} type="button" aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)} className={`group min-h-11 text-left text-[12px] sm:text-[13px] ${i === step ? "text-ink" : "text-stone hover:text-ink"}`}>
              <span className={`mb-1.5 block h-[3px] rounded-full transition ${i === step ? "bg-ink" : ok ? "bg-clay" : "bg-line group-hover:bg-edge"}`} />
              <span className="flex items-center gap-1">{s.tab}{ok && <CheckIcon size={13} className="text-clay" />}</span>
            </button>
          );
        })}
      </nav>
      <div key={step} className="min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-5 sm:px-7">{/* keyed, so each step starts at the top */}
        {at_ === "about" && (
          <>
            <h3 className="font-display text-[34px] leading-[1.06] sm:text-[38px]">Tell <AssistantName /> as much as you like.</h3>
            <p className="mb-7 mt-2 text-[14px] leading-relaxed text-graphite">Skip anything. You can start styling now and add the rest later. It stays on this device.</p>
            <AboutFields p={p} set={set} />
          </>
        )}
        {at_ === "sizes" && (
          <>
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-display text-[30px] leading-[1.06] sm:text-[38px]">{them ? "Their sizes." : "Your sizes."}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-graphite">So <AssistantName /> only suggests pieces in stock in {them ? "their" : "your"} size.</p>
                <ThreeThings />
              </div>
              <figure className="w-[128px] shrink-0 sm:w-[170px]">
                <Figure ids={merchant.muse.starter} profile={p} controls={false} className="h-[220px] w-full sm:h-[270px]" />
                <figcaption className="mt-1.5 text-[12px] leading-snug text-stone">Approximate figure, not a fit check</figcaption>
              </figure>
            </div>
            <SizeFields p={p} set={set} />
          </>
        )}
        {at_ === "style" && (
          <>
            <h3 className="font-display text-[34px] leading-[1.06] sm:text-[38px]">{them ? "What do they like to wear?" : "What do you like to wear?"}</h3>
            <StyleFields p={p} set={set} />
          </>
        )}
        {at_ === "colours" && (
          <>
            <h3 className="mb-6 font-display text-[34px] leading-[1.06] sm:text-[38px]">{them ? "Their colours." : "Your colours."}</h3>
            <ColourFields p={p} set={set} />
            <p className="mt-7 border-t border-line pt-4 text-[13px] text-graphite">
              Favourite categories, disliked styles and what <AssistantName /> has noticed are on{" "}
              <Link href={at("/profile")} onClick={shop.close} className="text-clay underline underline-offset-4">your profile page</Link>.
            </p>
          </>
        )}
      </div>

      <div className="flex gap-2 border-t border-line bg-paper px-5 py-4 sm:px-7">
        {step > 0 && (
          <button type="button" onClick={() => setStep((s) => s - 1)} className="min-h-12 border border-edge px-4 text-[14px] hover:border-ink">
            Back
          </button>
        )}
        {!last && (
          <button type="button" onClick={finish} className="min-h-12 border border-edge px-4 text-[14px] hover:border-ink">
            Start styling
          </button>
        )}
        <button type="button" onClick={() => (last ? finish() : setStep((s) => s + 1))} className="min-h-12 flex-1 bg-ink text-[14px] font-medium text-paper transition hover:bg-graphite">
          {last ? "Start styling" : answered ? "Next" : "Skip"}
        </button>
      </div>
    </div>
  );
}
