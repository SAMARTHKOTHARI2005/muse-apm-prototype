// The frame around every page of a merchant's store: their colours and type, header, bag, Muse and figure.
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ShopDrawer } from "@/components/shop/shop-drawer";
import { ShopToast, TryOnHost } from "@/components/shop/shop-overlays";
import { ShopProvider } from "@/components/shop/shop-provider";
import { StoreProvider } from "@/components/shop/store-context";
import { SiteHeader } from "@/components/storefront/site-header";
import { FloatingMuse } from "@/components/storefront/storefront-parts";
import { inr } from "@/lib/explain";
import { merchants, type Merchant } from "@/lib/merchants";

export function StoreShell({ merchant, children }: { merchant: Merchant; children: ReactNode }) {
  const others = merchants.filter((m) => m !== merchant);
  return (
    <StoreProvider id={merchant.id}>
      <div data-store={merchant.id} style={merchant.theme as CSSProperties} className="min-h-dvh bg-paper text-ink">
        <ShopProvider>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <div className="on-dark bg-ink text-paper">
            <div className="mx-auto flex max-w-[1440px] items-center justify-center gap-4 px-4 py-2 text-[12px] sm:justify-between sm:px-8">
              <span className="hidden text-paper/75 md:inline">
                Muse demo store · also on Muse:{" "}
                {others.map((m) => (
                  <Link key={m.id} href={m.base || "/"} className="underline underline-offset-4">
                    {m.name}
                  </Link>
                ))}
              </span>
              <span className="tracking-[0.14em] uppercase">
                Free delivery over {inr(merchant.delivery.freeOver)} · {merchant.delivery.returnsDays}-day returns
              </span>
              <Link href={merchant.base ? `/studio/${merchant.id}` : "/studio"} className="hidden items-center gap-1.5 underline-offset-4 hover:underline sm:flex">
                Merchant view: Muse Studio →
              </Link>
            </div>
          </div>

          <SiteHeader />

          <div id="main" tabIndex={-1} className="outline-none">
            {children}
          </div>

          <footer className="px-6 py-10 text-center text-[12px] leading-relaxed text-stone">
            {merchant.name} is a fictional brand created to demonstrate Razorpay Muse. Products, prices and stock are demo data.
          </footer>

          <FloatingMuse />
          <ShopToast />
          <ShopDrawer />
          <TryOnHost />
        </ShopProvider>
      </div>
    </StoreProvider>
  );
}
