"use client";
// The whole style profile on one page: what they told us, what Muse noticed, saved looks, and everything stored about them.
import { AssistantName } from "@/components/muse/assistant-name";
import { AssistantMark } from "@/components/muse/assistant-mark";
import Link from "next/link";
import { useState } from "react";
import { Figure } from "@/components/avatar/figure";
import { roomHref } from "@/components/avatar/figure-sheet";
import { LookBoard } from "@/components/muse/look-card";
import { useShop } from "@/components/shop/shop-provider";
import { useStore } from "@/components/shop/store-context";
import { CheckIcon } from "@/components/ui/icons";
import { getProduct, totalFor } from "@/lib/catalogue";
import { useLocal } from "@/lib/client/local-store";
import { inr } from "@/lib/explain";
import { BLANK_PROFILE, profileLine, profileParts, type StyleProfile } from "@/lib/profile";
import type { LookView } from "@/lib/types";
import { AboutFields, CategoryFields, ColourFields, SizeFields, StyleFields, ThreeThings } from "./fields";

interface SavedLook {
  key: string;
  heading: string;
  look: LookView;
}
const NO_LOOKS: SavedLook[] = [];

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-line py-10 first:border-0 first:pt-0">
      <h2 className="font-display text-[32px] leading-tight">{title}</h2>
      {note && <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-graphite">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function ProfilePage() {
  const { merchant, keys, at, settings, assistant } = useStore();
  const shop = useShop();
  const p = shop.profile ?? BLANK_PROFILE;
  const set = (patch: Partial<StyleProfile>) => shop.saveProfile({ ...p, ...patch }, true);
  const [saved, setSaved] = useLocal<SavedLook[]>(keys.saved, NO_LOOKS);
  const [confirming, setConfirming] = useState(false);
  const parts = profileParts(p);
  const looks = saved.filter((s) => s.look?.ids?.every((id) => getProduct(id)));

  const erase = () => {
    for (const k of [keys.profile, keys.taste, keys.chat, keys.events, keys.saved, keys.skipped, keys.recent, keys.room, keys.photo]) window.localStorage.removeItem(k);
    window.location.reload();
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-10 sm:px-8 sm:py-14">
      <div className="grid gap-10 lg:grid-cols-[320px_1fr] lg:gap-16">
        <aside className="lg:sticky lg:top-[calc(96px+var(--demo-bar))] lg:self-start">
          <h1 className="font-display text-[44px] leading-none sm:text-[52px]">{p.name ? `${p.name}'s style` : "Your style"}</h1>
          <p className="mt-3 text-[14px] text-graphite">{shop.profile ? profileLine(p, merchant.sizing) : "Nothing here yet. Add as much or as little as you like."}</p>
          <div className="mt-5 grid grid-cols-[120px_1fr] gap-4 lg:grid-cols-1">
            <Figure ids={merchant.muse.starter} profile={p} controls={false} className="h-[200px] lg:h-[340px]" />
            <div>
              <ul className="space-y-1 text-[14px]">
                {parts.map((x) => (
                  <li key={x.id}>
                    <a href={`#${x.id}`} className="flex min-h-9 items-center gap-2 underline-offset-4 hover:underline">
                      <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${x.done ? "border-moss bg-moss text-paper" : "border-edge"}`}>{x.done && <CheckIcon size={12} />}</span>
                      {x.label}
                    </a>
                  </li>
                ))}
              </ul>
              {settings.tryOn && <Link href={at("/dressing-room")} className="mt-3 inline-block text-[13px] text-clay underline underline-offset-4">Change how the figure looks</Link>}
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <Section id="about" title="What you shop for"><AboutFields p={p} set={set} /></Section>
          <Section id="sizes" title="Sizes and fit" note="Used to pick sizes from this store's own chart. Add what you know."><SizeFields p={p} set={set} /><ThreeThings /></Section>
          <Section id="style" title="Your style"><StyleFields p={p} set={set} /><div className="mt-8"><CategoryFields p={p} set={set} /></div></Section>
          <Section id="colours" title="Colours"><ColourFields p={p} set={set} /></Section>

          <Section id="noticed" title={`What ${assistant} has noticed`} note="Worked out from pieces you added, saved or swapped here. These are guesses, kept apart from what you told us. One swap never counts against a style.">
            <div className="muse rounded-2xl bg-linen p-5 text-ink">
              {shop.taste.found.length === 0 ? (
                <p className="flex items-center gap-3 text-[14px] text-graphite"><AssistantMark size={26} /> Nothing yet. It takes a few choices before a pattern means anything.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {shop.taste.found.map((f) => (
                    <li key={f.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0">
                      <div className="mr-auto">
                        <p className="text-[15px]">{f.text}</p>
                        <p className="text-[13px] text-stone">{f.because}</p>
                      </div>
                      <button type="button" onClick={() => shop.taste.accept(f)} className="min-h-10 bg-ink px-4 text-[13px] text-paper hover:bg-graphite">{f.kind === "avoid" ? "Leave it out" : "Add to my profile"}</button>
                      <button type="button" onClick={() => shop.taste.dismiss(f)} className="min-h-10 px-2 text-[13px] underline underline-offset-4">Not right</button>
                    </li>
                  ))}
                </ul>
              )}
              <label className="mt-4 flex items-start gap-3 border-t border-line pt-4 text-[14px]">
                <input type="checkbox" checked={shop.taste.use} onChange={(e) => shop.taste.allow(e.target.checked)} className="mt-0.5 h-5 w-5 accent-clay" />
                <span>Let these gently shape my suggestions<span className="block text-[13px] text-stone">Off unless you turn it on. Colours and categories you often choose rank slightly higher. Nothing is ever hidden because of a guess.</span></span>
              </label>
            </div>
          </Section>

          <Section id="saved" title="Saved looks">
            {looks.length === 0 ? (
              <p className="text-[14px] text-graphite">
                No saved looks yet. Tap the heart on any look <AssistantName /> makes, or in{" "}
                <Link href={at("/for-you")} className="text-clay underline underline-offset-4">your feed</Link>.
              </p>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2">
                {looks.map((s) => (
                  <article key={s.key}>
                    <Link href={roomHref(s.look.ids)} aria-label={`Open ${s.look.title} in the dressing room`}><LookBoard items={s.look.ids.map((id) => getProduct(id)!)} /></Link>
                    <div className="mt-2 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[15px]">{s.look.title}</p>
                        <p className="text-[13px] text-stone">{s.heading} · <span className="tabular-nums">{inr(totalFor(s.look.ids))}</span></p>
                      </div>
                      <button type="button" onClick={() => setSaved(saved.filter((x) => x.key !== s.key))} className="min-h-9 text-[13px] underline underline-offset-4">Remove</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </Section>

          <Section id="data" title="Your data" note={`Your profile, chat and saved looks are kept in this browser only. ${merchant.name} keeps styling history for ${shop.retentionDays} days, then it is removed. Measurements, sizes and skin tone are never sent to an AI model.`}>
            {confirming ? (
              <div className="flex flex-wrap items-center gap-3 text-[14px]" role="alert">
                <span className="w-full">This deletes your profile, chat, saved looks and history at {merchant.name}. Your bag stays. It can&apos;t be undone.</span>
                <button type="button" onClick={erase} className="min-h-11 bg-alert px-5 text-paper">Delete everything</button>
                <button type="button" onClick={() => setConfirming(false)} className="min-h-11 px-3 underline underline-offset-4">Keep it</button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className="min-h-11 border border-alert px-5 text-[14px] text-alert hover:bg-alert hover:text-paper">Delete my profile and history</button>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
