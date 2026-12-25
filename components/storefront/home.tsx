// A merchant's home page, laid out from their settings.
import { PhotoNote } from "@/components/muse/photo-note";
import { MuseMark } from "@/components/muse/muse-mark";
import { CategoryRail, CollectionGrid, FeatureBand, ForYouBand, HeroLook, HeroPrompt, MuseCta } from "@/components/storefront/storefront-parts";
import { inr } from "@/lib/explain";
import type { Merchant } from "@/lib/merchants";

export function StoreHome({ merchant }: { merchant: Merchant }) {
  const { store } = merchant;
  const dark = store.hero.mood === "dark";
  return (
    <main id="top">
      <section className={dark ? "on-dark bg-night text-paper" : ""}>
        <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-12 sm:px-8 sm:pt-16 lg:pb-24">
          <div className={`grid items-center gap-12 lg:gap-16 ${dark ? "lg:grid-cols-[1.05fr_1fr]" : "lg:grid-cols-[1fr_1.05fr]"}`}>
            <div className={dark ? "lg:order-2" : ""}>
              <p className={`eyebrow ${dark ? "text-gilt" : "text-clay"}`}>{store.season}</p>
              <h1 className="mt-5 font-display text-[clamp(3rem,7vw,6.4rem)] leading-[0.95] tracking-[-0.01em]">
                {store.headline[0]}
                <br />
                <em className={dark ? "text-gilt" : "text-clay"}>{store.headline[1]}</em>
              </h1>
              <p className={`mt-6 max-w-md text-[16px] leading-relaxed ${dark ? "text-paper/80" : "text-graphite"}`}>{store.intro}</p>
              <HeroPrompt dark={dark} />
            </div>
            <HeroLook dark={dark} />
          </div>
        </div>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-px text-[12px] text-graphite sm:grid-cols-4">
          {[`${merchant.products.filter((p) => p.active).length} pieces, built to mix`, ...store.facts, `Free delivery above ${inr(merchant.delivery.freeOver)}`, "Pay securely with Razorpay"].map((t) => (
            <p key={t} className="px-4 py-4 text-center tracking-[0.04em] sm:px-8">
              {t}
            </p>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] border-t border-line px-4 py-14 sm:px-8 sm:py-20">
        <h2 className="mb-8 font-display text-[40px] leading-none sm:text-[52px]">Shop by category</h2>
        <CategoryRail />
      </section>

      <ForYouBand />

      <section id="collection" className="scroll-mt-10 bg-linen px-4 py-16 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-[1392px]">
          <p className="eyebrow text-stone">The collection</p>
          <h2 className="mb-8 mt-3 font-display text-[40px] leading-none sm:text-[52px]">{store.collectionTitle}</h2>
          <CollectionGrid />
        </div>
      </section>

      <section className="on-dark bg-night px-6 py-20 text-paper sm:py-24">
        <div className="mx-auto max-w-[1392px]">
          <FeatureBand />
        </div>
      </section>

      <section className="muse on-dark bg-night px-6 py-20 text-paper sm:py-28">
        <div className="mx-auto grid max-w-[1200px] gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="flex items-center gap-3 text-[15px] text-gilt">
              <MuseMark size={44} /> Muse, by Razorpay
            </p>
            <h2 className="mt-5 font-display text-[38px] leading-[1.05] sm:text-[48px]">
              An AI stylist who knows
              <br />
              <em>everything in stock.</em>
            </h2>
            <MuseCta label="Start with Muse" className="mt-9 min-h-12 bg-paper px-7 text-[15px] font-medium text-ink transition hover:bg-sand" />
          </div>
          <div className="grid gap-4">
          <ol className="grid gap-px overflow-hidden rounded-3xl bg-paper/15 sm:grid-cols-3">
            {[
              ["Tell Muse about you", "Height, weight, fit, skin tone and the styles you like. Once, in under a minute."],
              ["Pick the moment", "The occasion, what you want to wear and your budget. Or just say it in your words."],
              ["Looks in your size", "Complete looks in stock in your size, on a figure like yours. Swap anything and add it all in one go."],
            ].map(([t, d], i) => (
              <li key={t} className="bg-night p-6">
                <p className="font-display text-[28px] text-gilt">{i + 1}</p>
                <p className="mt-3 text-[16px]">{t}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-paper/70">{d}</p>
              </li>
            ))}
          </ol>
          <PhotoNote dark />
          </div>
        </div>
      </section>
    </main>
  );
}
