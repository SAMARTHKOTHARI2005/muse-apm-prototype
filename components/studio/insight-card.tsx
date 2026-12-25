"use client";
import Link from "next/link";
import { ProductImage } from "@/components/product/product-image";
import { getProduct } from "@/lib/catalogue";
import type { Insight } from "@/lib/studio/insights";
import type { Product } from "@/lib/types";
import { useStudio } from "./context";
import { LINK, PRIMARY, SECONDARY, Tag } from "./ui";

/** One finding: what happened, why it matters, what to do, and a button that does it. */
export function InsightCard({ insight: x, onDismiss }: { insight: Insight; onDismiss?: () => void }) {
  const { merchant, catalogue, changeCatalogue, at } = useStudio();
  const items = x.products.map(getProduct).filter((p): p is Product => !!p);
  const a = x.action;
  const paired = a.kind === "pair" && !!catalogue.edits[a.a]?.pairs?.includes(a.b);
  const setPair = (on: boolean) => {
    if (a.kind !== "pair") return;
    changeCatalogue((now) => {
      const mine = now.edits[a.a] ?? {};
      const others = (mine.pairs ?? getProduct(a.a)?.pairs ?? []).filter((id) => id !== a.b);
      return { ...now, edits: { ...now.edits, [a.a]: { ...mine, pairs: on ? [a.b, ...others] : others } } };
    });
  };
  const where = a.kind === "edit" ? `?edit=${a.id}` : a.kind === "browse" ? (a.filter === "import" ? "#import" : `?show=${a.filter}`) : "";

  return (
    <article className="rounded-xl border border-[#e3e6ec] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-[320px]">
          <Tag tone="info">{x.topic}</Tag>
          <h3 className="mt-2.5 text-[18px] font-semibold leading-snug">{x.title}</h3>
        </div>
        {items.length > 0 && (
          <div className="flex gap-1.5">
            {items.map((p) => (
              <span key={p.id} title={p.name} className="relative h-16 w-14 overflow-hidden rounded-md bg-studio">
                <ProductImage product={p} sizes="56px" />
              </span>
            ))}
          </div>
        )}
      </div>
      <dl className="mt-4 grid gap-x-8 gap-y-4 text-[14px] leading-relaxed text-[#374151] md:grid-cols-3">
        {([["What we saw", x.observed], ["Why it matters", x.why], ["What to do", x.next]] as const).map(([k, v]) => (
          <div key={k}>
            <dt className="font-medium text-[#0f172a]">{k}</dt>
            <dd className="mt-0.5">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {a.kind === "pair" ? (
          paired ? (
            <>
              <Tag tone="good">Paired</Tag>
              <p role="status" className="text-[13px] text-[#4b5563]">
                Muse now favours these together.{" "}
                <Link href={at("/")} className={LINK}>
                  See it in the store
                </Link>
              </p>
              <button type="button" onClick={() => setPair(false)} className={LINK}>
                Undo
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setPair(true)} className={PRIMARY}>
              {a.label}
            </button>
          )
        ) : (
          <Link href={`/studio/${merchant.id}/catalogue${where}`} className={PRIMARY}>
            {a.label}
          </Link>
        )}
        {onDismiss && !paired && (
          <button type="button" onClick={onDismiss} className={SECONDARY}>
            Dismiss
          </button>
        )}
      </div>
    </article>
  );
}
