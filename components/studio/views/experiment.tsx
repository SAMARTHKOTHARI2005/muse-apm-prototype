"use client";
import { useMemo, useState } from "react";
import { inr } from "@/lib/explain";
import { compare, runTest, TARGET_LIFT, verdict, visitorsNeeded, type Estimate, type Verdict } from "@/lib/studio/experiment";
import { Intervals, Meter } from "../charts";
import { extras } from "@/lib/studio/plans";
import { useStudio } from "../context";
import { Card, FIELD, pct, Simulated, Tag } from "../ui";
import { usePlan } from "../use-plan";

const SAYS: Record<Verdict, { tag: string; tone: "good" | "warn" | "bad" | "info"; line: string }> = {
  better: { tag: "Muse earns more", tone: "good", line: "Each visitor was worth more with Muse, by more than chance explains." },
  worse: { tag: "Muse earns less", tone: "bad", line: "Each visitor was worth less with Muse. Turn it off and find out why." },
  unclear: { tag: "No clear difference", tone: "warn", line: "The test is big enough, but the change is too small to tell apart from chance." },
  early: { tag: "Too early to say", tone: "info", line: "Not enough visitors yet. The numbers below will still move, so don't act on them." },
  invalid: { tag: "Test is broken", tone: "bad", line: "Visitors weren't split evenly, so nothing here can be trusted." },
};
const num = (n: number) => Math.round(n).toLocaleString("en-IN");
const rupees = (n: number) => `${n < 0 ? "−" : ""}${inr(Math.abs(Math.round(n)))}`;

export function ExperimentView() {
  const { merchant } = useStudio();
  const [days, setDays] = useState(56);
  const [margin, setMargin] = useState(40);
  const { plan, sessions, averageOrder } = usePlan();
  const [typed, setFee] = useState<number | null>(null);
  const fee = typed ?? plan.price + extras(plan, sessions, averageOrder); // starts at what this store pays
  const arms = useMemo(() => runTest(merchant, days), [merchant, days]);
  const c = useMemo(() => compare(arms), [arms]);
  const [without, withMuse] = arms;
  const needed = visitorsNeeded(merchant.demo.test.rate[0], TARGET_LIFT);
  const reached = Math.min(without.visitors, withMuse.visitors);
  const v = verdict(c, reached, needed);
  const daysNeeded = Math.ceil(needed / merchant.demo.test.visitors);

  const row = (label: string, note: string, e: Estimate) => ({ label, note, change: e.diff / e.a, low: e.low / e.a, high: e.high / e.a });
  const monthly = merchant.demo.test.visitors * 2 * 30;
  const extra = (perVisitor: number) => (perVisitor * monthly * margin) / 100 - fee;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Length of the test" className="inline-flex rounded-lg border border-[#cfd4dd] bg-white p-1">
          {[14, 28, 56].map((d) => (
            <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)} className={`min-h-9 rounded-md px-3.5 text-[14px] ${days === d ? "bg-[#0f172a] text-white" : "text-[#374151] hover:bg-[#f4f5f8]"}`}>
              After {d} days
            </button>
          ))}
        </div>
        <p className="flex items-center gap-2 text-[13px] text-[#5b6475]">
          <Simulated /> Visitors are made up. The statistics are the ones a real test would use.
        </p>
      </div>

      <Card>
        <Tag tone={SAYS[v].tone}>{SAYS[v].tag}</Tag>
        <p className="mt-3 max-w-[40ch] text-[22px] font-semibold leading-snug">{SAYS[v].line}</p>
        <div className="mt-5 max-w-[560px]">
          <Meter value={reached / needed} label="Visitors reached out of visitors needed" />
          <p className="mt-2 text-[13px] leading-relaxed text-[#5b6475]">
            {num(reached)} of the {num(needed)} visitors needed on each side. That was fixed before the test began, as enough to spot a {pct(TARGET_LIFT)} rise in the share who order.{" "}
            {reached < needed && `At this store's traffic that takes about ${num(daysNeeded)} days.${daysNeeded > 120 ? " That is too long to wait, so a store this size would run the test together with others." : ""}`}
          </p>
        </div>
      </Card>

      <Card title="Change with Muse, compared with the same store without it" note="The dot is what the test measured. The line is where the true change probably sits (95% confidence). If the line crosses No change, the test can't tell." right={<Simulated />}>
        <Intervals
          rows={[
            row("Revenue per visitor", "Decides the test", c.revenue),
            row("Share who order", "Conversion", c.conversion),
            row("Average order", "Order value", c.order),
            row("Orders returned", "Lower is better", c.returns),
          ]}
        />
        <div className="mt-6 overflow-x-auto border-t border-[#eef0f4] pt-4">
          <table className="w-full min-w-[520px] text-[13px] tabular-nums">
            <thead>
              <tr className="text-right text-[12px] text-[#5b6475]">
                <th className="pb-2 text-left font-normal">Simulated results</th>
                <th className="pb-2 font-normal">Visitors</th>
                <th className="pb-2 font-normal">Orders</th>
                <th className="pb-2 font-normal">Share who order</th>
                <th className="pb-2 font-normal">Average order</th>
                <th className="pb-2 font-normal">Per visitor</th>
                <th className="pb-2 font-normal">Returned</th>
              </tr>
            </thead>
            <tbody>
              {[
                { name: "Without Muse", arm: without, k: "a" as const },
                { name: "With Muse", arm: withMuse, k: "b" as const },
              ].map(({ name, arm, k }) => (
                <tr key={name} className="border-t border-[#eef0f4] text-right">
                  <td className="py-2.5 text-left">{name}</td>
                  <td>{num(arm.visitors)}</td>
                  <td>{num(arm.orders)}</td>
                  <td>{(c.conversion[k] * 100).toFixed(2)}%</td>
                  <td>{inr(Math.round(c.order[k]))}</td>
                  <td>₹{c.revenue[k].toFixed(1)}</td>
                  <td>{(c.returns[k] * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
        <Card title="Is it worth paying for?" note={`If all ${num(monthly)} monthly visitors had Muse. Change the numbers to match your business.`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-[13px] text-[#374151]">
              Margin after costs (%)
              <input type="number" inputMode="numeric" min={0} max={100} value={margin} onChange={(e) => setMargin(Math.min(100, Math.max(0, Number(e.target.value))))} className={`${FIELD} mt-1.5`} />
            </label>
            <label className="block text-[13px] text-[#374151]">
              Monthly price of Muse (₹)
              <input type="number" inputMode="numeric" min={0} step={1000} value={fee} onChange={(e) => setFee(Math.max(0, Number(e.target.value)))} className={`${FIELD} mt-1.5`} />
            </label>
          </div>
          {v === "early" || v === "invalid" ? (
            <p className="mt-5 text-[14px] leading-relaxed text-[#374151]">This appears once the test has enough visitors. An estimate now would be a guess.</p>
          ) : (
            <div className="mt-5">
              <p className="text-[13px] text-[#5b6475]">Extra profit a month, after paying for Muse</p>
              <p className="mt-1 text-[28px] font-semibold tracking-tight">{rupees(extra(c.revenue.diff))}</p>
              <p className="text-[13px] text-[#5b6475]">
                Probably between {rupees(extra(c.revenue.low))} and {rupees(extra(c.revenue.high))}, before returns
              </p>
            </div>
          )}
          <p className="mt-4 text-[12px] text-[#5b6475]">The price starts at what this store pays on the {plan.name} plan, before GST. It is a proposal, not a Razorpay price.</p>
        </Card>
        <Card title="How the test stays fair">
          <ul className="space-y-3 text-[14px] leading-relaxed text-[#374151]">
            <li>Half of visitors see the store with Muse and half without, chosen at random. They stay on the same side when they come back.</li>
            <li>Everyone is counted, including people who never open Muse. Comparing only its users would flatter it, because keen shoppers use it more.</li>
            <li>Revenue per visitor decides. More orders at a lower value would not count as a win.</li>
            <li>The size is set before starting, so nobody stops the test on a lucky day.</li>
            <li>
              The split is checked.{" "}
              {c.splitP < 0.001 ? "It is lopsided here, so the result is void." : `Here it was ${num(without.visitors)} to ${num(withMuse.visitors)}, which is normal for a random split.`}
            </li>
          </ul>
        </Card>
      </div>
    </>
  );
}
