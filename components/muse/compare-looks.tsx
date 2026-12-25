"use client";
// Two or three looks side by side, with the one Muse would pick and why. The scores are worked out by code: see lib/compare.ts.
import { AssistantName } from "@/components/muse/assistant-name";
import { inr } from "@/lib/explain";
import type { Comparison } from "@/lib/compare";
import { LookBoard } from "./look-card";

function Score({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-1" role="img" aria-label={`${n} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} className={`h-1.5 w-full max-w-4 rounded-full ${i <= n ? "bg-clay" : "bg-line"}`} />)}
    </span>
  );
}

export function CompareLooks({ data, onPick }: { data: Comparison; onPick: (index: number) => void }) {
  const { looks, best } = data;
  const row = "border-t border-line px-2 py-3 align-top";
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white p-3">
      <table className="w-full table-fixed text-left text-[13px]" style={{ minWidth: looks.length * 150 }}>
        <caption className="sr-only">Your looks compared</caption>
        <thead>
          <tr>
            {looks.map((l) => (
              <th key={l.index} scope="col" className="px-2 pb-3 align-top font-normal">
                <LookBoard items={l.items} className="rounded-lg" />
                <span className="mt-2 block text-[12px] text-stone">Look {l.index + 1}</span>
                <span className="block text-[15px] font-medium leading-snug">{l.title}</span>
                {l.index === best && <span className="mt-1.5 inline-block rounded-full bg-clay px-2.5 py-0.5 text-[12px] text-paper"><AssistantName />&apos;s pick</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {looks.map((l) => (
              <td key={l.index} className={row}>
                <span className="block text-[12px] text-stone">Total</span>
                <span className="text-[18px] font-medium tabular-nums">{inr(l.total)}</span>
                {l.left !== null && <span className={`block tabular-nums ${l.left < 0 ? "text-alert" : "text-moss"}`}>{l.left < 0 ? `${inr(-l.left)} over` : `${inr(l.left)} under`}</span>}
              </td>
            ))}
          </tr>
          {([["occasion", "Suits the occasion"], ["style", "Your style"], ["versatility", "Wear it again"]] as const).map(([key, label]) => (
            <tr key={key}>
              {looks.map((l) => {
                const s = l[key];
                return (
                  <td key={l.index} className={row}>
                    <span className="mb-1.5 block text-[12px] text-stone">{label}</span>
                    {s ? <><Score n={s.score} /><span className="mt-1.5 block text-[12px] leading-snug text-graphite">{s.why}</span></> : <span className="text-[12px] text-stone">Tell <AssistantName /> your style to score this</span>}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            {looks.map((l) => (
              <td key={l.index} className={row}>
                <span className="block text-[12px] text-stone">Pieces</span>
                <ul className="mt-1 space-y-1 leading-snug">{l.items.map((p) => <li key={p.id}>{p.name}</li>)}</ul>
              </td>
            ))}
          </tr>
          <tr>
            {looks.map((l) => (
              <td key={l.index} className="px-2 pt-2">
                <button type="button" onClick={() => onPick(l.index)} className={`min-h-11 w-full px-2 text-[13px] ${l.index === best ? "bg-ink text-paper hover:bg-graphite" : "border border-edge hover:border-ink"}`}>
                  Go with look {l.index + 1}
                </button>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
