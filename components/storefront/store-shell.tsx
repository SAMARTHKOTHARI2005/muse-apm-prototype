// The frame around every page of a merchant's store: their colours and type, header, bag, Muse and figure.
import Link from "next/link";
import type { ReactNode } from "react";
import { DemoBar } from "@/components/demo/demo-bar";
import { AboutDemo, Welcome } from "@/components/demo/welcome";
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
  const { story } = merchant.demo;
  return (
    <StoreProvider id={merchant.id}>
        <ShopProvider>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <DemoBar side="store" storeHref={merchant.base || "/"} studioHref={`/studio/${merchant.id}`}>
            {others.map((m) => (
              <Link key={m.id} href={m.base || "/"} className="underline-offset-4 hover:text-white hover:underline">
                Second store: {m.name}
              </Link>
            ))}
            {story && <AboutDemo />}
          </DemoBar>
          <p className="bg-ink px-4 py-2 text-center text-[12px] tracking-[0.14em] text-paper uppercase">
            Free delivery over {inr(merchant.delivery.freeOver)} · {merchant.delivery.returnsDays}-day returns
          </p>

          <SiteHeader />

          <div id="main" tabIndex={-1} className="outline-none">
            {children}
          </div>

          <footer className="px-6 py-10 text-center text-[12px] leading-relaxed text-stone">
            {merchant.name} is a fictional brand created to demonstrate Razorpay Muse. Products, prices, stock and checkout are demo data. Try-on pictures are style previews, not a promise of fit.
          </footer>

          <FloatingMuse />
          <ShopToast />
          <ShopDrawer />
          <TryOnHost />
          {story && <Welcome merchantId={merchant.id} story={story} />}
        </ShopProvider>
    </StoreProvider>
  );
}
