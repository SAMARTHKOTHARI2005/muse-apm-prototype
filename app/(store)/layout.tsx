import Link from "next/link";
import { ShopDrawer } from "@/components/shop/shop-drawer";
import { ShopProvider } from "@/components/shop/shop-provider";
import { ShopToast, TryOnHost } from "@/components/shop/shop-overlays";
import { FloatingMuse, HeaderActions, NavLinks, PrototypeBar } from "@/components/storefront/storefront-parts";

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <ShopProvider>
      <div className="bg-ink px-4 py-2.5 text-center text-[11px] tracking-[0.16em] text-paper uppercase">Free delivery on orders above ₹2,999 · Easy 15-day returns</div>

      <header className="sticky top-0 z-40 border-b border-line bg-paper/92 backdrop-blur-md">
        <div className="mx-auto grid h-[72px] max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-8">
          <nav aria-label="Main" className="hidden gap-7 text-[12px] lg:flex">
            <NavLinks />
          </nav>
          <Link href="/for-you" className="text-[12px] tracking-[0.12em] uppercase lg:hidden">
            For you
          </Link>
          <Link href="/" className="col-start-2 text-center" aria-label="Urban Theory home">
            <span className="block text-[19px] font-medium tracking-[0.28em] sm:text-[22px]">URBAN THEORY</span>
            <span className="block text-[9px] tracking-[0.42em] text-stone">DRESS WITH INTENT</span>
          </Link>
          <div className="col-start-3 flex justify-end">
            <HeaderActions />
          </div>
        </div>
      </header>

      {children}

      <footer className="px-6 py-10 text-center text-[12px] leading-relaxed text-stone">
        Urban Theory is a fictional brand created to demonstrate Razorpay Muse. Products, prices and stock are demo data.
      </footer>

      <FloatingMuse />
      <PrototypeBar />
      <ShopToast />
      <ShopDrawer />
      <TryOnHost />
    </ShopProvider>
  );
}
