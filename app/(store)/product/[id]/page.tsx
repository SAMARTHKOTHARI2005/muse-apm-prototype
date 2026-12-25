import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompleteTheLook, ProductBuyBox, RecentlyViewed } from "@/components/product/product-detail";
import { ProductCard } from "@/components/product/product-card";
import { ProductImage } from "@/components/product/product-image";
import { getProduct, products } from "@/lib/catalogue";

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id.toLowerCase() }));
}

export async function generateMetadata({ params }: PageProps<"/product/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = getProduct(id.toUpperCase());
  return { title: p ? `${p.name} · Urban Theory` : "Urban Theory" };
}

export default async function ProductPage({ params }: PageProps<"/product/[id]">) {
  const { id } = await params;
  const p = getProduct(id.toUpperCase());
  if (!p) notFound();
  const related = products.filter((x) => x.active && x.id !== p.id && x.category === p.category).slice(0, 4);

  return (
    <main>
      <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-8">
        <nav aria-label="Breadcrumb" className="text-[12px] text-stone">
          <Link href="/" className="hover:text-ink">
            Home
          </Link>
          <span className="mx-2">/</span>
          <Link href={`/#collection`} className="hover:text-ink">
            {p.category}
          </Link>
          <span className="mx-2">/</span>
          <span className="text-ink">{p.name}</span>
        </nav>
      </div>

      <section className="mx-auto grid max-w-[1440px] gap-8 px-4 pb-16 pt-6 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div className="lg:sticky lg:top-[96px] lg:self-start">
          <div className="relative aspect-square overflow-hidden bg-studio">
            <ProductImage product={p} priority sizes="(max-width: 1023px) 100vw, 55vw" />
          </div>
        </div>
        <ProductBuyBox id={p.id} />
      </section>

      <CompleteTheLook id={p.id} />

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
