"use client";
import Link from "next/link";
import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { editBlocks, editItems, editPrice, MAX_SETS, setTotal } from "@/lib/edits";
import { inr } from "@/lib/explain";
import type { Edit } from "@/lib/types";
import { useStudio } from "../context";
import { SetEditor } from "../set-editor";
import { Card, Empty, LINK, PRIMARY, Tag } from "../ui";

export function SetsView() {
  const { merchant, edits, upsert, removeEdit, outcomeFor } = useStudio();
  const [editing, setEditing] = useState<Edit | "new" | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const full = edits.length >= MAX_SETS;
  return (
    <Card
      title="Your sets"
      note="A live set comes first when a shopper's request, budget and size all match it. If two match, the bigger discount wins. The discount applies itself when every piece is in the bag."
      right={
        <button type="button" disabled={full} onClick={() => setEditing("new")} className={PRIMARY}>
          Create a set
        </button>
      }
    >
      {full && <p className="mb-5 text-[13px] text-[#5b6475]">That&apos;s the most a store can have ({MAX_SETS}). Remove one to add another.</p>}
      <p role="status" className={said ? "mb-5 rounded-lg bg-[#effaf4] px-4 py-3 text-[14px] text-[#14633f]" : "sr-only"}>
        {said}
      </p>
      {edits.length === 0 ? (
        <Empty>
          No sets yet. Create one, or approve a suggestion in{" "}
          <Link href={`/studio/${merchant.id}/insights`} className={LINK}>
            Insights
          </Link>
          .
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
                  {e.id.startsWith("own-") && (
                    <button type="button" onClick={() => setEditing(e)} className={LINK}>
                      Edit
                    </button>
                  )}
                  <button type="button" onClick={() => { setSaid(null); upsert({ ...e, active: !e.active }); }} className={LINK}>
                    {e.active ? "Pause" : "Resume"}
                  </button>
                  <button type="button" onClick={() => { setSaid(null); removeEdit(e.id); }} className="text-[13px] font-medium text-[#a11c1c] underline-offset-4 hover:underline">
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && (
        <SetEditor
          edit={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(e) => {
            setSaid(e.active ? `${e.name} is live. Muse offers it to the next shopper it suits.` : `${e.name} is saved, and still paused.`);
            setEditing(null);
          }}
        />
      )}
    </Card>
  );
}
