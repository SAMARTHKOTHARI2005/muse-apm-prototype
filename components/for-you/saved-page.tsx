"use client";
// Hearted pieces and saved looks, kept in this browser.
import { useStore } from "@/components/shop/store-context";
import Link from "next/link";
import { ProductCard } from "@/components/product/product-card";
import { useShop } from "@/components/shop/shop-provider";
import { HeartIcon } from "@/components/ui/icons";
import { getProduct } from "@/lib/catalogue";
import { useLocal } from "@/lib/client/local-store";
import type { Product } from "@/lib/types";

const NO_LOOKS: { key: string }[] = [];

export function SavedPage() {
  const { keys, at } = useStore();
  const shop = useShop();
  const [looks] = useLocal<{ key: string }[]>(keys.saved, NO_LOOKS);
  const items = shop.wishlist.map((id) => getProduct(id)).filter((p): p is Product => !!p);

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 sm:py-16">
      <p className="eyebrow text-clay">Saved</p>
      <h1 className="mt-3 font-display text-[44px] leading-none sm:text-[60px]">Pieces you love.</h1>
      {looks.length > 0 && (
        <p className="mt-4 text-[15px] text-graphite">
          You also have {looks.length} saved {looks.length === 1 ? "look" : "looks"} in{" "}
          <Link href={at("/for-you")} className="text-clay underline underline-offset-4">
            For you
          </Link>
          .
        </p>
      )}
      {items.length === 0 ? (
        <div className="mt-12 flex flex-col items-start gap-4 border border-line bg-white/60 p-8 sm:max-w-xl">
          <HeartIcon size={28} className="text-stone" />
          <p className="font-display text-[28px] leading-tight">Nothing saved yet.</p>
          <p className="text-[15px] text-graphite">Tap the heart on any piece to keep it here while you decide.</p>
          <Link href={`${at("/")}#collection`} className="mt-2 bg-ink px-6 py-3.5 text-[12px] tracking-[0.12em] text-paper uppercase">
            Browse the collection
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </section>
  );
}
