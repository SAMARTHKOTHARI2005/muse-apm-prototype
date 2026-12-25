// A merchant's home page, laid out from their settings.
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

      <section className="on-dark bg-ink px-6 py-20 text-paper sm:py-28">
        <div className="mx-auto grid max-w-[1200px] gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="eyebrow text-gilt">Introducing Muse</p>
            <h2 className="mt-5 font-display text-[52px] leading-[0.98] sm:text-[68px]">
              A stylist who knows
              <br />
              <em>everything in stock.</em>
            </h2>
            <MuseCta label="Start with Muse" className="mt-9 bg-paper px-7 py-4 text-[12px] tracking-[0.12em] text-ink uppercase transition hover:bg-sand" />
          </div>
          <ol className="grid gap-px overflow-hidden bg-paper/15 sm:grid-cols-3">
            {[
              ["Tell Muse about you", "Height, weight, fit, skin tone and the styles you like. Once, in under a minute."],
              ["Pick the moment", "The occasion, what you want to wear and your budget. Or just say it in your words."],
              ["Looks in your size", "Complete looks in stock in your size, on a figure like yours. Swap anything and add it all in one go."],
            ].map(([t, d], i) => (
              <li key={t} className="bg-ink p-6">
                <p className="font-display text-[32px] text-gilt">0{i + 1}</p>
                <p className="mt-3 text-[16px]">{t}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-paper/70">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}
