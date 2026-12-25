import { products } from "@/lib/catalogue";
import { CategoryRail, CollectionGrid, FestiveEdit, ForYouBand, HeroLook, HeroPrompt, MuseCta } from "@/components/storefront/storefront-parts";

export default function Home() {
  return (
    <>

      <main id="top">
        <section className="mx-auto max-w-[1440px] px-4 pb-16 pt-12 sm:px-8 sm:pt-16 lg:pb-24">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
            <div>
              <p className="eyebrow text-clay">The winter edit · 2026</p>
              <h1 className="mt-5 font-display text-[clamp(3.2rem,7.4vw,6.6rem)] leading-[0.95] tracking-[-0.01em]">
                Dress for where
                <br />
                <em className="text-clay">you&apos;re going.</em>
              </h1>
              <p className="mt-6 max-w-md text-[16px] leading-relaxed text-graphite">
                Tell Muse, our personal stylist, a little about you and where you&apos;re going. It builds complete looks from the collection, in your size and within your budget.
              </p>
              <HeroPrompt />
            </div>
            <HeroLook />
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-px text-[12px] text-graphite sm:grid-cols-4">
            {[`${products.filter((p) => p.active).length} pieces, built to mix`, "Sizes S–XXL · waist 30–38", "Free delivery above ₹2,999", "Pay securely with Razorpay"].map((t) => (
              <p key={t} className="px-4 py-4 text-center tracking-[0.04em] sm:px-8">
                {t}
              </p>
            ))}
          </div>
        </section>

        <section className="border-t border-line mx-auto max-w-[1440px] px-4 py-14 sm:px-8 sm:py-20">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="font-display text-[40px] leading-none sm:text-[52px]">Shop by category</h2>
          </div>
          <CategoryRail />
        </section>

        <ForYouBand />

        <section id="collection" className="scroll-mt-10 bg-linen px-4 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-[1392px]">
            <p className="eyebrow text-stone">The collection</p>
            <h2 className="mb-8 mt-3 font-display text-[40px] leading-none sm:text-[52px]">Considered pieces, built to mix.</h2>
            <CollectionGrid />
          </div>
        </section>

        <section className="on-dark bg-[#23211d] px-6 py-20 text-paper sm:py-24">
          <div className="mx-auto max-w-[1392px]">
            <FestiveEdit />
          </div>
        </section>

        <section className="on-dark bg-ink px-6 py-20 text-paper sm:py-28">
          <div className="mx-auto grid max-w-[1200px] gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <p className="eyebrow text-[#c8b79c]">Introducing Muse</p>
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
                ["Looks in your size", "Complete looks that are in stock in your size. Swap, try on and add it all in one go."],
              ].map(([t, d], i) => (
                <li key={t} className="bg-ink p-6">
                  <p className="font-display text-[32px] text-[#c8b79c]">0{i + 1}</p>
                  <p className="mt-3 text-[16px]">{t}</p>
                  <p className="mt-2 text-[14px] leading-relaxed text-paper/65">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

    </>
  );
}
