import Image from "next/image";
import { ShopDrawer } from "@/components/shop/shop-drawer";
import { ShopProvider } from "@/components/shop/shop-provider";
import { CollectionGrid, FloatingMuse, HeaderActions, HeroPrompt, MuseCta, PrototypeBar } from "@/components/storefront/storefront-parts";

const CATEGORIES = [
  { name: "Shirts", image: "/images/category-shirts.jpg", alt: "Man in a relaxed contemporary shirt" },
  { name: "Trousers", image: "/images/category-trousers.jpg", alt: "Tailored trousers in a warm setting" },
  { name: "Layers", image: "/images/category-outerwear.jpg", alt: "Contemporary men's outerwear" },
  { name: "Everyday", image: "/images/category-everyday.jpg", alt: "Understated everyday essentials" },
];

export default function Home() {
  return (
    <ShopProvider>
      <div className="bg-ink px-4 py-2.5 text-center text-[11px] tracking-[0.16em] text-paper uppercase">Free delivery on orders above ₹2,999 · Easy 15-day returns</div>

      <header className="sticky top-0 z-40 border-b border-line bg-paper/92 backdrop-blur-md">
        <div className="mx-auto grid h-[72px] max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-8">
          <nav aria-label="Main" className="hidden gap-7 text-[12px] tracking-[0.12em] uppercase lg:flex">
            <a href="#collection" className="hover:opacity-60">New in</a>
            <a href="#collection" className="hover:opacity-60">Clothing</a>
            <a href="#collection" className="hover:opacity-60">Festive</a>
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
        <section className="mx-auto max-w-[1440px] px-4 pb-10 pt-14 sm:px-8 sm:pt-20">
          <div className="grid items-end gap-10 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <p className="eyebrow text-clay">The winter edit · 2026</p>
              <h1 className="mt-5 font-display text-[clamp(3.2rem,8vw,7rem)] leading-[0.95] tracking-[-0.01em]">
                Dress for where
                <br />
                <em className="text-clay">you&apos;re going.</em>
              </h1>
              <p className="mt-6 max-w-md text-[16px] leading-relaxed text-graphite">
                Tell Muse, our personal stylist, about the occasion. It builds complete looks from the collection, within your budget, in seconds.
              </p>
              <HeroPrompt />
            </div>
            <div className="relative hidden aspect-[4/5] overflow-hidden bg-sand lg:block">
              <Image src="/images/category-everyday.jpg" alt="Urban Theory everyday essentials" fill priority sizes="40vw" className="object-cover" />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1600px] px-4 sm:px-8">
          <div className="relative aspect-[3/1] overflow-hidden bg-sand sm:aspect-[5/1]">
            <Image src="/images/hero-menswear.jpg" alt="Menswear model seated on sunlit stone steps" fill sizes="100vw" className="object-cover object-[50%_35%]" />
          </div>
        </section>

        <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 sm:py-20">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="font-display text-[40px] leading-none sm:text-[52px]">The essentials</h2>
            <a href="#collection" className="text-[12px] tracking-[0.12em] uppercase underline underline-offset-4">Shop all</a>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {CATEGORIES.map((c) => (
              <a key={c.name} href="#collection" className="group">
                <div className="relative aspect-[3/2] overflow-hidden bg-sand">
                  <Image src={c.image} alt={c.alt} fill sizes="(max-width: 1023px) 46vw, 23vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                </div>
                <p className="mt-3 text-[12px] tracking-[0.16em] uppercase">{c.name}</p>
              </a>
            ))}
          </div>
        </section>

        <section id="collection" className="bg-linen px-4 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-[1392px]">
            <p className="eyebrow text-stone">The collection</p>
            <h2 className="mb-8 mt-3 font-display text-[40px] leading-none sm:text-[52px]">Considered pieces, built to mix.</h2>
            <CollectionGrid />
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
