"use client";
// A personal feed of complete looks, Glance-style: save what you love, skip what you don't, shop or try on any look.
import { useStore } from "@/components/shop/store-context";
import { useMemo, useState } from "react";
import { LookCard } from "@/components/muse/look-card";
import { useShop } from "@/components/shop/shop-provider";
import { useLocal } from "@/lib/client/local-store";
import { inr } from "@/lib/explain";
import { buildFeed, feedBrief, feedOccasions, type FeedItem } from "@/lib/feed";
import { profileLine } from "@/lib/profile";
import type { LookView, Occasion } from "@/lib/types";
import { CloseIcon, HeartIcon } from "@/components/ui/icons";

interface Saved {
  key: string;
  occasion: Occasion;
  heading: string;
  look: LookView;
}

const NO_SAVED: Saved[] = [];
const NO_SKIPS: string[] = [];

export function ForYouFeed() {
  const { merchant, keys, log } = useStore();
  const budgets = merchant.muse.budgets.slice(0, 3).map((b) => b + merchant.muse.budgets[0] / 3);
  const shop = useShop();
  const profile = shop.profile;
  const [saved, setSaved] = useLocal<Saved[]>(keys.saved, NO_SAVED);
  const [skipped, setSkipped] = useLocal<string[]>(keys.skipped, NO_SKIPS);
  const [budget, setBudget] = useState<number | null>(budgets[1]);
  const [only, setOnly] = useState<Occasion | "saved" | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [changed, setChanged] = useState<Record<string, LookView>>({});

  const feed = useMemo(
    () => (profile ? buildFeed(merchant, profile, budget, skipped, only && only !== "saved" ? only : undefined) : []),
    [merchant, profile, budget, skipped, only],
  );

  if (!profile)
    return (
      <section className="mx-auto flex max-w-[720px] flex-col items-center px-6 py-24 text-center">
        <p className="eyebrow text-clay">For you</p>
        <h1 className="mt-4 font-display text-[52px] leading-[0.98] sm:text-[68px]">
          A feed of looks,
          <br />
          <em>made for you.</em>
        </h1>
        <p className="mt-5 max-w-md text-[16px] leading-relaxed text-graphite">
          Tell Muse your size, fit, colouring and style once. Your feed fills with complete looks for every occasion, all in stock in your size.
        </p>
        <button type="button" onClick={shop.editProfile} className="mt-8 bg-ink px-8 py-4 text-[12px] tracking-[0.14em] text-paper uppercase transition hover:bg-graphite">
          Build my style profile
        </button>
        <p className="mt-4 text-[12px] text-stone">Under a minute. Stays on this device.</p>
      </section>
    );

  const isSaved = (key: string) => saved.some((s) => s.key === key);
  const toggleSave = (item: FeedItem, look: LookView) => {
    if (isSaved(item.key)) setSaved(saved.filter((s) => s.key !== item.key));
    else {
      setSaved([{ key: item.key, occasion: item.occasion, heading: item.heading, look }, ...saved].slice(0, 40));
      log("look_saved", { ids: look.ids, occasion: item.occasion });
    }
  };
  const skip = (item: FeedItem) => {
    setHidden((h) => [...h, item.key]);
    setSkipped([...new Set([...skipped, item.look.ids[0]])].slice(-30));
    log("look_skipped", { ids: item.look.ids, occasion: item.occasion });
  };
  const addLook = (skus: string[], look: LookView) => {
    const refused = shop.add(skus);
    log("add_look", { ids: look.ids, skus, from: "feed" });
    shop.notify(refused.length ? "Some sizes just sold out and weren't added." : `Added ${skus.length} pieces to your bag.`, look.ids);
  };
  const tryOn = (look: LookView) => {
    log("try_on", { ids: look.ids });
    shop.openTryOn(look);
  };

  const items: FeedItem[] =
    only === "saved"
      ? saved.map((s) => ({ ...s, brief: feedBrief(merchant, s.occasion, null, profile, []), tags: ["Saved"] }))
      : feed.filter((f) => !hidden.includes(f.key));

  const chip = (on: boolean) => `shrink-0 rounded-full border px-4 py-2 text-[13px] transition ${on ? "border-ink bg-ink text-paper" : "border-line bg-paper hover:border-ink"}`;

  return (
    <div>
      <section className="border-b border-line bg-paper px-4 pb-6 pt-10 sm:px-8">
        <div className="mx-auto max-w-[1100px]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-clay">For you</p>
              <h1 className="mt-3 font-display text-[44px] leading-none sm:text-[60px]">
                {profile.forWhom === "someone" ? `Looks for ${profile.name || "them"}.` : profile.name ? `Picked for ${profile.name}.` : "Picked for you."}
              </h1>
              <p className="mt-3 text-[14px] text-graphite">
                {profileLine(profile, merchant.sizing)} ·{" "}
                <button type="button" onClick={shop.editProfile} className="text-clay underline underline-offset-4">
                  Edit profile
                </button>
              </p>
            </div>
            <button type="button" onClick={() => shop.openMuse()} className="border border-ink px-5 py-3 text-[12px] tracking-[0.12em] uppercase transition hover:bg-ink hover:text-paper">
              Ask Muse for something specific
            </button>
          </div>

          <div className="no-scrollbar -mx-4 mt-7 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <button type="button" onClick={() => setOnly(null)} className={chip(only === null)}>
              Everything
            </button>
            {feedOccasions(merchant).map((o) => (
              <button key={o.id} type="button" onClick={() => setOnly(o.id)} className={chip(only === o.id)}>
                {o.label}
              </button>
            ))}
            <button type="button" onClick={() => setOnly("saved")} className={chip(only === "saved")}>
              <span className="inline-flex items-center gap-1.5"><HeartIcon size={14} filled /> Saved ({saved.length})</span>
            </button>
          </div>
          {only !== "saved" && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px]">
              <span className="mr-1 text-stone">Budget per look</span>
              {budgets.map((b) => (
                <button key={b} type="button" onClick={() => setBudget(b)} className={`rounded-full px-3 py-1 tabular-nums ${budget === b ? "bg-sand text-ink" : "text-graphite hover:bg-sand/60"}`}>
                  Under {inr(b)}
                </button>
              ))}
              <button type="button" onClick={() => setBudget(null)} className={`rounded-full px-3 py-1 ${budget === null ? "bg-sand text-ink" : "text-graphite hover:bg-sand/60"}`}>
                Any
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-[1100px] px-4 py-10 sm:px-8">
        {items.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-display text-[32px]">{only === "saved" ? "Nothing saved yet." : "That's everything for now."}</p>
            <p className="mt-2 text-[14px] text-graphite">
              {only === "saved" ? "Tap the heart on any look to keep it here." : "Try a higher budget, or ask Muse for something specific."}
            </p>
            {skipped.length > 0 && only !== "saved" && (
              <button type="button" onClick={() => { setSkipped([]); setHidden([]); }} className="mt-5 text-[13px] text-clay underline underline-offset-4">
                Bring back looks I skipped
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-x-6 gap-y-12 md:grid-cols-2">
            {items.map((item, i) => {
              const look = changed[item.key] ?? item.look;
              const on = isSaved(item.key);
              return (
                <div key={item.key} className="animate-rise min-w-0" style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="eyebrow text-clay">{item.heading}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {item.tags.map((t) => (
                          <span key={t} className="bg-paper px-2 py-0.5 text-[12px] text-graphite">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      {only !== "saved" && (
                        <button type="button" onClick={() => skip(item)} aria-label="Not for me" title="Not for me" className="flex h-11 w-11 items-center justify-center rounded-full border border-edge bg-paper transition hover:border-ink hover:bg-white">
                          <CloseIcon size={18} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleSave(item, look)}
                        aria-pressed={on}
                        aria-label={on ? "Remove from saved" : "Save look"}
                        className={`flex h-11 w-11 items-center justify-center rounded-full border transition active:scale-95 ${on ? "border-alert bg-alert text-paper" : "border-edge bg-paper hover:border-ink hover:bg-white"}`}
                      >
                        <HeartIcon size={19} filled={on} />
                      </button>
                    </div>
                  </div>
                  <LookCard look={look} index={i % 3} brief={item.brief} onChange={(next) => setChanged((c) => ({ ...c, [item.key]: next }))} onAdd={addLook} onTryOn={tryOn} />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
