"use client";
// The period every number on a page covers. One bar above the charts, never one per chart.
import { Suspense, useState } from "react";
import { dayOf, lastDays, type Range } from "@/lib/studio/metrics";
import { shortDay } from "./charts";
import { useStudio } from "./context";
import { FIELD, SECONDARY, Segmented } from "./ui";

const PRESETS = [7, 28, 90];

/** Built pages can't know today's date, so the bar is drawn in the browser. The empty box keeps its place. */
export const RangeBar = (props: { compare?: boolean }) => (
  <Suspense fallback={<div className="h-12" />}>
    <Bar {...props} />
  </Suspense>
);

function Bar({ compare = true }: { compare?: boolean }) {
  const { data, range, setRange, comparing, setComparing, loading } = useStudio();
  const [custom, setCustom] = useState<Range | null>(null);
  const [now] = useState(() => Date.now());
  const today = data?.today ?? dayOf(now);
  const shown = range ?? lastDays(28, now);
  const preset = custom ? 0 : (PRESETS.find((n) => { const r = lastDays(n, now); return r.from === shown.from && r.to === shown.to; }) ?? 0);
  const bad = custom && (!custom.from || !custom.to || custom.from > custom.to || custom.to > today || (data && custom.from < data.earliest));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Period"
          value={preset}
          options={[...PRESETS.map((n) => ({ value: n, label: `Last ${n} days` })), { value: 0, label: "Custom" }]}
          onChange={(n) => {
            setCustom(n ? null : shown);
            if (n) setRange(n === 28 ? null : lastDays(n, now));
          }}
        />
        {compare && (
          <label className="flex min-h-10 cursor-pointer items-center gap-2 text-[14px] text-[#374151]">
            <input type="checkbox" checked={comparing} onChange={(e) => setComparing(e.target.checked)} className="h-4 w-4 accent-[#2563eb]" />
            Compare with the period before
          </label>
        )}
        <p role="status" className="text-[13px] text-[#5b6475]">
          {loading ? "Updating…" : `${shortDay(shown.from)} to ${shortDay(shown.to)}`}
          {!loading && compare && comparing && data && (data.previous ? `, against ${shortDay(data.previous.from)} to ${shortDay(data.previous.to)}` : ". There isn't enough history before this to compare")}
        </p>
      </div>
      {custom && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (bad) return;
            setRange(custom);
          }}
        >
          {(["from", "to"] as const).map((k) => (
            <label key={k} className="text-[13px] text-[#374151]">
              {k === "from" ? "From" : "To"}
              <input type="date" value={custom[k]} min={data?.earliest} max={today} onChange={(e) => setCustom({ ...custom, [k]: e.target.value })} className={`${FIELD} mt-1 block`} />
            </label>
          ))}
          <button type="submit" disabled={!!bad} className={SECONDARY}>
            Show
          </button>
          {bad && data && <p className="pb-2.5 text-[13px] text-[#a11c1c]">Pick dates between {shortDay(data.earliest)} and {shortDay(today)}, earliest first.</p>}
        </form>
      )}
    </div>
  );
}
