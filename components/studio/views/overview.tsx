"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { getProduct } from "@/lib/catalogue";
import { inr } from "@/lib/explain";
import type { Product } from "@/lib/types";
import { compare, runTest, TARGET_LIFT, verdict, visitorsNeeded } from "@/lib/studio/experiment";
import type { Bucket, Month, Totals } from "@/lib/studio/metrics";
import { usePlan } from "../use-plan";
import { useSetup } from "../use-setup";
import { Columns, Funnel, Meter, shortDay } from "../charts";
import { useStudio } from "../context";
import { InsightCard } from "../insight-card";
import { RangeBar } from "../range-bar";
import { Card, Empty, Figures, LINK, pct, plural, PRIMARY, Segmented, Tag, type Figure } from "../ui";

const n = (x: number) => x.toLocaleString("en-IN");
const MEASURES: { value: keyof Omit<Bucket, "day">; label: string; money?: boolean }[] = [
  { value: "sessions", label: "Visits" },
  { value: "tryOns", label: "Try-ons" },
  { value: "orders", label: "Orders" },
  { value: "revenue", label: "Revenue", money: true },
];

export const monthName = (m: Month["month"], long = false) => new Date(`${m}-15T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", month: long ? "long" : "short", year: long ? "numeric" : undefined });

export function Overview() {
  const { merchant, data, comparing, status, setStatus } = useStudio();
  const [measure, setMeasure] = useState<keyof Omit<Bucket, "day">>("sessions");
  const setup = useSetup();
  const plan = usePlan();
  const href = (view: string) => `/studio/${merchant.id}/${view}`;
  const was = comparing ? data?.was : null;
  const left = setup.filter((x) => !x.done).length;
  const top = data?.insights.find((i) => !status[i.id]);
  const chosen = MEASURES.find((m) => m.value === measure)!;

  const test = useMemo(() => {
    const arms = runTest(merchant, 56);
    const c = compare(arms);
    return { v: verdict(c, Math.min(arms[0].visitors, arms[1].visitors), visitorsNeeded(merchant.demo.test.rate[0], TARGET_LIFT)), per: c.revenue };
  }, [merchant]);

  const figure = (key: keyof Totals, label: string, note: string, show: (x: number) => string = n): Figure => ({ label, note, value: data ? show(data.now[key]) : "–", ...(data && was ? { now: data.now[key], was: was[key] } : {}) });

  return (
    <>
      <RangeBar />

      <LostLooks />

      <Card title="Engagement" note="How many people used Muse, and how far it got them.">
        <Figures
          items={[
            figure("sessions", "Muse visits", "Times a shopper opened Muse"),
            figure("shoppers", "Active shoppers", "Different people. One can visit more than once"),
            figure("completed", "Completed styling journeys", "Visits that ended in a full look they could buy"),
            figure("outfits", "Outfits generated", "Every complete look Muse showed"),
            figure("tryOns", "Try-ons completed", "Looks seen on a figure or photo"),
          ]}
        />
      </Card>

      <Card title="Commerce" note="What shoppers did after using Muse. Muse was involved; it may not be the reason." right={<Tag>Associated with Muse</Tag>}>
        <Figures
          items={[
            figure("added", "Products added", "Pieces put in the bag from a Muse look"),
            figure("checkouts", "Checkouts started", "Visits that went on to checkout"),
            figure("orders", "Orders", "Orders with at least one Muse piece"),
            figure("conversion", "Conversion rate", "Orders out of all Muse visits", (x) => `${(x * 100).toFixed(1)}%`),
            figure("aov", "Average order value", "Muse pieces only", inr),
            figure("itemsPerOrder", "Items per order", "Muse pieces only", (x) => x.toFixed(1)),
            figure("revenue", "Revenue", "The value of those Muse pieces", inr),
          ]}
        />
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card title="Over time" note={data?.time.unit === "week" ? "Each bar is a week, named by its first day." : "Each bar is a day."} right={<Segmented label="Measure" value={measure} options={MEASURES} onChange={setMeasure} />}>
          {data ? (
            <Columns
              measure={chosen.label}
              format={chosen.money ? inr : n}
              rows={data.time.buckets.map((b) => ({ key: b.day, label: shortDay(b.day), full: data.time.unit === "week" ? `Week from ${shortDay(b.day)}` : shortDay(b.day, true), value: b[measure] }))}
            />
          ) : (
            <Waiting />
          )}
        </Card>
        <Card title="From opening Muse to ordering" note="How many visits reached each step.">
          {data ? <Funnel steps={data.funnel} /> : <Waiting />}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Did Muse cause those sales?" right={<Tag tone="warn">Simulated test</Tag>}>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <p className="text-[13px] text-[#374151]">Associated revenue</p>
              <p className="mt-1 text-[24px] font-semibold tabular-nums">{data ? inr(data.now.revenue) : "–"}</p>
              <p className="mt-1 text-[12px] leading-snug text-[#5b6475]">Muse was used first. Some of these shoppers would have bought anyway.</p>
            </div>
            <div>
              <p className="text-[13px] text-[#374151]">Extra revenue, measured</p>
              <p className="mt-1 text-[24px] font-semibold tabular-nums">
                {test.per.diff >= 0 ? "+" : "−"}₹{Math.abs(test.per.diff).toFixed(1)}
              </p>
              <p className="mt-1 text-[12px] leading-snug text-[#5b6475]">
                For each store visitor, against a group who never saw Muse. {test.v === "better" ? "More than chance explains." : test.v === "early" ? "Too early to be sure." : test.v === "worse" ? "Muse earned less." : "Could still be chance."}
              </p>
            </div>
          </div>
          <Link href={href("experiment")} className={`${LINK} mt-5 inline-block`}>
            See the experiment
          </Link>
        </Card>
        <Card title="Usage this month" right={<Tag>{plan.plan.name} plan</Tag>}>
          {data ? (
            <div className="space-y-5">
              <Used label="Styling sessions" used={plan.sessions} of={plan.plan.sessions} />
              <Link href={href("plan")} className={`${LINK} inline-block`}>
                Plan and usage
              </Link>
            </div>
          ) : (
            <Waiting />
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Usage by month" note="Styling sessions. The latest month isn't finished.">
          {data ? <Columns measure="Sessions" format={n} rows={data.months.map((m) => ({ key: m.month, label: monthName(m.month), full: monthName(m.month, true), value: m.asked }))} /> : <Waiting />}
        </Card>
        <Card title="Set-up" right={left ? <Tag tone="info">{left} to do</Tag> : <Tag tone="good">All done</Tag>}>
          <ul className="-my-3 divide-y divide-[#eef0f4]">
            {setup.map((x) => (
              <li key={x.id}>
                <Link href={href(x.view)} className="flex items-start gap-3 py-2.5 hover:text-[#1d4ed8]">
                  <Tick done={x.done} />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium">
                      {x.title}
                      <span className="sr-only">{x.done ? " (done)" : " (to do)"}</span>
                    </span>
                    <span className="block text-[13px] text-[#5b6475]">{x.note}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-[17px] font-semibold">Worth doing next</h2>
          {data && data.insights.length > 1 && (
            <Link href={href("insights")} className={LINK}>
              See all {plural(data.insights.length, "insight")}
            </Link>
          )}
        </div>
        {!data ? <Waiting /> : top ? <InsightCard insight={top} onDismiss={() => setStatus(top.id, "dismissed")} /> : <Empty>Nothing needs you right now.</Empty>}
      </div>
    </>
  );
}

/** The reason to open Studio: shoppers who left with nothing, and a set that would have served them. */
function LostLooks() {
  const { merchant, data, status, edits } = useStudio();
  if (!data) return <Waiting />;
  const open = data.opportunities.filter((o) => status[o.id] !== "dismissed");
  const live = (id: string) => edits.some((e) => e.id === `edit-${id}` && e.active);
  const o = open.find((x) => !live(x.id)) ?? open[0];
  if (!o) return null;
  const p = o.proposal;
  const items = p.kind === "edit" ? p.productIds.map(getProduct).filter((x): x is Product => !!x) : [];
  const more = open.length - 1;
  return (
    <section className="rounded-xl border border-[#b9ccf8] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
        <div className="min-w-0 flex-1 basis-[340px]">
          <h2 className="text-[20px] font-semibold leading-snug">{plural(o.lost, "shopper")} left without an outfit they could afford</h2>
          <p className="mt-2 max-w-[62ch] text-[14px] leading-relaxed text-[#374151]">
            They asked Muse for {o.occasion === "date" ? "evening" : o.occasion} looks{o.kurta && " with a kurta"} for {o.band}, and no outfit in the store fitted.
            {p.kind === "edit" && ` These pieces as a set at ${p.discountPct}% off would cost ${inr(p.price)}, which ${p.covers === o.lost ? "all" : p.covers.toLocaleString("en-IN")} of them could afford.`}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href={`/studio/${merchant.id}/insights#${o.id}`} className={PRIMARY}>
              {live(o.id) ? "See how the set is doing" : p.kind === "edit" ? "Review the suggested set" : "See what's missing"}
            </Link>
            {more > 0 && <span className="text-[13px] text-[#5b6475]">{plural(more, "more suggestion")} in Insights</span>}
          </div>
        </div>
        {items.length > 0 && (
          <div className="flex gap-2">
            {items.map((it) => (
              <span key={it.id} title={it.name} className="relative h-[112px] w-[92px] overflow-hidden rounded-lg bg-studio">
                <ProductImage product={it} sizes="92px" />
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function Used({ label, used, of }: { label: string; used: number; of: number }) {
  const over = used - of;
  return (
    <div>
      <p className="mb-2 flex justify-between gap-3 text-[14px]">
        <span>{label}</span>
        <span className="tabular-nums">
          {n(used)} of {n(of)}
        </span>
      </p>
      <Meter value={used / of} label={`${label}: ${pct(used / of)} used`} />
      <p className="mt-1.5 text-[12px] text-[#5b6475]">{over > 0 ? `${n(over)} over what's included` : `${n(of - used)} left this month`}</p>
    </div>
  );
}

export const Tick = ({ done }: { done: boolean }) => (
  <span aria-hidden="true" className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[12px] ${done ? "bg-[#1f8a5b] text-white" : "border border-[#9aa3b2]"}`}>
    {done && "✓"}
  </span>
);

export const Waiting = () => <div className="h-[200px] animate-pulse rounded-lg bg-[#f0f2f5]" role="status" aria-label="Loading" />;
