"use client";
import { AssistantName, Named } from "@/components/muse/assistant-name";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ProductCard, productHref } from "@/components/product/product-card";
import { ProductImage } from "@/components/product/product-image";
import { useStore } from "@/components/shop/store-context";
import { useShop } from "@/components/shop/shop-provider";
import { AssistantMark } from "@/components/muse/assistant-mark";
import { buttonLabelFor } from "@/lib/merchants/settings";
import { getProduct } from "@/lib/catalogue";
import { pickForYou } from "@/lib/feed";
import { onShelf } from "@/lib/merchants";
import { inSize } from "@/lib/outfits";
import { profileLine, recommendSizes, sizeLine } from "@/lib/profile";
import { inr } from "@/lib/explain";


export function HeroPrompt({ dark }: { dark?: boolean }) {
  const { merchant, assistant } = useStore();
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
        className="muse flex items-center gap-3 rounded-2xl border border-edge bg-white p-1.5 pl-3 text-ink transition focus-within:border-clay"
      >
        <AssistantMark size={28} />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Where are you headed? e.g. a friend's engagement"
          aria-label={`Tell ${assistant} what you're dressing for`}
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] outline-none placeholder:text-stone"
        />
        <button type="submit" className="min-h-11 shrink-0 bg-night px-5 text-[14px] font-medium text-paper transition hover:bg-graphite">
          Ask <AssistantName />
        </button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {merchant.store.prompts.map((p) => (
          <button key={p} type="button" onClick={() => shop.openMuse(p)} className={`text-[13px] underline underline-offset-4 ${dark ? "text-paper/80 decoration-paper/40 hover:decoration-paper" : "text-graphite decoration-line hover:decoration-ink"}`}>
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}


const FILTER_EVENT = "ut:filter";

/** Jumps to the collection with a filter applied. Used by the category rail and the header. */
export function showCollection(label: string) {
  window.dispatchEvent(new CustomEvent(FILTER_EVENT, { detail: label }));
  document.getElementById("collection")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export const FILTER_KEY = "ut.filter";

/** Opens the collection on a filter from any page. */
export function useGoToCollection() {
  const { at } = useStore();
  const pathname = usePathname();
  const router = useRouter();
  return (label: string) => {
    if (pathname === at("/")) return showCollection(label);
    window.sessionStorage.setItem(FILTER_KEY, label);
    router.push(at("/"), { scroll: false }); // the collection scrolls itself into view on arrival
  };
}

const SORTS = [
  { id: "featured", label: "Featured" },
  { id: "low", label: "Price: low to high" },
  { id: "high", label: "Price: high to low" },
] as const;

export function CollectionGrid() {
  const { merchant } = useStore();
  const { products, sizing } = merchant;
  const { shelves } = merchant.store;
  const shop = useShop();
  const [filter, setFilter] = useState(0);
  const [limit, setLimit] = useState(16);
  const [sort, setSort] = useState<(typeof SORTS)[number]["id"]>("featured");
  const [mySize, setMySize] = useState(false);
  const found = shop.profile ? recommendSizes(shop.profile, sizing) : {};
  const sizes = Object.keys(found).length ? found : null;
  const onlyMine = mySize && !!sizes;
  const shown = useMemo(() => {
    const list = products.filter(
      (p) => p.active && onShelf(p, shelves[filter]) && (!onlyMine || p.slot === "accessory" || inSize(p, sizes![p.slot as keyof typeof sizes])),
    );
    if (sort === "low") return [...list].sort((a, b) => a.price - b.price);
    if (sort === "high") return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, shelves, filter, sort, onlyMine, sizes]);

  useEffect(() => {
    const onFilter = (e: Event) => {
      const i = shelves.findIndex((f) => f.label === (e as CustomEvent<string>).detail);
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
  }, [shelves]);

  return (
    <>
      <div className="mb-8 space-y-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {shelves.map((f, i) => (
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
                In my size only <span className="text-stone">({sizeLine(sizes, sizing)})</span>
              </label>
            ) : (
              <button type="button" onClick={() => shop.editProfile("sizes")} className="min-h-10 text-[14px] text-clay underline underline-offset-4">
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


export function CategoryRail() {
  const { merchant } = useStore();
  const { tiles, shelves } = merchant.store;
  return (
    <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {tiles.map((t) => {
        const p = getProduct(t.pic)!;
        const shelf = shelves.find((s) => s.label === t.shelf)!;
        const count = merchant.products.filter((x) => x.active && onShelf(x, shelf)).length;
        return (
          <button key={t.shelf} type="button" onClick={() => showCollection(t.shelf)} className="group w-[42vw] shrink-0 snap-start self-start text-left sm:w-auto">
            <div className="relative aspect-square overflow-hidden bg-studio">
              <ProductImage product={p} sizes="(max-width: 639px) 42vw, (max-width: 1023px) 31vw, 15vw" className="transition-transform duration-700 group-hover:scale-[1.05]" />
            </div>
            <p className="mt-3 flex items-baseline justify-between gap-2 text-[12px] tracking-[0.14em] uppercase">
              <span>{t.shelf}</span>
              <span className="tracking-normal text-stone tabular-nums">{count}</span>
            </p>
          </button>
        );
      })}
    </div>
  );
}


/** A real look from the catalogue, priced by code, as the hero image. */
export function HeroLook({ dark }: { dark?: boolean }) {
  const shop = useShop();
  const { hero } = useStore().merchant.store;
  const [lead, bottom, shoes] = hero.look.map((id) => getProduct(id)!);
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
      <figcaption className={`mt-4 flex flex-wrap items-end justify-between gap-4 border-t pt-4 ${dark ? "border-paper/25" : "border-line"}`}>
        <div>
          <p className={`eyebrow ${dark ? "text-gilt" : "text-stone"}`}><AssistantMark size={16} className="mr-1.5 align-[-3px]" /> Styled by <AssistantName /> · {hero.caption}</p>
          <p className={`mt-1.5 text-[14px] ${dark ? "text-paper/80" : "text-graphite"}`}>
            {lead.name}, {bottom.name.toLowerCase()}, {shoes.name.toLowerCase()} · <span className={`tabular-nums ${dark ? "text-paper" : "text-ink"}`}>{inr(total)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => shop.openMuse(hero.prompt)}
          className="text-[12px] tracking-[0.12em] uppercase underline underline-offset-4 hover:opacity-60"
        >
          Style me like this →
        </button>
      </figcaption>
    </figure>
  );
}


export function FeatureBand() {
  const shop = useShop();
  const { feature } = useStore().merchant.store;
  const items = feature.look.map((id) => getProduct(id)!);
  return (
    <div className="grid gap-10 lg:grid-cols-[0.8fr_2fr] lg:items-end">
      <div>
        <p className="eyebrow text-gilt">{feature.eyebrow}</p>
        <h2 className="mt-4 font-display text-[44px] leading-[0.98] sm:text-[60px]">
          {feature.title[0]}
          <br />
          <em>{feature.title[1]}</em>
        </h2>
        <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-paper/70"><Named text={feature.text} /></p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={() => shop.openMuse(feature.prompt)} className="bg-paper px-6 py-3.5 text-[12px] tracking-[0.12em] text-ink uppercase transition hover:bg-sand">
            {feature.button}
          </button>
          <button type="button" onClick={() => showCollection(feature.shelf)} className="border border-paper/40 px-6 py-3.5 text-[12px] tracking-[0.12em] uppercase transition hover:border-paper">
            Shop {feature.shelf.toLowerCase()}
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
  const { merchant, at } = useStore();
  const shop = useShop();
  const picks = useMemo(() => (shop.styling ? pickForYou(merchant, shop.styling, 4) : []), [merchant, shop.styling]);
  return (
    <section className="border-t border-line px-4 py-14 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-[1392px]">
        {shop.profile ? (
          <>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow text-clay">For you{shop.profile.name ? `, ${shop.profile.name}` : ""}</p>
                <h2 className="mt-3 font-display text-[40px] leading-none sm:text-[52px]">Picked for your taste.</h2>
                <p className="mt-3 text-[13px] text-stone">{profileLine(shop.profile, merchant.sizing)}</p>
              </div>
              <Link href={at("/for-you")} className="border border-ink px-6 py-3.5 text-[12px] tracking-[0.12em] uppercase transition hover:bg-ink hover:text-paper">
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
                Tell <AssistantName /> the sizes, styles and colours you like. Get complete looks for every occasion that are actually in stock in your size.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <button type="button" onClick={() => shop.editProfile()} className="bg-ink px-7 py-4 text-[12px] tracking-[0.12em] text-paper uppercase transition hover:bg-graphite">
                Build my style profile
              </button>
              <Link href={at("/for-you")} className="border border-ink px-7 py-4 text-[12px] tracking-[0.12em] uppercase transition hover:bg-ink hover:text-paper">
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
  const { merchant, at, settings } = useStore();
  const pathname = usePathname();
  const go = useGoToCollection();
  return (
    <>
      {merchant.store.nav.map((l) => (
        <button key={l} type="button" onClick={() => go(l)} className="py-2 tracking-[0.12em] uppercase hover:opacity-60">
          {l}
        </button>
      ))}
      <Link href={at("/for-you")} aria-current={pathname === at("/for-you") ? "page" : undefined} className={`py-2 tracking-[0.12em] uppercase hover:opacity-60 ${pathname === at("/for-you") ? "underline underline-offset-8" : ""}`}>
        For you
      </Link>
      {settings.tryOn && (
        <Link href={at("/dressing-room")} aria-current={pathname === at("/dressing-room") ? "page" : undefined} className={`py-2 tracking-[0.12em] uppercase hover:opacity-60 ${pathname === at("/dressing-room") ? "underline underline-offset-8" : ""}`}>
          Dressing room
        </Link>
      )}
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
  const { at, settings, assistant } = useStore();
  const { widget } = settings;
  const shop = useShop();
  const pathname = usePathname();
  const label = buttonLabelFor(widget);
  if (shop.view !== "closed" || shop.paused || pathname === at("/dressing-room")) return null;
  const onProduct = pathname.includes("/product/"); // has its own bar at the bottom of a phone
  return (
    <button
      type="button"
      onClick={() => shop.openMuse()}
      aria-label={label}
      style={settings.accent ? { background: settings.accent } : undefined}
      className={`fixed bottom-5 ${widget.side === "left" ? "left-5" : "right-5"} z-50 items-center gap-3 ${onProduct ? "hidden lg:flex" : "flex"} muse rounded-full bg-night py-2.5 pl-2.5 pr-5 text-paper shadow-[0_12px_40px_-12px_rgba(0,0,0,0.5)] transition hover:-translate-y-0.5`}
    >
      <AssistantMark size={36} />
      <span className="text-left">
        <span className="block text-[13px]">{label}</span>
        <span className="block text-[12px] text-paper/80">{widget.name ? `${assistant}, your AI stylist` : "Your AI stylist"}</span>
      </span>
    </button>
  );
}
