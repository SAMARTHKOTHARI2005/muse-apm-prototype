// Studio charts. Blue is always "got a look", orange is always "got nothing"; the pair passes the colour-blindness and contrast checks.
import type { ReactNode } from "react";
import { pct } from "./ui";

export const SERVED = "#2a78d6";
export const LOST = "#eb6834";
const SOFT = "#84b9f3"; // a simulated step: the same blue, lighter

/** Shown on hover and on keyboard focus of the mark that contains it. */
function Tip({ children, side = "top" }: { children: ReactNode; side?: "top" | "right" }) {
  const place = side === "top" ? "bottom-full left-1/2 mb-2 -translate-x-1/2" : "bottom-full left-[35%] mb-1";
  return (
    <span role="tooltip" className={`pointer-events-none absolute ${place} z-20 hidden w-max max-w-[240px] rounded-lg bg-[#0f172a] px-3 py-2 text-left text-[12px] leading-relaxed text-white shadow-lg group-hover:block group-focus-visible:block`}>
      {children}
    </span>
  );
}

const Key = ({ colour, children }: { colour: string; children: ReactNode }) => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[2px]" style={{ background: colour }} />
    {children}
  </span>
);
export const Legend = ({ items }: { items: [string, string][] }) => (
  <p className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-[#4b5563]">
    {items.map(([colour, label]) => (
      <Key key={label} colour={colour}>
        {label}
      </Key>
    ))}
  </p>
);
export const SPLIT_LEGEND: [string, string][] = [
  [SERVED, "Got a look"],
  [LOST, "Got nothing"],
];

/** One row per group: how many asked, and how many of them left with nothing. Every number is printed, so it is its own table. */
export function SplitBars({ rows, head }: { rows: { label: string; served: number; lost: number }[]; head: string }) {
  const max = Math.max(1, ...rows.map((r) => r.served + r.lost));
  return (
    <div>
      <Legend items={SPLIT_LEGEND} />
      <table className="mt-3 w-full table-fixed text-[13px]">
        <thead>
          <tr className="text-left text-[12px] text-[#5b6475]">
            <th className="w-[34%] pb-2 font-normal">{head}</th>
            <th className="pb-2 font-normal" aria-label="Chart" />
            <th className="w-[52px] pb-2 text-right font-normal">Asked</th>
            <th className="w-[62px] pb-2 text-right font-normal">Nothing</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} tabIndex={0} className="group relative outline-none hover:bg-[#f6f7f9] focus-visible:bg-[#eaf1fe]">
              <td className="py-2 pr-3 text-[#1f2937]">
                {r.label}
                <Tip side="right">
                  <strong>{pct(r.served / (r.served + r.lost))}</strong> got a look
                  <br />
                  {r.served} did, {r.lost} left with nothing
                </Tip>
              </td>
              <td className="py-2">
                <span className="flex h-4 gap-[2px]">
                  {r.served > 0 && <span className={r.lost ? "" : "rounded-r"} style={{ width: `${(r.served / max) * 100}%`, background: SERVED }} />}
                  {r.lost > 0 && <span className="rounded-r" style={{ width: `${(r.lost / max) * 100}%`, background: LOST }} />}
                </span>
              </td>
              <td className="py-2 text-right tabular-nums text-[#1f2937]">{r.served + r.lost}</td>
              <td className="py-2 text-right tabular-nums text-[#1f2937]">{r.lost}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const day = (iso: string, long = false) => new Date(`${iso}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: long ? "long" : undefined, day: "numeric", month: "short" });

export function DayColumns({ days }: { days: { day: string; asked: number; served: number }[] }) {
  const top = Math.ceil(Math.max(1, ...days.map((d) => d.asked)) / 20) * 20;
  const ticks = [top, top / 2, 0];
  return (
    <div>
      <Legend items={SPLIT_LEGEND} />
      <div className="mt-4 flex gap-2">
        <div className="flex h-[168px] flex-col justify-between text-right text-[11px] leading-none tabular-nums text-[#5b6475]" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="absolute inset-x-0 top-[5px] h-[158px]" aria-hidden="true">
            {ticks.map((t) => (
              <span key={t} className="absolute inset-x-0 border-t border-[#e8ebf0]" style={{ top: `${(1 - t / top) * 100}%` }} />
            ))}
          </div>
          <ul className="relative flex">
            {days.map((d) => (
              <li key={d.day} tabIndex={0} aria-label={`${day(d.day, true)}: ${d.asked} asked, ${d.served} got a look`} className="group relative min-w-0 flex-1 rounded outline-none focus-visible:bg-[#eaf1fe]">
                <span className="mt-[5px] flex h-[158px] flex-col items-center justify-end gap-[2px]">
                  {d.asked > d.served && <span className="w-[min(24px,70%)] rounded-t group-hover:opacity-85" style={{ height: `${((d.asked - d.served) / top) * 100}%`, background: LOST }} />}
                  <span className={`w-[min(24px,70%)] group-hover:opacity-85 ${d.asked > d.served ? "" : "rounded-t"}`} style={{ height: `${(d.served / top) * 100}%`, background: SERVED }} />
                </span>
                <span className="mt-2 block text-center text-[11px] text-[#5b6475]">{day(d.day)}</span>
                <Tip>
                  <strong>{d.asked} asked</strong>
                  <br />
                  {d.served} got a look, {d.asked - d.served} got nothing
                </Tip>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <details className="mt-3 text-[13px]">
        <summary className="cursor-pointer text-[#1d4ed8]">Show as a table</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead>
            <tr className="text-left text-[12px] text-[#5b6475]">
              <th className="py-1 font-normal">Day</th>
              <th className="py-1 text-right font-normal">Asked</th>
              <th className="py-1 text-right font-normal">Got a look</th>
              <th className="py-1 text-right font-normal">Got nothing</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day} className="border-t border-[#eef0f4]">
                <td className="py-1.5">{day(d.day)}</td>
                <td className="py-1.5 text-right">{d.asked}</td>
                <td className="py-1.5 text-right">{d.served}</td>
                <td className="py-1.5 text-right">{d.asked - d.served}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export function Funnel({ steps }: { steps: { label: string; count: number; simulated: boolean }[] }) {
  const max = Math.max(1, steps[0]?.count ?? 0);
  return (
    <div>
      <Legend
        items={[
          [SERVED, "Counted from sessions"],
          [SOFT, "Simulated"],
        ]}
      />
      <ol className="mt-3 space-y-1">
        {steps.map((s, i) => (
          <li key={s.label} tabIndex={0} className="group relative grid grid-cols-[minmax(0,9.5rem)_1fr_3rem] items-center gap-3 rounded py-1.5 text-[13px] outline-none hover:bg-[#f6f7f9] focus-visible:bg-[#eaf1fe]">
            <span className="text-[#1f2937]">{s.label}</span>
            <span className="h-4 rounded-r" style={{ width: `${Math.max(0.5, (s.count / max) * 100)}%`, background: s.simulated ? SOFT : SERVED }} />
            <span className="text-right tabular-nums text-[#1f2937]">{s.count}</span>
            <Tip side="right">
              <strong>{s.count}</strong> {s.simulated ? "(simulated)" : ""}
              {i > 0 && (
                <>
                  <br />
                  {pct(steps[i - 1].count ? s.count / steps[i - 1].count : 0)} of the step before
                </>
              )}
            </Tip>
          </li>
        ))}
      </ol>
    </div>
  );
}

const signed = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x * 100).toFixed(1)}%`;

/** Each measure's change against the control group, with the range the true change plausibly sits in. */
export function Intervals({ rows }: { rows: { label: string; note: string; change: number; low: number; high: number }[] }) {
  const reach = Math.max(0.1, ...rows.flatMap((r) => [Math.abs(r.low), Math.abs(r.high)]));
  const step = [0.05, 0.1, 0.2, 0.25, 0.5, 1].find((s) => reach / s <= 3) ?? 2;
  const lim = Math.ceil(reach / step) * step;
  const x = (v: number) => `${((v + lim) / (2 * lim)) * 100}%`;
  const ticks = [-lim, -lim / 2, 0, lim / 2, lim];
  return (
    <div>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.label} tabIndex={0} className="group relative grid items-center gap-x-5 rounded py-2 outline-none hover:bg-[#f6f7f9] focus-visible:bg-[#eaf1fe] sm:grid-cols-[11rem_1fr_5rem]">
            <span className="text-[13px] text-[#1f2937]">
              {r.label}
              <span className="block text-[12px] text-[#5b6475]">{r.note}</span>
            </span>
            <span className="relative my-1 block h-6" aria-hidden="true">
              {ticks.map((t) => (
                <span key={t} className={`absolute inset-y-0 border-l sm:-inset-y-3 ${t === 0 ? "border-[#6b7280]" : "border-[#e8ebf0]"}`} style={{ left: x(t) }} />
              ))}
              <span className="absolute top-1/2 h-[2px] -translate-y-1/2 rounded" style={{ left: x(r.low), width: `${((r.high - r.low) / (2 * lim)) * 100}%`, background: SERVED }} />
              <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white" style={{ left: x(r.change), background: SERVED }} />
            </span>
            <span className="text-[14px] font-semibold tabular-nums text-[#0f172a] sm:text-right">
              {signed(r.change)}
              <span className="ml-2 text-[12px] font-normal text-[#5b6475] sm:ml-0 sm:block">
                {signed(r.low)} to {signed(r.high)}
              </span>
            </span>
            <Tip>
              <strong>{signed(r.change)}</strong> measured
              <br />
              The true change is probably between {signed(r.low)} and {signed(r.high)}
            </Tip>
          </li>
        ))}
      </ul>
      <div className="mt-1 grid gap-x-5 sm:grid-cols-[11rem_1fr_5rem]" aria-hidden="true">
        <span className="hidden sm:block" />
        <span className="relative h-5 text-[11px] tabular-nums text-[#5b6475]">
          {ticks.map((t) => (
            <span key={t} className={`absolute whitespace-nowrap ${t === lim ? "right-0 sm:translate-x-1/2" : t === -lim ? "sm:-translate-x-1/2" : "-translate-x-1/2"} ${t !== 0 && Math.abs(t) !== lim ? "hidden sm:block" : ""}`} style={t === lim ? undefined : { left: x(t) }}>
              {t === 0 ? "No change" : `${t > 0 ? "+" : "−"}${Math.abs(Math.round(t * 1000) / 10)}%`}
            </span>
          ))}
        </span>
        <span className="hidden sm:block" />
      </div>
    </div>
  );
}

export function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, value) * 100)} className="h-2 overflow-hidden rounded-full bg-[#cce3fd]">
      <div className="h-full rounded-full" style={{ width: `${Math.min(1, value) * 100}%`, background: SERVED }} />
    </div>
  );
}
