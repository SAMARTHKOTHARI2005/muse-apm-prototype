"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ProductCard, productHref } from "@/components/product/product-card";
import { ProductImage } from "@/components/product/product-image";
import { useShop } from "@/components/shop/shop-provider";
import { products } from "@/lib/catalogue";
import { pickForYou } from "@/lib/feed";
import { inSize } from "@/lib/outfits";
import { profileLine, recommendSizes } from "@/lib/profile";
import { inr } from "@/lib/explain";
import type { Product } from "@/lib/types";

const HERO_PROMPTS = ["A friend's engagement, under ₹5,000", "Cousin's sangeet, kurta under ₹4,000", "Client presentation, not stiff"];

export function HeroPrompt() {
  const shop = useShop();
  const [text, setText] = useState("");
  return (
    <div className="mt-9 max-w-xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          shop.openMuse(text.trim() || undefined);
          setText("");
        }}
        className="flex items-center gap-2 border border-ink/25 bg-white/80 p-1.5 pl-5 backdrop-blur transition focus-within:border-ink"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Where are you headed? e.g. a friend's engagement"
          aria-label="Tell Muse what you're dressing for"
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] outline-none placeholder:text-stone"
        />
        <button type="submit" className="shrink-0 bg-ink px-5 py-3 text-[12px] tracking-[0.1em] text-paper uppercase transition hover:bg-graphite">
          Ask Muse
        </button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {HERO_PROMPTS.map((p) => (
          <button key={p} type="button" onClick={() => shop.openMuse(p)} className="text-[13px] text-graphite underline decoration-line underline-offset-4 hover:decoration-ink">
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

export const FILTERS: { label: string; match: (p: Product) => boolean }[] = [
  { label: "All", match: () => true },
  { label: "Shirts", match: (p) => p.category === "Shirts" },
  { label: "Polos", match: (p) => p.category === "Polos" },
  { label: "Kurtas", match: (p) => p.category === "Kurtas" },
  { label: "Trousers & jeans", match: (p) => p.slot === "bottom" },
  { label: "Blazers & jackets", match: (p) => p.slot === "layer" },
  { label: "Shoes", match: (p) => p.slot === "footwear" },
  { label: "Festive", match: (p) => p.styles.includes("festive") },
];

const FILTER_EVENT = "ut:filter";

/** Jumps to the collection with a filter applied. Used by the category rail and the header. */
export function showCollection(label: string) {
  window.dispatchEvent(new CustomEvent(FILTER_EVENT, { detail: label }));
  document.getElementById("collection")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export const FILTER_KEY = "ut.filter";

/** Opens the collection on a filter from any page. */
export function useGoToCollection() {
  const pathname = usePathname();
  const router = useRouter();
  return (label: string) => {
    if (pathname === "/") return showCollection(label);
    window.sessionStorage.setItem(FILTER_KEY, label);
    router.push("/", { scroll: false }); // the collection scrolls itself into view on arrival
  };
}

const SORTS = [
  { id: "featured", label: "Featured" },
  { id: "low", label: "Price: low to high" },
  { id: "high", label: "Price: high to low" },
] as const;

export function CollectionGrid() {
  const shop = useShop();
  const [filter, setFilter] = useState(0);
  const [limit, setLimit] = useState(16);
  const [sort, setSort] = useState<(typeof SORTS)[number]["id"]>("featured");
  const [mySize, setMySize] = useState(false);
  const sizes = shop.profile ? recommendSizes(shop.profile) : null;
  const onlyMine = mySize && !!sizes;
  const shown = useMemo(() => {
    const list = products.filter(
      (p) => p.active && FILTERS[filter].match(p) && (!onlyMine || p.slot === "accessory" || inSize(p, sizes![p.slot as keyof typeof sizes])),
    );
    if (sort === "low") return [...list].sort((a, b) => a.price - b.price);
    if (sort === "high") return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [filter, sort, onlyMine, sizes]);

  useEffect(() => {
    const onFilter = (e: Event) => {
      const i = FILTERS.findIndex((f) => f.label === (e as CustomEvent<string>).detail);
      if (i >= 0) {
        setFilter(i);
        setLimit(16);
      }
    };
    window.addEventListener(FILTER_EVENT, onFilter);
    // Arriving from another page's header link.
    const saved = window.sessionStorage.getItem(FILTER_KEY);
    if (saved) {
      const t = window.setTimeout(() => {
        // Cleared only once used: this effect can be torn down and run again before the timer fires.
        window.sessionStorage.removeItem(FILTER_KEY);
        onFilter(new CustomEvent(FILTER_EVENT, { detail: saved }));
        document.getElementById("collection")?.scrollIntoView({ block: "start" });
      }, 0);
      return () => {
        window.clearTimeout(t);
        window.removeEventListener(FILTER_EVENT, onFilter);
      };
    }
    return () => window.removeEventListener(FILTER_EVENT, onFilter);
  }, []);

  return (
    <>
      <div className="mb-8 space-y-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {FILTERS.map((f, i) => (
            <button
              key={f.label}
              type="button"
              aria-pressed={filter === i}
              onClick={() => {
                setFilter(i);
                setLimit(16);
              }}
              className={`min-h-10 rounded-full border px-4 text-[14px] transition ${filter === i ? "border-ink bg-ink text-paper" : "border-edge bg-paper/60 hover:border-ink hover:bg-white"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-[14px] text-stone tabular-nums" role="status" aria-live="polite">
              {shown.length} {shown.length === 1 ? "piece" : "pieces"}
            </p>
            {sizes ? (
              <label className="flex min-h-10 items-center gap-2 text-[14px]">
                <input type="checkbox" checked={mySize} onChange={(e) => setMySize(e.target.checked)} className="h-4 w-4 accent-ink" />
                In my size only <span className="text-stone">({sizes.top} · {sizes.bottom} · UK {sizes.footwear})</span>
              </label>
            ) : (
              <button type="button" onClick={shop.editProfile} className="min-h-10 text-[14px] text-clay underline underline-offset-4">
                Show only my size
              </button>
            )}
          </div>
          <label className="flex items-center gap-2 text-[14px]">
            <span className="text-stone">Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="min-h-10 border border-edge bg-white px-3 text-[14px]">
              {SORTS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {shown.length === 0 && (
        <div className="py-16 text-center">
          <p className="font-display text-[30px]">Nothing here in your size right now.</p>
          <button type="button" onClick={() => setMySize(false)} className="mt-3 text-[14px] text-clay underline underline-offset-4">
            Show all sizes
          </button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
        {shown.slice(0, limit).map((p, i) => (
          <ProductCard key={p.id} product={p} priority={i < 4} />
        ))}
      </div>
      {shown.length > limit && (
        <div className="mt-14 flex flex-col items-center gap-3">
          <p className="text-[13px] text-stone">
            Showing {limit} of {shown.length}
          </p>
          <button type="button" onClick={() => setLimit((n) => n + 16)} className="border border-ink px-8 py-3.5 text-[12px] tracking-[0.12em] uppercase transition hover:bg-ink hover:text-paper">
            Load more
          </button>
        </div>
      )}
    </>
  );
}

const CATEGORY_TILES = [
  { label: "Shirts", id: "UT-SH-13" },
  { label: "Kurtas", id: "UT-KU-05" },
  { label: "Polos", id: "UT-PO-02" },
  { label: "Trousers & jeans", id: "UT-TR-04" },
  { label: "Blazers & jackets", id: "UT-BZ-06" },
  { label: "Shoes", id: "UT-FW-06" },
];

export function CategoryRail() {
  return (
    <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-6">
      {CATEGORY_TILES.map((c) => {
        const p = products.find((x) => x.id === c.id)!;
        const count = products.filter((x) => x.active && FILTERS.find((f) => f.label === c.label)!.match(x)).length;
        return (
          <button key={c.label} type="button" onClick={() => showCollection(c.label)} className="group w-[42vw] shrink-0 snap-start self-start text-left sm:w-auto">
            <div className="relative aspect-square overflow-hidden bg-studio">
              <ProductImage product={p} sizes="(max-width: 639px) 42vw, (max-width: 1023px) 31vw, 15vw" className="transition-transform duration-700 group-hover:scale-[1.05]" />
            </div>
            <p className="mt-3 flex items-baseline justify-between gap-2 text-[12px] tracking-[0.14em] uppercase">
              <span>{c.label}</span>
              <span className="tracking-normal text-stone tabular-nums">{count}</span>
            </p>
          </button>
        );
      })}
    </div>
  );
}

const HERO_LOOK = ["UT-KU-05", "UT-TR-10", "UT-FW-12"];

/** A real look from the catalogue, priced by code, as the hero image. */
export function HeroLook() {
  const shop = useShop();
  const [lead, bottom, shoes] = HERO_LOOK.map((id) => products.find((p) => p.id === id)!);
  const total = lead.price + bottom.price + shoes.price;
  return (
    <figure className="relative">
      <div className="grid aspect-[3/2] grid-cols-[2fr_1fr] gap-2 sm:gap-3">
        <div className="relative overflow-hidden bg-studio">
          <ProductImage product={lead} priority sizes="(max-width: 1023px) 55vw, 30vw" />
        </div>
        <div className="grid grid-rows-2 gap-2 sm:gap-3">
          <div className="relative overflow-hidden bg-studio">
            <ProductImage product={bottom} priority sizes="(max-width: 1023px) 40vw, 20vw" />
          </div>
          <div className="relative overflow-hidden bg-studio">
            <ProductImage product={shoes} priority sizes="(max-width: 1023px) 40vw, 20vw" />
          </div>
        </div>
      </div>
      <figcaption className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-4">
        <div>
          <p className="eyebrow text-stone">Styled by Muse · the sangeet look</p>
          <p className="mt-1.5 text-[14px] text-graphite">
            {lead.name}, {bottom.name.toLowerCase()}, {shoes.name.toLowerCase()} · <span className="tabular-nums text-ink">{inr(total)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => shop.openMuse("A sangeet look like the bottle green embroidered kurta, under ₹6,000")}
          className="text-[12px] tracking-[0.12em] uppercase underline underline-offset-4 hover:opacity-60"
        >
          Style me like this →
        </button>
      </figcaption>
    </figure>
  );
}

const FESTIVE_IDS = ["UT-KU-11", "UT-KU-09", "UT-BZ-08", "UT-KU-13"];

export function FestiveEdit() {
  const shop = useShop();
  const items = FESTIVE_IDS.map((id) => products.find((p) => p.id === id)!);
  return (
    <div className="grid gap-10 lg:grid-cols-[0.8fr_2fr] lg:items-end">
      <div>
        <p className="eyebrow text-[#c8b79c]">The festive edit</p>
        <h2 className="mt-4 font-display text-[44px] leading-[0.98] sm:text-[60px]">
          Sangeet to
          <br />
          <em>Diwali dinner.</em>
        </h2>
        <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-paper/70">Embroidered kurtas, a bandhgala and hand-finished juttis. Tell Muse the function and the budget; it does the pairing.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={() => shop.openMuse("Something festive for a sangeet, kurta please, under ₹5,000")} className="bg-paper px-6 py-3.5 text-[12px] tracking-[0.12em] text-ink uppercase transition hover:bg-sand">
            Build a festive look
          </button>
          <button type="button" onClick={() => showCollection("Festive")} className="border border-paper/40 px-6 py-3.5 text-[12px] tracking-[0.12em] uppercase transition hover:border-paper">
            Shop festive
          </button>
        </div>
      </div>
      <div className="no-scrollbar -mx-6 flex snap-x scroll-px-6 gap-3 overflow-x-auto px-6 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
        {items.map((p) => (
          <Link key={p.id} href={productHref(p)} className="group w-[58vw] shrink-0 snap-start self-start text-left sm:w-auto">
            <div className="relative aspect-square overflow-hidden bg-studio">
              <ProductImage product={p} sizes="(max-width: 639px) 58vw, 20vw" className="transition-transform duration-700 group-hover:scale-[1.04]" />
            </div>
            <p className="mt-3 truncate text-[14px]">{p.name}</p>
            <p className="text-[13px] tabular-nums text-paper/60">{inr(p.price)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Home page band: personal picks once there is a profile, an invitation before. */
export function ForYouBand() {
  const shop = useShop();
  const picks = useMemo(() => (shop.profile ? pickForYou(shop.profile, 4) : []), [shop.profile]);
  return (
    <section className="border-t border-line px-4 py-14 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-[1392px]">
        {shop.profile ? (
          <>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow text-clay">For you{shop.profile.name ? `, ${shop.profile.name}` : ""}</p>
                <h2 className="mt-3 font-display text-[40px] leading-none sm:text-[52px]">In your size, in your colours.</h2>
                <p className="mt-3 text-[13px] text-stone">{profileLine(shop.profile)}</p>
              </div>
              <Link href="/for-you" className="border border-ink px-6 py-3.5 text-[12px] tracking-[0.12em] uppercase transition hover:bg-ink hover:text-paper">
                See your looks feed →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-4">
              {picks.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </>
        ) : (
          <div className="grid items-center gap-8 bg-sand/60 px-6 py-10 sm:px-12 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="eyebrow text-clay">Your personal feed</p>
              <h2 className="mt-3 font-display text-[40px] leading-[1] sm:text-[52px]">Looks picked for you, in your size.</h2>
              <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-graphite">
                Tell Muse your height, weight, fit, skin tone and style once. Get complete looks for every occasion that are actually in stock in your size.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <button type="button" onClick={shop.editProfile} className="bg-ink px-7 py-4 text-[12px] tracking-[0.12em] text-paper uppercase transition hover:bg-graphite">
                Build my style profile
              </button>
              <Link href="/for-you" className="border border-ink px-7 py-4 text-[12px] tracking-[0.12em] uppercase transition hover:bg-ink hover:text-paper">
                How it works
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function NavLinks() {
  const pathname = usePathname();
  const go = useGoToCollection();
  return (
    <>
      {["Shirts", "Kurtas", "Shoes", "Festive"].map((l) => (
        <button key={l} type="button" onClick={() => go(l)} className="py-2 tracking-[0.12em] uppercase hover:opacity-60">
          {l}
        </button>
      ))}
      <Link href="/for-you" aria-current={pathname === "/for-you" ? "page" : undefined} className={`py-2 tracking-[0.12em] uppercase hover:opacity-60 ${pathname === "/for-you" ? "underline underline-offset-8" : ""}`}>
        For you
      </Link>
      <Link href="/dressing-room" aria-current={pathname === "/dressing-room" ? "page" : undefined} className={`py-2 tracking-[0.12em] uppercase hover:opacity-60 ${pathname === "/dressing-room" ? "underline underline-offset-8" : ""}`}>
        Dressing room
      </Link>
    </>
  );
}

export function MuseCta({ label, className }: { label: string; className: string }) {
  const shop = useShop();
  return (
    <button type="button" onClick={() => shop.openMuse()} className={className}>
      {label}
    </button>
  );
}

export function FloatingMuse() {
  const shop = useShop();
  const pathname = usePathname();
  if (shop.view !== "closed" || shop.paused || pathname === "/dressing-room") return null;
  const onProduct = pathname.startsWith("/product/"); // has its own bar at the bottom of a phone
  return (
    <button
      type="button"
      onClick={() => shop.openMuse()}
      aria-label="Style with Muse"
      className={`fixed bottom-5 right-5 z-50 items-center gap-3 ${onProduct ? "hidden lg:flex" : "flex"} rounded-full bg-ink py-2.5 pl-2.5 pr-5 text-paper shadow-[0_12px_40px_-12px_rgba(0,0,0,0.5)] transition hover:-translate-y-0.5`}
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-paper font-display text-[20px] text-ink">M</span>
      <span className="text-left">
        <span className="block text-[13px]">Style with Muse</span>
        <span className="block text-[12px] text-paper/60">Your personal stylist</span>
      </span>
    </button>
  );
}
