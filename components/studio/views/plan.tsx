"use client";
import { useState } from "react";
import { inr } from "@/lib/explain";
import { ADD_ONS, costOf, invoices, moveTo, nextMonth, planById, PLANS, SESSION_STEPS, sessionPrice, upgradeCost, type Plan } from "@/lib/studio/plans";
import { usePlan } from "../use-plan";
import { Columns } from "../charts";
import { useStudio } from "../context";
import { BUTTON, Card, csv, download, Empty, LINK, PRIMARY, SECONDARY, Simulated, Tag } from "../ui";
import { monthName, Used, Waiting } from "./overview";

const first = (month: string) => `1 ${monthName(month, true)}`;

export function PlanView() {
  const { merchant, data } = useStudio();
  const { state, plan, over, today, month, sessions, averageOrder, save } = usePlan();
  const [asking, setAsking] = useState<Plan | "cancel" | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  if (!data) return <Waiting />;

  const bills = invoices(data.months, month, averageOrder, state);
  const bill = costOf(month, sessions, averageOrder, state);
  const after = nextMonth(month);
  const waiting = state.next && state.next.from > month ? state.next : null;

  const choose = (p: Plan) => {
    if (p.price > plan.price) {
      save(moveTo(state, p.id, today));
      setSaid(`You're on ${p.name} now.`);
    } else {
      save({ ...state, next: { id: p.id, from: after } });
      setSaid(`${p.name} starts on ${first(after)}. Until then nothing changes.`);
    }
    setAsking(null);
  };

  return (
    <>
      <p className="flex flex-wrap items-center gap-2 text-[14px] text-[#374151]">
        <Simulated /> These plans and prices are proposals, before GST. They aren&apos;t Razorpay&apos;s prices, and nothing is ever charged.
      </p>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.35fr]">
        <Card title={`${plan.name} plan`} right={over ? <Tag tone="bad">Ended</Tag> : waiting?.id === "none" ? <Tag tone="warn">Ends soon</Tag> : <Tag tone="good">Active</Tag>}>
          <p className="text-[30px] font-semibold tabular-nums tracking-tight">
            {plan.from && "From "}{inr(plan.price)} <span className="text-[14px] font-normal tracking-normal text-[#5b6475]">a month</span>
          </p>
          <dl className="mt-4 space-y-2 text-[14px]">
            <Line k="Next bill" v={over || waiting?.id === "none" ? "None" : first(after)} />
            <Line k="So far this month" v={inr(over ? 0 : bill.total)} />
            {!over && bill.base !== plan.price && <Line k="Of which, plan" v={inr(bill.base)} />}
            {!over && bill.extra > 0 && <Line k="Of which, extra usage" v={inr(bill.extra)} />}
          </dl>
          {over ? (
            <button type="button" onClick={() => { save({ ...state, next: null }); setSaid(`Welcome back. You're on ${plan.name}.`); }} className={`${PRIMARY} mt-5`}>
              Start again
            </button>
          ) : waiting ? (
            <div className="mt-5 rounded-lg bg-[#fff4e0] px-4 py-3 text-[14px] text-[#8a4b00]">
              {waiting.id === "none" ? `Your plan ends on ${first(waiting.from)}.` : `Changes to ${planById(waiting.id).name} on ${first(waiting.from)}.`}{" "}
              <button type="button" onClick={() => { save({ ...state, next: null }); setSaid(`You're staying on ${plan.name}.`); }} className="font-medium underline underline-offset-4">
                Stay on {plan.name}
              </button>
            </div>
          ) : asking === "cancel" ? (
            <div className="mt-5 border-t border-[#eef0f4] pt-4">
              <p className="text-[14px]">Muse stays on until {first(after)}, then the plan ends. Cancel it?</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" onClick={() => { save({ ...state, next: { id: "none", from: after } }); setAsking(null); setSaid(`Cancelled. Muse stays on until ${first(after)}.`); }} className={`${BUTTON} bg-[#a11c1c] text-white hover:bg-[#861616]`}>
                  Cancel the plan
                </button>
                <button type="button" onClick={() => setAsking(null)} className={SECONDARY}>
                  Keep it
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setAsking("cancel")} className={`${LINK} mt-5`}>
              Cancel plan
            </button>
          )}
          <p role="status" className="mt-3 text-[13px] text-[#14633f]">
            {said}
          </p>
        </Card>
        <Card title="Used this month" note={`${monthName(month, true)}. One session is one visit in which a shopper asked for a look.`}>
          <Used label="Styling sessions" used={sessions} of={plan.sessions} />
          <p className="mt-5 text-[13px] leading-relaxed text-[#5b6475]">
            Muse never stops part-way through a month. Past what&apos;s included, a session is {inr(sessionPrice(averageOrder))} for this store, because its average order is {inr(averageOrder)}.
          </p>
          <table className="mt-4 w-full max-w-[420px] text-[13px] tabular-nums">
            <thead>
              <tr className="text-left text-[12px] text-[#5b6475]">
                <th className="pb-1.5 font-normal">Average order</th>
                <th className="pb-1.5 text-right font-normal">Each extra session</th>
              </tr>
            </thead>
            <tbody>
              {SESSION_STEPS.map((s, i) => {
                const start = i ? SESSION_STEPS[i - 1].below : 0;
                const mine = averageOrder >= start && averageOrder < s.below;
                return (
                  <tr key={s.price} className={`border-t border-[#eef0f4] ${mine ? "font-medium" : ""}`}>
                    <td className="py-1.5">{i === 0 ? `Below ${inr(s.below)}` : s.below === Infinity ? `${inr(start)} and above` : `${inr(start)} to ${inr(s.below - 1)}`}{mine && " (this store)"}</td>
                    <td className="py-1.5 text-right">{inr(s.price)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </div>

      <Card title="Month by month" note="Styling sessions. The latest month isn't finished.">
        <Columns
          measure="Sessions"
          format={(n) => n.toLocaleString("en-IN")}
          rows={data.months.map((m) => ({ key: m.month, label: monthName(m.month), full: monthName(m.month, true), value: m.asked }))}
          limit={plan.sessions}
          limitLabel="Included in your plan"
        />
      </Card>

      <div>
        <h2 className="mb-3 text-[17px] font-semibold">Change plan</h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => {
            const mine = p.id === plan.id;
            const up = p.price > plan.price;
            const fits = sessions <= p.sessions;
            return (
              <li key={p.id} className={`flex flex-col rounded-xl border bg-white p-5 ${mine ? "border-[#2563eb]" : "border-[#e3e6ec]"}`}>
                <p className="flex items-center justify-between gap-2 text-[16px] font-semibold">
                  {p.name} {mine && <Tag tone="info">Your plan</Tag>}
                </p>
                <p className="mt-1 text-[22px] font-semibold tabular-nums">
                  {p.from && "From "}{inr(p.price)} <span className="text-[13px] font-normal text-[#5b6475]">a month</span>
                </p>
                <p className="mt-1 text-[13px] text-[#5b6475]">{p.visits}</p>
                <ul className="mt-3 flex-1 space-y-1.5 text-[14px] text-[#374151]">
                  <li>{p.sessions.toLocaleString("en-IN")} styling sessions included</li>
                  {p.includes.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                {!mine && !over && (
                  <div className="mt-4">
                    {asking !== "cancel" && asking?.id === p.id ? (
                      <div>
                        <p className="text-[13px] leading-relaxed text-[#374151]">
                          {up ? `Starts now. ${inr(upgradeCost(plan, p, today))} for the rest of this month, then ${inr(p.price)} a month.` : `Starts on ${first(after)}. You keep ${plan.name} until then.${fits ? "" : ` You've already used more than ${p.name} includes this month.`}`}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" onClick={() => choose(p)} className={PRIMARY}>
                            Confirm
                          </button>
                          <button type="button" onClick={() => setAsking(null)} className={SECONDARY}>
                            Not now
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button type="button" onClick={() => { setAsking(p); setSaid(null); }} className={`${SECONDARY} w-full`}>
                        {up ? "Upgrade" : "Downgrade"} to {p.name}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[13px] text-[#5b6475]">In this prototype a plan doesn&apos;t lock any page: you can see everything on each of them.</p>
      </div>

      <Card title="Add-ons" note="Proposed prices. None of these is switched on in the prototype.">
        <dl className="divide-y divide-[#eef0f4] text-[14px]">
          {ADD_ONS.map((a) => (
            <div key={a.name} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5">
              <dt>
                {a.name}
                {a.note && <span className="block text-[13px] text-[#5b6475]">{a.note}</span>}
              </dt>
              <dd className="tabular-nums">{a.price}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card
        title="Past bills"
        note="Demo bills, worked out from each month's usage. Not tax invoices."
        right={
          bills.length > 0 && (
            <button type="button" onClick={() => download(`${merchant.id}-bills.csv`, csv([["Demo bills. Nothing was charged"], ["Bill", "Month", "Plan", "Plan price", "Extra usage", "Total"], ...bills.map((b) => [b.id, b.month, b.plan, b.base, b.extra, b.total])]))} className={SECONDARY}>
              Download as CSV
            </button>
          )
        }
      >
        {bills.length === 0 ? (
          <Empty>No finished months yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-[14px] tabular-nums">
              <thead>
                <tr className="text-left text-[12px] text-[#5b6475]">
                  <th className="pb-2 font-normal">Month</th>
                  <th className="pb-2 font-normal">Bill</th>
                  <th className="pb-2 text-right font-normal">Plan</th>
                  <th className="pb-2 text-right font-normal">Extra usage</th>
                  <th className="pb-2 text-right font-normal">Total</th>
                  <th className="pb-2 pl-4 font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((b) => (
                  <tr key={b.id} className="border-t border-[#eef0f4]">
                    <td className="py-2.5">{monthName(b.month, true)}</td>
                    <td className="py-2.5 text-[13px] text-[#5b6475]">{b.id}</td>
                    <td className="py-2.5 text-right">{inr(b.base)}</td>
                    <td className="py-2.5 text-right">{b.extra ? inr(b.extra) : "None"}</td>
                    <td className="py-2.5 text-right font-medium">{inr(b.total)}</td>
                    <td className="py-2.5 pl-4">
                      <Tag tone="good">Paid (demo)</Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

const Line = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between gap-4">
    <dt className="text-[#5b6475]">{k}</dt>
    <dd className="tabular-nums">{v}</dd>
  </div>
);
