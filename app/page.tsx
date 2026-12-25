import { ShopDrawer } from "@/components/shop/shop-drawer";
import { products } from "@/lib/catalogue";
import { ShopProvider } from "@/components/shop/shop-provider";
import {
  CategoryRail,
  CollectionGrid,
  FestiveEdit,
  FloatingMuse,
  HeaderActions,
  HeroLook,
  HeroPrompt,
  MuseCta,
  NavLinks,
  PrototypeBar,
} from "@/components/storefront/storefront-parts";

export default function Home() {
  return (
    <ShopProvider>
      <div className="bg-ink px-4 py-2.5 text-center text-[11px] tracking-[0.16em] text-paper uppercase">Free delivery on orders above ₹2,999 · Easy 15-day returns</div>

      <header className="sticky top-0 z-40 border-b border-line bg-paper/92 backdrop-blur-md">
        <div className="mx-auto grid h-[72px] max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-8">
          <nav aria-label="Main" className="hidden gap-7 text-[12px] lg:flex">
            <NavLinks />
          </nav>
          <a href="#top" className="col-start-2 text-center" aria-label="Urban Theory home">
            <span className="block text-[19px] font-medium tracking-[0.28em] sm:text-[22px]">URBAN THEORY</span>
            <span className="block text-[9px] tracking-[0.42em] text-stone">DRESS WITH INTENT</span>
          </a>
          <div className="col-start-3 flex justify-end">
            <HeaderActions />
          </div>
        </div>
      </header>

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
                Tell Muse, our personal stylist, about the occasion. It builds complete looks from the collection, in your size and within your budget, in seconds.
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

        <section id="collection" className="bg-linen px-4 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-[1392px]">
            <p className="eyebrow text-stone">The collection</p>
            <h2 className="mb-8 mt-3 font-display text-[40px] leading-none sm:text-[52px]">Considered pieces, built to mix.</h2>
            <CollectionGrid />
          </div>
        </section>

        <section className="bg-[#23211d] px-6 py-20 text-paper sm:py-24">
          <div className="mx-auto max-w-[1392px]">
            <FestiveEdit />
          </div>
        </section>

        <section className="bg-ink px-6 py-20 text-paper sm:py-28">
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
                ["Say it your way", "“Engagement next week, classy but not too formal, under ₹5,000.” No forms."],
                ["Get complete looks", "Real pieces in your size and budget, with why each look works."],
                ["Swap, try on, buy", "Change any piece, see it on a model, and add the whole look in one go."],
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

      <footer className="px-6 py-10 text-center text-[12px] leading-relaxed text-stone">
        Urban Theory is a fictional brand created to demonstrate Razorpay Muse. Products, prices and stock are demo data.
      </footer>

      <FloatingMuse />
      <PrototypeBar />
      <ShopDrawer />
    </ShopProvider>
  );
}
