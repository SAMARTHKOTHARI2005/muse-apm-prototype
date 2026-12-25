"use client";
// Muse Studio: where the merchant reviews what shoppers asked for, and approves, edits, pauses or dismisses Muse's suggestions.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocal, type MuseEvent } from "@/lib/client/local-store";
import { storeFor } from "@/components/shop/store-context";
import { defaultMerchant, merchantById } from "@/lib/merchants";
import { inr } from "@/lib/explain";
import type { StudioStats } from "@/lib/studio/opportunities";
import type { Edit } from "@/lib/types";
import { OpportunityCard, type EditOutcome, type OppView } from "./opportunity-card";

const NO_EDITS: Edit[] = [];
const NO_EVENTS: MuseEvent[] = [];
const NO_STATUS: Record<string, "dismissed" | "sent"> = {};
const NO_GUARDS = { paused: false };

interface StudioData {
  stats: StudioStats;
  opportunities: OppView[];
  ai: "gemini" | "rules";
  reason?: string;
  recent: { text: string; at: string }[];
}

const NAV = ["Home", "Payments", "Checkout", "Customers", "Reports"];

export function StudioApp({ merchantId }: { merchantId: string }) {
  const { merchant, keys } = useMemo(() => storeFor(merchantById(merchantId) ?? defaultMerchant), [merchantId]);
  const [edits, setEdits] = useLocal<Edit[]>(keys.edits, NO_EDITS);
  const [events] = useLocal<MuseEvent[]>(keys.events, NO_EVENTS);
  const [status, setStatus] = useLocal<Record<string, "dismissed" | "sent">>(keys.studio, NO_STATUS);
  const [guards, setGuards] = useLocal(keys.guardrails, NO_GUARDS);
  const [data, setData] = useState<StudioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const liveBriefs = useMemo(
    () =>
      events
        .filter((e) => e.type === "brief" && e.data?.occasion)
        .map((e) => ({ text: e.data?.text, occasion: e.data?.occasion, budget: e.data?.budget, at: new Date(e.t).toISOString() })),
    [events],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/studio", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ merchant: merchant.id, live: liveBriefs }) });
      if (!res.ok) throw new Error();
      setData((await res.json()) as StudioData);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [liveBriefs, merchant]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(t);
    // Load once on open; "Refresh" re-runs with the latest storefront briefs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const outcomeFor = (editId: string): EditOutcome => {
    const o: EditOutcome = { shown: 0, added: 0, orders: 0, revenue: 0 };
    for (const e of events) {
      if (e.type === "edit_shown" && e.data?.editId === editId) o.shown++;
      if (e.type === "add_look" && e.data?.editId === editId) o.added++;
      if (e.type === "purchase" && Array.isArray(e.data?.editIds) && (e.data.editIds as string[]).includes(editId)) {
        o.orders++;
        o.revenue += Number(e.data?.total ?? 0);
      }
    }
    return o;
  };

  const upsert = (edit: Edit) => setEdits((all) => [...all.filter((e) => e.id !== edit.id), edit]);
  const liveCount = edits.filter((e) => e.active).length;
  const s = data?.stats;

  return (
    <div className="min-h-screen bg-[#f4f5f8] font-sans text-[#0f172a]">
      <div className="flex">
        <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col border-r border-[#e3e6ec] bg-white px-4 py-5 lg:flex">
          <p className="px-2 text-[15px] font-semibold tracking-tight">
            Razorpay <span className="font-normal text-[#6b7280]">Dashboard</span>
          </p>
          <span className="mx-2 mt-1 w-fit rounded bg-[#eef2ff] px-1.5 py-0.5 text-[12px] font-medium text-[#3730a3]">CONCEPT</span>
          <nav className="mt-6 space-y-0.5 text-[14px]">
            {NAV.map((n) => (
              <span key={n} className="block cursor-not-allowed rounded-md px-2 py-1.5 text-[#9ca3af]">
                {n}
              </span>
            ))}
            <span className="mt-2 block rounded-md bg-[#eff4ff] px-2 py-1.5 font-medium text-[#1d4ed8]">Muse Studio</span>
            {["Opportunities", "Sets", "Guardrails"].map((n) => (
              <a key={n} href={`#${n.toLowerCase()}`} className="block rounded-md py-1.5 pl-5 pr-2 text-[13px] text-[#374151] hover:bg-[#f6f7f9]">
                {n}
              </a>
            ))}
          </nav>
          <div className="mt-auto rounded-lg bg-[#f6f7f9] p-3 text-[12px] text-[#4b5563]">
            <p className="font-medium text-[#111827]">{merchant.name}</p>
            <p>Menswear · D2C · demo merchant</p>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="sticky top-0 z-10 border-b border-[#e3e6ec] bg-white/90 px-5 py-4 backdrop-blur sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-[20px] font-semibold tracking-tight">Muse Studio</h1>
                <p className="text-[13px] text-[#6b7280]">What your shoppers asked Muse for, and what to do about it · last 7 days</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => void load()} disabled={loading} className="rounded-lg border border-[#e3e6ec] bg-white px-3 py-2 text-[13px] hover:bg-[#f6f7f9] disabled:opacity-50">
                  {loading ? "Analysing…" : "Refresh"}
                </button>
                <Link href={merchant.base || "/"} className="rounded-lg bg-[#0f172a] px-3 py-2 text-[13px] text-white">
                  Open storefront →
                </Link>
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-[1180px] space-y-8 px-5 py-6 sm:px-8">
            <p className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-4 py-2.5 text-[13px] text-[#92400e]">
              Illustrative demo data: {s ? s.sessions - s.liveSessions : "360"} synthetic shopper sessions
              {s?.liveSessions ? ` plus ${s.liveSessions} from this browser's storefront` : ""}. Not connected to a live merchant account. Orders and revenue
              are simulated.
            </p>

            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ["Muse conversations", s ? String(s.sessions) : "–", "Shoppers who described what they needed"],
                ["Got a complete look", s ? `${Math.round((s.served / s.sessions) * 100)}%` : "–", s ? `${s.sessions - s.served} left with nothing to buy` : ""],
                ["Muse-assisted orders", s ? String(s.orders) : "–", "Simulated, served sessions only"],
                ["Average order value", s ? inr(s.aov) : "–", "Muse-assisted, simulated"],
              ].map(([k, v, d]) => (
                <div key={k} className="rounded-xl border border-[#e3e6ec] bg-white p-4">
                  <p className="text-[12px] text-[#6b7280]">{k}</p>
                  <p className="mt-1 text-[26px] font-semibold tabular-nums tracking-tight">{v}</p>
                  <p className="mt-0.5 text-[12px] text-[#9ca3af]">{d}</p>
                </div>
              ))}
            </section>

            <section id="opportunities">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-[17px] font-semibold">Lost looks</h2>
                  <p className="text-[13px] text-[#6b7280]">Demand Muse heard but couldn&apos;t serve from your catalogue. Review, change or approve each suggestion.</p>
                </div>
                {data && (
                  <p className="text-[12px] text-[#6b7280]">
                    {data.ai === "gemini" ? "Insights written by Gemini" : `Basic mode${data.reason ? ` (${data.reason})` : ""}`} · every number computed by code
                  </p>
                )}
              </div>

              {failed && <p className="rounded-lg bg-white p-6 text-[14px] text-[#b91c1c]">Couldn&apos;t load insights. Try Refresh.</p>}
              {!data && loading && (
                <div className="space-y-4">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-[380px] animate-pulse rounded-xl border border-[#e3e6ec] bg-white" />
                  ))}
                </div>
              )}
              {data && (
                <div className="space-y-5">
                  {data.opportunities.map((o, i) => (
                    <OpportunityCard
                      key={o.id}
                      opp={o}
                      ai={data.ai}
                      lead={i === 0}
                      edit={edits.find((e) => e.id === `edit-${o.id}`)}
                      status={status[o.id] ?? "open"}
                      outcome={outcomeFor(`edit-${o.id}`)}
                      onApprove={upsert}
                      onToggle={(e) => upsert({ ...e, active: !e.active })}
                      onDismiss={() => setStatus((st) => ({ ...st, [o.id]: "dismissed" }))}
                      onSend={() => setStatus((st) => ({ ...st, [o.id]: "sent" }))}
                    />
                  ))}
                  {data.opportunities.length === 0 && <p className="rounded-lg bg-white p-6 text-[14px]">No lost looks this week. Muse served every brief.</p>}
                </div>
              )}
            </section>

            <section id="sets" className="rounded-xl border border-[#e3e6ec] bg-white p-6">
              <h2 className="text-[17px] font-semibold">Sets on your storefront</h2>
              <p className="text-[13px] text-[#6b7280]">Approved sets lead Muse&apos;s results for matching briefs. Pause any time.</p>
              {edits.length === 0 ? (
                <p className="mt-4 text-[14px] text-[#6b7280]">None yet. Approve a suggestion above.</p>
              ) : (
                <ul className="mt-4 divide-y divide-[#eef0f4]">
                  {edits.map((e) => {
                    const o = outcomeFor(e.id);
                    return (
                      <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="text-[14px] font-medium">{e.name}</p>
                          <p className="text-[12px] text-[#6b7280]">
                            {e.productIds.length} pieces · {e.discountPct}% off · {o.shown} shown · {o.added} added · {o.orders} orders
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`rounded-full px-2.5 py-1 text-[12px] ${e.active ? "bg-[#effaf4] text-[#14633f]" : "bg-[#f3f4f6] text-[#6b7280]"}`}>
                            {e.active ? "Live" : "Paused"}
                          </span>
                          <button type="button" onClick={() => upsert({ ...e, active: !e.active })} className="text-[13px] text-[#2563eb]">
                            {e.active ? "Pause" : "Resume"}
                          </button>
                          <button type="button" onClick={() => setEdits((all) => all.filter((x) => x.id !== e.id))} className="text-[13px] text-[#6b7280]">
                            Remove
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section id="guardrails" className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
              <div className="rounded-xl border border-[#e3e6ec] bg-white p-6">
                <h2 className="text-[17px] font-semibold">Guardrails</h2>
                <p className="text-[13px] text-[#6b7280]">Rules Muse cannot break, enforced in code rather than by the AI.</p>
                <ul className="mt-4 space-y-3 text-[14px]">
                  {[
                    [`Set discounts never exceed ${merchant.discountCap}%`, "Suggestions and approvals are both capped"],
                    ["Only in-stock catalogue products", "Every piece, price and size is checked before a shopper sees it"],
                    ["Shopper budgets are hard limits", "Muse shows fewer looks rather than going over"],
                    ["Nothing goes live without your approval", "Muse drafts; you publish, pause or remove"],
                  ].map(([t, d]) => (
                    <li key={t} className="flex gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#effaf4] text-[12px] text-[#14633f]">✓</span>
                      <span>
                        <span className="block">{t}</span>
                        <span className="block text-[12px] text-[#6b7280]">{d}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <label className="mt-5 flex items-center justify-between rounded-lg border border-[#e3e6ec] p-3">
                  <span>
                    <span className="block text-[14px] font-medium">Pause Muse on the storefront</span>
                    <span className="block text-[12px] text-[#6b7280]">Shoppers see your normal store; nothing else changes</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={guards.paused}
                    onChange={(e) => setGuards({ ...guards, paused: e.target.checked })}
                    className="h-5 w-9 cursor-pointer accent-[#2563eb]"
                  />
                </label>
              </div>
              <div className="rounded-xl border border-[#e3e6ec] bg-white p-6">
                <h2 className="text-[17px] font-semibold">Live from your storefront</h2>
                <p className="text-[13px] text-[#6b7280]">Briefs typed in this browser&apos;s demo store, included on Refresh</p>
                {data?.recent.length ? (
                  <ul className="mt-4 space-y-2">
                    {data.recent.map((r) => (
                      <li key={r.at + r.text} className="rounded-lg bg-[#f6f7f9] px-3 py-2 text-[13px] text-[#374151]">
                        “{r.text}”
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-[13px] text-[#6b7280]">Nothing yet. Ask Muse something on the storefront, then refresh.</p>
                )}
                {liveCount > 0 && <p className="mt-4 text-[12px] text-[#6b7280]">{liveCount} set{liveCount > 1 ? "s" : ""} live.</p>}
              </div>
            </section>

            <p className="pb-8 text-center text-[12px] text-[#9ca3af]">
              Razorpay Muse · concept prototype for an APM assignment. Not a Razorpay product. {merchant.name} is fictional.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
