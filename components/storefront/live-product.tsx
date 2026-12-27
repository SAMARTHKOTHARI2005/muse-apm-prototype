"use client";
// One product's page, with whatever the merchant has changed in Studio: price, stock, or a product they imported.
import Link from "next/link";
import { CompleteTheLook, ProductBuyBox, RecentlyViewed } from "@/components/product/product-detail";
import { ProductCard } from "@/components/product/product-card";
import { ProductImage } from "@/components/product/product-image";
import { useStore } from "@/components/shop/store-context";

export function LiveProduct({ id }: { id: string }) {
  const { merchant, settings } = useStore();
  const home = merchant.base || "/";
  const p = merchant.products.find((x) => x.id === id.toUpperCase());
  if (!p)
    return (
      <main className="px-6 py-28 text-center">
        <h1 className="font-display text-[36px]">We couldn&apos;t find that piece.</h1>
        <p className="mt-2 text-[15px] text-graphite">It may have been taken off sale.</p>
        <Link href={home} className="mt-6 inline-flex min-h-12 items-center border border-ink px-6 text-[14px] hover:bg-ink hover:text-paper">See the collection</Link>
      </main>
    );
  const related = merchant.products.filter((x) => x.active && x.id !== p.id && x.category === p.category).slice(0, 4);

  return (
    <main>
      <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-8">
        <nav aria-label="Breadcrumb" className="text-[12px] text-stone">
          <Link href={home} className="hover:text-ink">
            Home
          </Link>
          <span className="mx-2">/</span>
          <Link href={`${home}#collection`} className="hover:text-ink">
            {p.category}
          </Link>
          <span className="mx-2">/</span>
          <span className="text-ink">{p.name}</span>
        </nav>
      </div>

      <section className="mx-auto grid max-w-[1440px] gap-8 px-4 pb-16 pt-6 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div className="lg:sticky lg:top-[calc(96px+var(--demo-bar))] lg:self-start">
          <div className="relative aspect-square overflow-hidden bg-studio">
            <ProductImage product={p} priority sizes="(max-width: 1023px) 100vw, 55vw" />
          </div>
        </div>
        <ProductBuyBox id={p.id} />
      </section>

      {!settings.paused && <CompleteTheLook id={p.id} />}

      {related.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pb-20 sm:px-8">
          <h2 className="mb-8 font-display text-[36px] leading-none sm:text-[44px]">More {p.category.toLowerCase()}</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-4">
            {related.map((r) => (
              <ProductCard key={r.id} product={r} />
            ))}
          </div>
        </section>
      )}

      <RecentlyViewed id={p.id} />
    </main>
  );
}
