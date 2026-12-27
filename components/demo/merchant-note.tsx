"use client";
// Under Muse's answer: the same request from the merchant's side. Part of the demo, so it never shows in the installed widget.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/components/shop/store-context";
import { getProduct } from "@/lib/catalogue";
import { lostLooksHref } from "@/lib/demo-story";
import type { Brief, LookView } from "@/lib/types";

export function MerchantNote({ brief, looks }: { brief: Brief; looks: LookView[] }) {
  const { merchant } = useStore();
  const embedded = usePathname().startsWith("/embed");
  if (embedded || !brief.occasion) return null;

  const approved = looks.find((l) => l.edit);
  const cost = (l: LookView) => l.edit?.price ?? l.ids.reduce((n, id) => n + (getProduct(id)?.price ?? 0), 0);
  const missed = brief.budget !== null && looks.every((l) => cost(l) > brief.budget!);
  const href = approved ? `/studio/${merchant.id}/sets` : lostLooksHref(merchant.id, brief.occasion, brief.budget);
  if (!missed)
    return (
      <p className="flex flex-wrap items-center justify-between gap-x-4 rounded-2xl border border-line bg-white px-4 py-1.5 text-[13px] text-graphite">
        {approved ? `${merchant.name} approved this set in Muse Studio.` : `${merchant.name} sees requests like this in Muse Studio.`}
        <Link href={href} className="flex min-h-10 items-center font-medium text-clay underline underline-offset-4">
          See the merchant side
        </Link>
      </p>
    );
  return (
    <aside aria-label="The merchant side" className="on-dark rounded-2xl bg-night p-4 text-paper sm:p-5">
      <p className="text-[17px] font-medium leading-snug">Now see this from the merchant&apos;s side</p>
      <p className="mt-1 text-[14px] leading-relaxed text-paper/80">
        In most stores this shopper leaves and nobody learns why. Muse Studio shows {merchant.name} what people couldn&apos;t find, and what to do about it.
      </p>
      <Link href={href} className="mt-3.5 flex min-h-11 items-center justify-center rounded-xl bg-paper px-5 text-[14px] font-medium text-ink hover:bg-sand">
        Open Muse Studio
      </Link>
      <p className="mt-2.5 text-[12px] text-paper/70">Demo note. Real shoppers wouldn&apos;t see this.</p>
    </aside>
  );
}
