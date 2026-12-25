"use client";
import Link from "next/link";
import { ProductImage } from "@/components/product/product-image";
import { editBlocks, editItems, editPrice, setTotal } from "@/lib/edits";
import { inr } from "@/lib/explain";
import { useStudio } from "../context";
import { Card, Empty, LINK, Tag } from "../ui";

export function SetsView() {
  const { merchant, edits, upsert, removeEdit, outcomeFor } = useStudio();
  return (
    <Card title="Your sets" note="A live set comes first when a shopper's request, budget and size all match it. The discount applies itself when every piece is in the bag.">
      {edits.length === 0 ? (
        <Empty>
          No sets yet. Approve a suggestion in{" "}
          <Link href={`/studio/${merchant.id}/insights`} className={LINK}>
            Insights
          </Link>{" "}
          and it goes live in your store.
        </Empty>
      ) : (
        <ul className="-my-5 divide-y divide-[#eef0f4]">
          {edits.map((e) => {
            const o = outcomeFor(e.id);
            const blocks = editBlocks(e, merchant);
            return (
              <li key={e.id} className="grid gap-4 py-5 md:grid-cols-[auto_1fr_auto] md:items-center">
                <div className="flex gap-1.5">
                  {editItems(e).map((p) => (
                    <div key={p.id} title={p.name} className="relative h-20 w-16 overflow-hidden rounded-md bg-studio">
                      <ProductImage product={p} sizes="64px" />
                    </div>
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] font-medium">
                    {e.name}
                    {!e.active ? <Tag>Paused</Tag> : blocks.length ? <Tag tone="warn">Not running</Tag> : <Tag tone="good">Live</Tag>}
                  </p>
                  <p className="mt-1 text-[13px] text-[#4b5563]">
                    {inr(editPrice(e))} instead of {inr(setTotal(e))}, {e.discountPct}% off
                  </p>
                  {e.active && blocks.length > 0 && <p className="mt-1 text-[13px] text-[#8a4b00]">{blocks.join(". ")}.</p>}
                  <p className="mt-1 text-[13px] text-[#5b6475]">
                    In this browser: shown {o.shown}, added to bag {o.added}, ordered {o.orders}
                  </p>
                </div>
                <div className="flex gap-5">
                  <button type="button" onClick={() => upsert({ ...e, active: !e.active })} className={LINK}>
                    {e.active ? "Pause" : "Resume"}
                  </button>
                  <button type="button" onClick={() => removeEdit(e.id)} className="text-[13px] font-medium text-[#a11c1c] underline-offset-4 hover:underline">
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
