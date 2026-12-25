import { ShopDrawer } from "@/components/shop/shop-drawer";
import { ShopProvider } from "@/components/shop/shop-provider";
import { ShopToast, TryOnHost } from "@/components/shop/shop-overlays";
import { SiteHeader } from "@/components/storefront/site-header";
import Link from "next/link";
import { FloatingMuse } from "@/components/storefront/storefront-parts";

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <ShopProvider>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div className="on-dark bg-ink text-paper">
        <div className="mx-auto flex max-w-[1440px] items-center justify-center gap-4 px-4 py-2 text-[12px] sm:justify-between sm:px-8">
          <span className="hidden text-paper/70 sm:inline">Razorpay Muse prototype · demo store</span>
          <span className="tracking-[0.14em] uppercase">Free delivery over ₹2,999 · 15-day returns</span>
          <Link href="/studio" className="hidden items-center gap-1.5 underline-offset-4 hover:underline sm:flex">
            Merchant view: Muse Studio →
          </Link>
        </div>
      </div>

      <SiteHeader />

      <div id="main" tabIndex={-1} className="outline-none">
        {children}
      </div>

      <footer className="px-6 py-10 text-center text-[12px] leading-relaxed text-stone">
        Urban Theory is a fictional brand created to demonstrate Razorpay Muse. Products, prices and stock are demo data.
      </footer>

      <FloatingMuse />
      <ShopToast />
      <ShopDrawer />
      <TryOnHost />
    </ShopProvider>
  );
}
