"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import type { OpportunityWords } from "@/lib/ai/merchant-words";
import { getProduct, merchantOf } from "@/lib/catalogue";
import { discountCap } from "@/lib/edits";
import { inr } from "@/lib/explain";
import type { Opportunity } from "@/lib/studio/opportunities";
import type { Edit, Product } from "@/lib/types";

export type OppView = Opportunity & { words: OpportunityWords };

export interface EditOutcome {
  shown: number;
  added: number;
  orders: number;
  revenue: number;
}

const lakh = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(2)}L` : inr(n));

export function OpportunityCard({
  opp,
  ai,
  edit,
  status,
  outcome,
  onApprove,
  onToggle,
  onDismiss,
  onSend,
  lead,
}: {
  opp: OppView;
  ai: "gemini" | "rules";
  edit: Edit | undefined;
  status: "open" | "dismissed" | "sent";
  outcome: EditOutcome;
  onApprove: (edit: Edit) => void;
  onToggle: (edit: Edit) => void;
  onDismiss: () => void;
  onSend: () => void;
  lead: boolean;
}) {
  const p = opp.proposal;
  const items = useMemo(() => (p.kind === "edit" ? p.productIds.map((id) => getProduct(id)).filter((x): x is Product => !!x) : []), [p]);
  const [name, setName] = useState(edit?.name ?? opp.words.editName);
  const [discount, setDiscount] = useState(edit?.discountPct ?? (p.kind === "edit" ? p.discountPct : 0));
  const listTotal = p.kind === "edit" ? p.listTotal : 0;
  const price = Math.round(listTotal * (1 - discount / 100));
  const covers = opp.lostBudgets.filter((b) => b >= price).length;
  const live = edit?.active;
  const cap = p.kind === "edit" ? discountCap(p.productIds) : 0;
  const storeHref = (p.kind === "edit" && merchantOf(p.productIds[0])?.base) || "/";

  if (status === "dismissed") return null;

  return (
    <article className={`overflow-hidden rounded-xl border bg-white ${live ? "border-[#1f8a5b]/50 ring-1 ring-[#1f8a5b]/20" : "border-[#e3e6ec]"}`}>
      <div className={`grid gap-0 ${lead ? "lg:grid-cols-[1.05fr_1fr]" : "lg:grid-cols-[1.05fr_1fr]"}`}>
        {/* Signal */}
        <div className="border-b border-[#eef0f4] p-6 lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#fff4e5] px-2.5 py-1 text-[12px] font-medium text-[#a15c00]">Lost looks</span>
            <span className="text-[12px] text-[#6b7280] capitalize">
              {opp.occasion === "date" ? "Evening out" : opp.occasion}
              {opp.kurta ? " · kurta" : ""} · {opp.band}
            </span>
          </div>
          <h3 className="mt-3 text-[19px] font-semibold leading-snug text-[#0f172a]">{opp.words.headline}</h3>

          <dl className="mt-4 grid grid-cols-3 gap-3">
            {[
              ["Asked Muse", String(opp.asked)],
              ["Got no look", String(opp.lost)],
              ["Stated budgets", lakh(opp.stake)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-[#f6f7f9] px-3 py-2.5">
                <dt className="text-[12px] text-[#6b7280]">{k}</dt>
                <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[#0f172a]">{v}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-4 text-[14px] leading-relaxed text-[#374151]">{opp.words.insight}</p>

          <p className="mt-5 text-[12px] font-medium tracking-wide text-[#6b7280] uppercase">What shoppers typed</p>
          <ul className="mt-2 space-y-1.5">
            {opp.samples.slice(0, lead ? 4 : 2).map((s) => (
              <li key={s} className="border-l-2 border-[#e3e6ec] pl-3 text-[13px] italic text-[#4b5563]">
                “{s}”
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[12px] text-[#9ca3af]">Found by replaying each brief through your current catalogue and the outfit engine.</p>
        </div>

        {/* Action */}
        <div className="bg-[#fbfbfc] p-6">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-medium tracking-wide text-[#6b7280] uppercase">Muse suggests</p>
            <span className="flex items-center gap-1.5 text-[12px] text-[#6b7280]">
              <span className={`h-1.5 w-1.5 rounded-full ${ai === "gemini" ? "bg-[#2563eb]" : "bg-[#cbd5e1]"}`} />
              {ai === "gemini" ? "Drafted by Gemini" : "Drafted by rules"} · numbers by code
            </span>
          </div>

          {p.kind === "edit" ? (
            <>
              <label className="mt-3 block">
                <span className="text-[12px] text-[#6b7280]">Create a set called</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 32))}
                  disabled={live}
                  className="mt-1 w-full rounded-lg border border-[#e3e6ec] bg-white px-3 py-2 text-[15px] font-medium text-[#0f172a] outline-none focus:border-[#2563eb] disabled:bg-[#f6f7f9]"
                />
              </label>

              <ul className="mt-3 grid grid-cols-3 gap-2">
                {items.map((it) => (
                  <li key={it.id}>
                    <div className="relative aspect-square overflow-hidden rounded-md bg-studio">
                      <ProductImage product={it} sizes="120px" />
                    </div>
                    <p className="mt-1.5 line-clamp-1 text-[12px] text-[#111827]">{it.name}</p>
                    <p className="text-[12px] tabular-nums text-[#6b7280]">{inr(it.price)}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[13px] leading-relaxed text-[#4b5563]">{opp.words.rationale}</p>

              <div className="mt-4 rounded-lg border border-[#e3e6ec] bg-white p-4">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[#6b7280]">Set discount</span>
                  <span className="font-semibold tabular-nums">{discount}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={cap}
                  value={discount}
                  disabled={live}
                  onChange={(e) => setDiscount(Number(e.target.value))}
                  aria-label="Set discount"
                  className="mt-2 w-full accent-[#2563eb]"
                />
                <p className="mt-1 text-[12px] text-[#9ca3af]">Your guardrail caps set discounts at {cap}%.</p>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <p className="text-[12px] text-[#6b7280]">Set price</p>
                    <p className="text-[22px] font-semibold tabular-nums text-[#0f172a]">
                      {inr(price)} <span className="text-[13px] font-normal text-[#9ca3af] line-through">{inr(listTotal)}</span>
                    </p>
                  </div>
                  <p className="max-w-[150px] text-right text-[12px] leading-snug text-[#374151]">
                    <span className="text-[18px] font-semibold tabular-nums text-[#1f8a5b]">{covers}</span> of {opp.lost} lost shoppers could afford it
                  </p>
                </div>
              </div>

              {live ? (
                <div className="mt-4 rounded-lg border border-[#1f8a5b]/30 bg-[#effaf4] p-4">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-2 text-[14px] font-medium text-[#14633f]">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1f8a5b] opacity-60" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#1f8a5b]" />
                      </span>
                      Live on your storefront
                    </p>
                    <button type="button" onClick={() => edit && onToggle(edit)} className="text-[13px] text-[#14633f] underline underline-offset-4">
                      Pause
                    </button>
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    {[
                      ["Shown", outcome.shown],
                      ["Added to bag", outcome.added],
                      ["Orders", outcome.orders],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-md bg-white py-2">
                        <dd className="text-[18px] font-semibold tabular-nums">{v}</dd>
                        <dt className="text-[12px] text-[#6b7280]">{k}</dt>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-2 text-[12px] text-[#4b5563]">
                    Counted from this demo&apos;s storefront sessions. In production, Muse would rank the set by how it converts and how often it is
                    returned, and flag it to you if it underperforms.
                  </p>
                  <Link href={storeHref} className="mt-3 inline-block text-[13px] font-medium text-[#2563eb]">
                    See it on the storefront →
                  </Link>
                </div>
              ) : (
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onApprove({
                        id: `edit-${opp.id}`,
                        name: name.trim() || opp.words.editName,
                        occasion: opp.occasion,
                        productIds: p.productIds,
                        discountPct: discount,
                        active: true,
                      })
                    }
                    className="flex-1 rounded-lg bg-[#2563eb] px-4 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#1d4ed8]"
                  >
                    {edit ? "Resume set" : "Approve & publish set"}
                  </button>
                  <button type="button" onClick={onDismiss} className="rounded-lg border border-[#e3e6ec] bg-white px-4 text-[14px] text-[#374151] hover:bg-[#f6f7f9]">
                    Dismiss
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <p className="mt-3 text-[15px] font-medium text-[#0f172a]">Fill a price gap in the catalogue</p>
              <p className="mt-2 text-[13px] leading-relaxed text-[#4b5563]">{opp.words.rationale}</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-white p-3 ring-1 ring-[#e3e6ec]">
                  <p className="text-[12px] text-[#6b7280]">Cheapest complete look</p>
                  <p className="text-[18px] font-semibold tabular-nums">{p.cheapest ? inr(p.cheapest) : "None"}</p>
                </div>
                <div className="rounded-lg bg-white p-3 ring-1 ring-[#e3e6ec]">
                  <p className="text-[12px] text-[#6b7280]">Typical budget</p>
                  <p className="text-[18px] font-semibold tabular-nums">{inr(p.medianBudget)}</p>
                </div>
              </div>
              {status === "sent" ? (
                <p className="mt-4 text-[13px] font-medium text-[#14633f]">Sent to merchandising ✓</p>
              ) : (
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={onSend} className="flex-1 rounded-lg bg-[#0f172a] px-4 py-2.5 text-[14px] font-medium text-white">
                    Send to merchandising
                  </button>
                  <button type="button" onClick={onDismiss} className="rounded-lg border border-[#e3e6ec] bg-white px-4 text-[14px] text-[#374151]">
                    Dismiss
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
