import Image from "next/image";
import { MuseExperience, MuseTrigger } from "@/app/components/muse-experience";
import { formatPrice, products } from "@/app/data/products";

const categories = [
  { name: "SHIRTS", image: "/images/category-shirts.jpg", alt: "South Asian man wearing a relaxed contemporary shirt" },
  { name: "TROUSERS", image: "/images/category-trousers.jpg", alt: "Tailored menswear trousers in a warm architectural setting" },
  { name: "OUTERWEAR", image: "/images/category-outerwear.jpg", alt: "Contemporary men's outerwear styled for the city" },
  { name: "EVERYDAY", image: "/images/category-everyday.jpg", alt: "South Asian man in understated everyday essentials" },
];

export default function Home() {
  return (
    <MuseExperience>
    <main className="min-h-screen overflow-hidden bg-[#f8f7f4] text-[#191919]">
      <div className="bg-[#24241f] px-4 py-2.5 text-center text-[9px] tracking-[0.18em] text-white sm:text-[10px] sm:tracking-[0.22em]">
        COMPLIMENTARY SHIPPING ON ORDERS ABOVE ₹2,999
      </div>

      <header className="sticky top-0 z-40 border-b border-black/10 bg-[#f8f7f4]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-4 sm:px-6 md:h-[76px] md:px-12">
          <nav aria-label="Main navigation" className="hidden items-center gap-7 text-[10px] tracking-[0.14em] lg:flex">
            <a href="#new" className="transition-opacity hover:opacity-50">NEW ARRIVALS</a>
            <a href="#shop" className="transition-opacity hover:opacity-50">CLOTHING</a>
            <a href="#categories" className="transition-opacity hover:opacity-50">COLLECTIONS</a>
          </nav>
          <a href="#top" aria-label="Urban Theory home" className="absolute left-1/2 -translate-x-1/2 text-center">
            <span className="block whitespace-nowrap text-[17px] font-semibold tracking-[0.2em] sm:text-[21px] sm:tracking-[0.24em]">URBAN THEORY</span>
            <span className="mt-0.5 block text-[7px] tracking-[0.35em] text-[#77736b] sm:text-[8px] sm:tracking-[0.45em]">DRESS WITH INTENT</span>
          </a>
          <div className="flex items-center gap-3 text-[9px] tracking-[0.12em] sm:gap-5 sm:text-[10px]">
            <button className="hidden transition-opacity hover:opacity-50 sm:block">SEARCH</button>
            <button className="hidden transition-opacity hover:opacity-50 sm:block">ACCOUNT</button>
            <button className="transition-opacity hover:opacity-50">BAG (0)</button>
          </div>
        </div>
      </header>

      <section id="top" className="mx-auto max-w-[1600px] px-3 pt-3 sm:px-5 sm:pt-5 lg:px-8">
        <div className="relative isolate flex min-h-[500px] items-end overflow-hidden bg-[#665b4b] sm:min-h-[570px] lg:min-h-[650px]">
          <Image
            src="/images/hero-menswear.jpg"
            alt="South Asian menswear model in a warm, sunlit architectural setting"
            fill
            priority
            sizes="100vw"
            className="-z-20 object-cover object-[58%_center]"
          />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#171713]/75 via-[#171713]/35 to-transparent" />
          <div className="max-w-2xl px-6 pb-12 text-white sm:px-10 sm:pb-16 lg:px-16 lg:pb-20">
            <p className="mb-4 text-[9px] tracking-[0.28em] text-white/80 sm:mb-5 sm:text-[10px] sm:tracking-[0.3em]">THE NEW SEASON / 2026</p>
            <h1 className="text-[clamp(2.8rem,8vw,6rem)] font-light leading-[1.04] tracking-[-0.04em]">
              Wear what<br />feels like you.
            </h1>
            <p className="mt-5 max-w-md text-[13px] leading-6 text-white/80 sm:mt-6 sm:text-sm sm:leading-7">
              Thoughtfully considered essentials, made for the way you move through every day.
            </p>
            <a href="#shop" className="mt-7 inline-block border border-white/80 px-6 py-3.5 text-[9px] tracking-[0.18em] transition-colors hover:bg-white hover:text-[#24241f] sm:mt-9 sm:px-8 sm:text-[10px] sm:tracking-[0.2em]">
              EXPLORE COLLECTION
            </a>
          </div>
          <div className="absolute bottom-7 right-7 hidden text-right text-[9px] leading-5 tracking-[0.18em] text-white/75 md:block">
            BUILT FOR THE EVERYDAY<br />DESIGNED TO STAND OUT
          </div>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 sm:py-16 md:px-12 md:py-20">
        <div className="mb-7 flex items-end justify-between sm:mb-9">
          <div>
            <p className="text-[9px] tracking-[0.24em] text-[#77736b] sm:text-[10px] sm:tracking-[0.25em]">EXPLORE YOUR STYLE</p>
            <h2 className="mt-2 text-3xl font-light tracking-tight sm:mt-3 sm:text-4xl">The essentials.</h2>
          </div>
          <a href="#shop" className="pb-1 text-[9px] tracking-[0.16em] underline underline-offset-4 sm:text-[10px] sm:tracking-widest">VIEW ALL</a>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4">
          {categories.map((category) => (
            <a href="#shop" key={category.name} className="group">
              <div className="relative aspect-[4/5] overflow-hidden bg-[#e9e7e2]">
                <Image src={category.image} alt={category.alt} fill sizes="(max-width: 639px) 46vw, (max-width: 1023px) 44vw, 22vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              </div>
              <p className="mt-3 text-[9px] tracking-[0.18em] sm:mt-4 sm:text-[10px] sm:tracking-[0.2em]">{category.name}</p>
            </a>
          ))}
        </div>
      </section>

      <section id="shop" className="bg-[#efeee9] px-4 py-14 sm:px-6 sm:py-16 md:px-12 md:py-20">
        <div className="mx-auto max-w-[1392px]">
          <p className="text-[9px] tracking-[0.24em] text-[#77736b] sm:text-[10px] sm:tracking-[0.25em]">CURATED FOR YOU</p>
          <div className="mb-7 mt-2 flex items-end justify-between sm:mb-9 sm:mt-3">
            <h2 className="max-w-[70%] text-2xl font-light leading-tight tracking-tight sm:max-w-none sm:text-4xl">The considered collection.</h2>
            <a href="#new" className="hidden pb-1 text-[10px] tracking-widest underline underline-offset-4 sm:block">SHOP EVERYTHING</a>
          </div>
          <div id="new" className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-4 md:gap-6">
            {products.map((product) => (
              <article key={product.name} className="group min-w-0">
                <div className="relative aspect-[3/4] overflow-hidden bg-[#e5e3dd]">
                  <Image src={product.image} alt={product.alt} fill sizes="(max-width: 639px) 46vw, (max-width: 767px) 44vw, (max-width: 1023px) 22vw, 24vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                  <span className="absolute left-2 top-2 bg-[#f8f7f4] px-2 py-1 text-[7px] tracking-[0.12em] sm:left-3 sm:top-3 sm:text-[8px] sm:tracking-widest">{product.tag}</span>
                </div>
                <p className="mt-3 text-[8px] tracking-[0.16em] text-[#77736b] sm:mt-4 sm:text-[9px] sm:tracking-[0.18em]">{product.category}</p>
                <div className="mt-1.5 flex flex-col gap-1 sm:mt-2 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
                  <h3 className="text-[11px] leading-4 sm:text-sm">{product.name}</h3>
                  <span className="whitespace-nowrap text-[11px] sm:text-xs">{formatPrice(product.price)}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#252521] px-6 py-16 text-white sm:py-20 md:px-12 md:py-28">
        <div className="mx-auto max-w-5xl text-center">
          <p className="text-[9px] tracking-[0.32em] text-[#c6bca8] sm:text-[10px] sm:tracking-[0.35em]">INTRODUCING MUSE</p>
          <h2 className="mt-5 text-4xl font-light leading-tight sm:mt-6 sm:text-6xl">Your style.<br />Understood.</h2>
          <p className="mx-auto mt-5 max-w-xl text-[13px] leading-6 text-white/65 sm:mt-6 sm:text-sm sm:leading-7">
            Not sure what to wear? Tell Muse where you are going, what you love and what you want to spend. Discover complete looks curated around you.
          </p>
          <MuseTrigger variant="inline" />
        </div>
      </section>

      <footer className="px-6 py-9 text-center text-[8px] tracking-[0.18em] text-[#77736b] sm:py-10 sm:text-[9px] sm:tracking-[0.2em]">
        URBAN THEORY © 2026 · DRESS WITH INTENT
      </footer>

      <MuseTrigger variant="floating" />
    </main>
    </MuseExperience>
  );
}
