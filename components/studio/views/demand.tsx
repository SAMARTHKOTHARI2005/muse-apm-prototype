"use client";
import { SWATCH } from "@/lib/colours";
import { colourGaps } from "@/lib/studio/analytics";
import { Legend, SplitBars } from "../charts";
import { useStudio } from "../context";
import { OpportunityCard } from "../opportunity-card";
import { Card, Empty, LINK, pct, plural, Tag } from "../ui";
import { Waiting } from "./overview";

const ASKED = "#6a4ce2";
const STOCKED = "#8d97a8";

export function DemandView() {
  const { merchant, at, data, ai, edits, upsert, status, setStatus, outcomeFor } = useStudio();
  if (!data) return <Waiting />;
  const { analytics: a, opportunities } = data;
  const dismissed = opportunities.filter((o) => status[o.id] === "dismissed");
  const gaps = new Set(colourGaps(a).map((c) => c.colour));
  const widest = Math.max(0.01, ...a.colours.flatMap((c) => [c.askedShare, c.shelfShare]));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2 pt-1">
        <div>
          <h2 className="text-[17px] font-semibold">Lost looks</h2>
          <p className="text-[13px] text-[#5b6475]">Shoppers asked for these and your catalogue couldn&apos;t answer. Change, approve or dismiss each suggestion.</p>
        </div>
        <p className="text-[13px] text-[#5b6475]">{ai === "gemini" ? "Wording by Gemini" : "Standard wording"}, numbers by code</p>
      </div>
      {opportunities.map((o, i) => (
        <OpportunityCard
          key={o.id}
          opp={o}
          ai={ai}
          lead={i === 0}
          cap={merchant.discountCap}
          storeHref={at("/")}
          edit={edits.find((e) => e.id === `edit-${o.id}`)}
          status={status[o.id] ?? "open"}
          outcome={outcomeFor(`edit-${o.id}`)}
          onApprove={upsert}
          onToggle={(e) => upsert({ ...e, active: !e.active })}
          onDismiss={() => setStatus(o.id, "dismissed")}
          onSend={() => setStatus(o.id, "sent")}
        />
      ))}
      {opportunities.length === dismissed.length && <Empty>No open suggestions.</Empty>}
      {dismissed.length > 0 && (
        <p className="text-[13px] text-[#5b6475]">
          {plural(dismissed.length, "suggestion")} dismissed.{" "}
          <button type="button" className={LINK} onClick={() => dismissed.forEach((o) => setStatus(o.id, null))}>
            Bring back
          </button>
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="What they were dressing for">
          <SplitBars rows={a.occasions} head="Occasion" />
        </Card>
        <Card title="What they wanted to spend" note="Only shoppers who gave a budget, for the whole look.">
          <SplitBars rows={a.budgets} head="Budget" />
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Colours they asked for" note="Set against how much of your range of tops and jackets comes in that colour.">
          <Legend
            items={[
              [ASKED, "Share of colour requests"],
              [STOCKED, "Share of your tops and jackets"],
            ]}
          />
          <table className="mt-3 w-full table-fixed text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-[#5b6475]">
                <th className="w-[92px] pb-2 font-normal">Colour</th>
                <th className="pb-2 font-normal" aria-label="Chart" />
                <th className="w-[52px] pb-2 text-right font-normal">Asked</th>
                <th className="w-[66px] pb-2 text-right font-normal">In stock</th>
                <th className="hidden w-[92px] pb-2 sm:table-cell" aria-label="Verdict" />
              </tr>
            </thead>
            <tbody>
              {a.colours.map((c) => (
                <tr key={c.colour} title={`${pct(c.askedShare)} of colour requests, ${pct(c.shelfShare)} of your tops and jackets`} className="hover:bg-[#f6f7f9]">
                  <td className="py-2 capitalize">
                    <span aria-hidden="true" className="mr-2 inline-block h-3 w-3 rounded-full border border-black/15 align-[-1px]" style={{ background: SWATCH[c.colour] }} />
                    {c.colour}
                  </td>
                  <td className="py-2">
                    <span className="flex flex-col gap-[2px]">
                      <span className="h-2 rounded-r" style={{ width: `${(c.askedShare / widest) * 100}%`, background: ASKED }} />
                      <span className="h-2 rounded-r" style={{ width: `${(c.shelfShare / widest) * 100}%`, background: STOCKED }} />
                    </span>
                  </td>
                  <td className="py-2 text-right tabular-nums">{c.asked}</td>
                  <td className="py-2 text-right tabular-nums">{c.shelf}</td>
                  <td className="hidden py-2 text-right sm:table-cell">{gaps.has(c.colour) && <Tag tone="warn">Short</Tag>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="From this browser" note="Requests you type into Muse in the demo store appear here and are counted above.">
          {data.recent.length ? (
            <ul className="space-y-2">
              {data.recent.map((r) => (
                <li key={r.at + r.text} className="rounded-lg bg-[#f6f7f9] px-3 py-2 text-[13px] text-[#374151]">
                  “{r.text}”
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing yet. Open the store and ask Muse for something.</Empty>
          )}
        </Card>
      </div>
    </>
  );
}
