"use client";
// The store header: menu on mobile, search everywhere, profile, saved and bag with counts.
import { buttonLabelFor } from "@/lib/merchants/settings";
import { AssistantName } from "@/components/muse/assistant-name";
import { AssistantMark } from "@/components/muse/assistant-mark";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { productHref } from "@/components/product/product-card";
import { useStore } from "@/components/shop/store-context";
import { useShop } from "@/components/shop/shop-provider";
import {
  ArrowRightIcon,
  BagIcon,
  CloseIcon,
  HeartIcon,
  MenuIcon,
  SearchIcon,
  UserIcon,
} from "@/components/ui/icons";
import { afterPanelCloses, useDialog } from "@/lib/client/use-dialog";
import { inr } from "@/lib/explain";
import { searchProducts } from "@/lib/search";
import { NavLinks, useGoToCollection } from "./storefront-parts";

const iconButton =
  "relative flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-sand";

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span
      className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink px-1 text-[11px] leading-none text-paper tabular-nums"
      aria-hidden
    >
      {n}
    </span>
  );
}

export function SiteHeader() {
  const { merchant, at, settings } = useStore();
  const shop = useShop();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);

  // "/" opens search, as on most stores, unless they're typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        e.key === "/" &&
        !/input|textarea/i.test(t.tagName) &&
        !t.isContentEditable
      ) {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <header className="sticky top-(--demo-bar) z-40 border-b border-line bg-paper/92 backdrop-blur-md">
        <div className="mx-auto grid h-[68px] max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center px-2 sm:h-[72px] sm:px-6">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setMenu(true)}
              aria-label="Open menu"
              aria-expanded={menu}
              className={`${iconButton} xl:hidden`}
            >
              <MenuIcon size={22} />
            </button>
            <button
              type="button"
              onClick={() => setSearch(true)}
              aria-label="Search"
              className={`${iconButton} xl:hidden`}
            >
              <SearchIcon size={20} />
            </button>
            <nav
              aria-label="Main"
              className="hidden gap-4 pl-2 text-[12px] whitespace-nowrap xl:flex min-[1400px]:gap-7"
            >
              <NavLinks />
            </nav>
          </div>

          <Link
            href={at("/")}
            className="col-start-2 px-2 text-center"
            aria-label={`${merchant.name} home`}
          >
            <span className="block whitespace-nowrap text-[15px] font-medium tracking-[0.2em] sm:text-[22px] sm:tracking-[0.28em]">
              {merchant.name.toUpperCase()}
            </span>
            <span
              aria-hidden
              className="block text-[9px] tracking-[0.28em] whitespace-nowrap text-stone sm:tracking-[0.42em]"
            >
              {merchant.tagline.toUpperCase()}
            </span>
          </Link>

          <div className="col-start-3 flex items-center justify-end gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => shop.openMuse()}
              className="muse mr-2 hidden min-h-11 items-center gap-2 rounded-full bg-night py-1 pl-3 pr-4 text-[14px] text-paper transition hover:bg-graphite xl:flex"
            >
              <AssistantMark size={18} /> {buttonLabelFor(settings.widget)}
            </button>
            <button
              type="button"
              onClick={() => setSearch(true)}
              aria-label="Search"
              className={`${iconButton} hidden xl:flex`}
            >
              <SearchIcon size={20} />
            </button>
            <Link
              href={at("/profile")}
              aria-label={
                shop.profile
                  ? "Your style profile"
                  : "Create your style profile"
              }
              className={`${iconButton} hidden sm:flex`}
            >
              <UserIcon size={21} />
              {shop.profile && (
                <span
                  className="absolute right-2 top-2 h-2 w-2 rounded-full bg-moss ring-2 ring-paper"
                  aria-hidden
                />
              )}
            </Link>
            <Link
              href={at("/saved")}
              aria-label={`Saved items, ${shop.wishlist.length}`}
              className={iconButton}
            >
              <HeartIcon size={21} />
              <Count n={shop.wishlist.length} />
            </Link>
            <button
              type="button"
              onClick={shop.openBag}
              aria-label={`Bag, ${shop.priced.count} ${shop.priced.count === 1 ? "item" : "items"}`}
              className={iconButton}
            >
              <BagIcon size={21} />
              <Count n={shop.priced.count} />
            </button>
          </div>
        </div>
      </header>
      {/* Outside the header: its backdrop blur would trap fixed panels inside it. */}
      <MobileMenu open={menu} onClose={() => setMenu(false)} />
      <SearchOverlay open={search} onClose={() => setSearch(false)} />
    </>
  );
}


function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { merchant, at, settings } = useStore();
  const shop = useShop();
  const go = useGoToCollection();
  const panel = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useDialog(open, onClose, panel);

  // The menu is for narrow screens. If the window grows past that, close it, or the page stays locked behind nothing.
  const closeWhenWide = useEffectEvent(onClose);
  useEffect(() => {
    if (!open) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (wide.matches) closeWhenWide();
    };
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, [open]);

  /** One panel at a time: this one is gone before the page scrolls or another panel opens. */
  const leaveTo = (next: () => void) => {
    onClose();
    afterPanelCloses(next);
  };

  // Removed when closed, not parked off-screen, so it can never hang over the page.
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[110] xl:hidden"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close menu"
        onClick={onClose}
        className="animate-fade absolute inset-0 bg-ink/45"
      />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className="animate-menu absolute inset-y-0 left-0 flex w-[86%] max-w-[380px] flex-col bg-paper shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <span className="text-[13px] font-medium tracking-[0.24em]">
            {merchant.name.toUpperCase()}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className={iconButton}
          >
            <CloseIcon size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5">
          <button
            type="button"
            onClick={() => leaveTo(() => shop.openMuse())}
            className="muse flex w-full items-center justify-between rounded-2xl bg-night px-4 py-4 text-left text-paper"
          >
            <span>
              <span className="flex items-center gap-2 text-[15px]">
                <AssistantMark size={20} /> {buttonLabelFor(settings.widget)}
              </span>
              <span className="mt-0.5 block text-[12px] text-paper/70">
                Complete looks in your size and budget
              </span>
            </span>
            <ArrowRightIcon size={18} />
          </button>
          <Link
            href={at("/for-you")}
            onClick={onClose}
            className="mt-2 flex items-center justify-between border border-edge px-4 py-3.5 text-[15px]"
            aria-current={pathname === at("/for-you") ? "page" : undefined}
          >
            For you
            <ArrowRightIcon size={18} />
          </Link>
          {settings.tryOn && (
            <Link
              href={at("/dressing-room")}
              onClick={onClose}
              className="mt-2 flex items-center justify-between border border-edge px-4 py-3.5 text-[15px]"
              aria-current={pathname === at("/dressing-room") ? "page" : undefined}
            >
              Dressing room
              <ArrowRightIcon size={18} />
            </Link>
          )}

          <p className="eyebrow mb-1 mt-7 text-stone">Shop</p>
          <ul className="divide-y divide-line border-y border-line">
            {merchant.store.shelves.map(({ label: c }) => (
              <li key={c}>
                <button
                  type="button"
                  onClick={() => leaveTo(() => go(c))}
                  className="flex min-h-12 w-full items-center justify-between py-3 text-left text-[16px]"
                >
                  {c === "All" ? "Shop all" : c}
                  <ArrowRightIcon size={16} className="text-stone" />
                </button>
              </li>
            ))}
          </ul>

          <p className="eyebrow mb-1 mt-7 text-stone">You</p>
          <ul className="divide-y divide-line border-y border-line text-[16px]">
            <li>
              <Link
                href={at("/profile")}
                onClick={onClose}
                className="flex min-h-12 w-full items-center gap-3 py-3 text-left"
              >
                <UserIcon size={20} />{" "}
                {shop.profile
                  ? "Your style profile"
                  : "Create your style profile"}
              </Link>
            </li>
            <li>
              <Link
                href={at("/saved")}
                onClick={onClose}
                className="flex min-h-12 items-center gap-3 py-3"
              >
                <HeartIcon size={20} /> Saved ({shop.wishlist.length})
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => leaveTo(() => shop.openBag())}
                className="flex min-h-12 w-full items-center gap-3 py-3 text-left"
              >
                <BagIcon size={20} /> Bag ({shop.priced.count})
              </button>
            </li>
          </ul>
          <Link
            href={`/studio/${merchant.id}`}
            onClick={onClose}
            className="mt-8 flex min-h-12 items-center justify-center rounded-xl bg-[#1d54dd] px-4 text-[14px] font-medium text-white"
          >
            Merchant side: open Muse Studio
          </Link>
        </div>
      </div>
    </div>
  );
}

function SearchOverlay({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { merchant } = useStore();
  const shop = useShop();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const results = searchProducts(merchant, q);
  const close = () => {
    onClose();
    setQ("");
  };
  useDialog(open, close, input);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[115]"
      role="dialog"
      aria-modal="true"
      aria-label="Search the collection"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close search"
        onClick={close}
        className="animate-fade absolute inset-0 bg-ink/45"
      />
      <div className="animate-fade relative max-h-[88dvh] overflow-y-auto bg-paper shadow-2xl">
        <div className="mx-auto max-w-[880px] px-4 pb-8 pt-4 sm:px-8 sm:pt-6">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              if (results[0]) {
                close();
                router.push(productHref(results[0]));
              }
            }}
            className="flex items-center gap-3 border-b-2 border-ink pb-2"
          >
            <SearchIcon size={22} className="shrink-0" />
            <label htmlFor="site-search" className="sr-only">
              Search products
            </label>
            <input
              ref={input}
              id="site-search"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={merchant.store.searchHint}
              className="min-w-0 flex-1 bg-transparent py-2 text-[20px] outline-none placeholder:text-stone sm:text-[24px]"
            />
            <button
              type="button"
              onClick={close}
              aria-label="Close search"
              className={iconButton}
            >
              <CloseIcon size={20} />
            </button>
          </form>

          {!q.trim() ? (
            <div className="mt-6">
              <p className="eyebrow text-stone">Popular</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {merchant.store.searches.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setQ(s)}
                    className="rounded-full border border-edge px-4 py-2 text-[14px] transition hover:border-ink hover:bg-white"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <p
                className="text-[13px] text-stone"
                role="status"
                aria-live="polite"
              >
                {results.length
                  ? `${results.length} ${results.length === 1 ? "piece" : "pieces"}`
                  : `Nothing matches “${q.trim()}”.`}
              </p>
              {results.length > 0 ? (
                <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
                  {results.map((p) => (
                    <li key={p.id}>
                      <Link
                        href={productHref(p)}
                        onClick={close}
                        className="group flex items-center gap-4 border-b border-line py-3"
                      >
                        <span className="relative h-16 w-16 shrink-0 overflow-hidden bg-studio">
                          <ProductImage product={p} sizes="64px" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] group-hover:underline group-hover:underline-offset-4">
                            {p.name}
                          </span>
                          <span className="block text-[13px] capitalize text-stone">
                            {p.colour} · {p.category}
                          </span>
                        </span>
                        <span className="text-[15px] tabular-nums">
                          {inr(p.price)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2">
                  {merchant.store.searches.slice(0, 4).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setQ(s)}
                      className="rounded-full border border-edge px-4 py-2 text-[14px] hover:border-ink"
                    >
                      Try “{s}”
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  const text = q.trim();
                  close();
                  afterPanelCloses(() => shop.openMuse(text));
                }}
                className="mt-6 flex w-full items-center justify-between bg-linen px-4 py-4 text-left text-[15px] transition hover:bg-sand"
              >
                <span className="flex items-center gap-2">
                  <AssistantMark size={20} /> Ask <AssistantName /> to style “{q.trim()}”
                </span>
                <ArrowRightIcon size={18} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
