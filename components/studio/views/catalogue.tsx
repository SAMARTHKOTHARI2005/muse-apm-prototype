"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { getProduct } from "@/lib/catalogue";
import { inr } from "@/lib/explain";
import { nameOf } from "@/lib/studio/analytics";
import { checkCsv, checkHealth, CORE, exampleCsv, toCsv, whatIf, type CsvReport } from "@/lib/studio/catalogue-check";
import { demoSessions } from "@/lib/studio/demo-sessions";
import { Meter } from "../charts";
import { useStudio } from "../context";
import { BUTTON, Card, Empty, LINK, pct, plural, PRIMARY, SECONDARY, Stat, Tag } from "../ui";

const SLOT = { top: "Tops", bottom: "Bottoms", footwear: "Shoes", layer: "Jackets" } as Record<string, string>;
const save = (name: string, text: string) => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export function CatalogueView() {
  const { merchant, data, at } = useStudio();
  const h = useMemo(() => checkHealth(merchant), [merchant]);
  const labels = new Map(merchant.muse.occasions.map((o) => [o.id, o.label]));
  const used = data?.analytics.products;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Products Muse can use" value={String(h.total)} note={merchant.excluded?.length ? `${merchant.excluded.length} left out in your rules` : "Your whole catalogue"} />
        <Stat label="With every detail" value={pct(h.complete / Math.max(1, h.total))} note="Photo, description, fabric, fit, colour and occasion" />
        <Stat label="Sold out" value={String(h.soldOut.length)} note={h.soldOut.map(nameOf).slice(0, 2).join(", ") || "Everything is in stock"} />
        <Stat label="Never suggested" value={used ? String(used.never.length) : "–"} note="In stock, but in nobody's looks this week" />
      </div>

      <CsvCheck />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Can Muse dress every occasion?" note="Pieces in stock that suit each occasion. Muse needs a top, a bottom and shoes to make a look.">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-[12px] text-[#5b6475]">
                  <th className="pb-2 text-left font-normal">Occasion</th>
                  {CORE.map((s) => (
                    <th key={s} className="pb-2 pl-3 text-right font-normal">
                      {SLOT[s]}
                    </th>
                  ))}
                  <th className="pb-2 pl-3 text-right font-normal">Status</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {h.coverage.map((c) => {
                  const thin = CORE.filter((s) => s !== "layer" && c.counts[s] < 4);
                  return (
                    <tr key={c.occasion} className="border-t border-[#eef0f4]">
                      <td className="py-2.5">{labels.get(c.occasion)}</td>
                      {CORE.map((s) => (
                        <td key={s} className="py-2.5 pl-3 text-right">
                          {c.counts[s]}
                        </td>
                      ))}
                      <td className="py-2.5 pl-3 text-right">{!c.looks ? <Tag tone="bad">No looks</Tag> : thin.length ? <Tag tone="warn">Few {thin.map((s) => SLOT[s].toLowerCase()).join(", ")}</Tag> : <Tag tone="good">Good</Tag>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Who can you dress?" note="How many tops and bottoms are in stock in each size, using your own size chart.">
          <ul className="space-y-3">
            {h.sizes.map((s) => (
              <li key={s.label} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-4 text-[13px]">
                <span>{s.label}</span>
                <Meter value={s.share} label={`${s.label}: ${pct(s.share)} of tops and bottoms in stock`} />
                <span className="text-right tabular-nums">{pct(s.share)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[12px] text-[#5b6475]">Top size, then bottom size.</p>
        </Card>
      </div>

      {used && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Suggested most" note="How many shoppers saw each piece in a look.">
            <Pieces ids={used.shown.map((x) => x.id)} note={(id) => plural(used.shown.find((x) => x.id === id)!.count, "shopper")} at={at} />
          </Card>
          <Card title="Never suggested" note="Nobody's request matched these. Check their occasions, or it may be that nobody asked for that kind of thing.">
            {used.never.length ? <Pieces ids={used.never} note={(id) => inr(getProduct(id)!.price)} at={at} /> : <Empty>Every piece was used at least once.</Empty>}
          </Card>
        </div>
      )}
    </>
  );
}

function Pieces({ ids, note, at }: { ids: string[]; note: (id: string) => string; at: (path: string) => string }) {
  const [all, setAll] = useState(false);
  const shown = all ? ids : ids.slice(0, 5);
  return (
    <>
      <ul className="space-y-3">
        {shown.map((id) => {
          const p = getProduct(id);
          if (!p) return null;
          return (
            <li key={id}>
              <Link href={at(`/product/${id.toLowerCase()}`)} className="flex items-center gap-3 text-[14px] hover:text-[#1d4ed8]">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-studio">
                  <ProductImage product={p} sizes="48px" />
                </span>
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                <span className="shrink-0 text-[13px] tabular-nums text-[#5b6475]">{note(id)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {ids.length > 5 && (
        <button type="button" onClick={() => setAll(!all)} className={`${LINK} mt-4`}>
          {all ? "Show fewer" : `Show all ${ids.length}`}
        </button>
      )}
    </>
  );
}

const MAX_BYTES = 3_000_000;

function CsvCheck() {
  const { merchant } = useStudio();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const report = useMemo(() => (file ? checkCsv(file.text, merchant) : null), [file, merchant]);
  const gain = useMemo(() => (report?.products.length ? whatIf(merchant, report.products, demoSessions(merchant)) : null), [report, merchant]);

  const take = async (f: File | undefined) => {
    if (!f) return;
    setProblem(null);
    if (f.size > MAX_BYTES) return setProblem("That file is over 3 MB. Split it and check one part at a time.");
    if (!/\.csv$/i.test(f.name) && f.type !== "text/csv") return setProblem("That isn't a CSV file. In a spreadsheet, choose Download or Save as, then CSV.");
    setFile({ name: f.name, text: await f.text() });
  };

  return (
    <Card
      title="Check new products before you add them"
      note="Muse reads your CSV the way it would use it, then replays this week's lost shoppers against it. The file stays in your browser."
      right={
        <button type="button" onClick={() => save(`${merchant.id}-catalogue.csv`, toCsv(merchant))} className={LINK}>
          Download your catalogue as CSV
        </button>
      }
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void take(e.dataTransfer.files[0]);
        }}
        className={`flex flex-wrap items-center gap-3 rounded-lg border border-dashed px-4 py-5 ${over ? "border-[#2563eb] bg-[#eaf1fe]" : "border-[#b4bcc9] bg-[#fafbfc]"}`}
      >
        <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-label="CSV file" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" onClick={() => input.current?.click()} className={PRIMARY}>
          Choose a CSV file
        </button>
        <button type="button" onClick={() => { setProblem(null); setFile({ name: "Example file", text: exampleCsv(merchant) }); }} className={SECONDARY}>
          Try an example
        </button>
        <span className="text-[13px] text-[#5b6475]">or drop one here</span>
        {file && (
          <button type="button" onClick={() => setFile(null)} className={`${BUTTON} ml-auto text-[#4b5563] hover:text-[#0f172a]`}>
            Clear
          </button>
        )}
      </div>
      {problem && (
        <p role="alert" className="mt-3 text-[14px] text-[#a11c1c]">
          {problem}
        </p>
      )}
      <div aria-live="polite">{file && report && <Report name={file.name} report={report} gain={gain} />}</div>
    </Card>
  );
}

function Report({ name, report: r, gain }: { name: string; report: CsvReport; gain: ReturnType<typeof whatIf> | null }) {
  if (r.missingColumns.length)
    return (
      <p className="mt-4 rounded-lg bg-[#fdf3f3] px-4 py-3 text-[14px] text-[#a11c1c]">
        {name} has no column for {r.missingColumns.join(", ")}. Add {r.missingColumns.length === 1 ? "it" : "them"} to the first row and try again.
      </p>
    );
  const errors = r.issues.filter((i) => i.level === "error");
  const warnings = r.issues.filter((i) => i.level === "warning");
  const won = gain ? gain.lostBefore - gain.lostAfter : 0;
  return (
    <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <p className="text-[14px] text-[#374151]">
          {name}: {plural(r.rows, "row")}
        </p>
        <p className="mt-1 text-[20px] font-semibold">{plural(r.products.length, "product")} Muse can use</p>
        {gain && (
          <div className="mt-4 rounded-lg bg-[#f6f7f9] p-4">
            <p className="text-[14px] leading-relaxed text-[#1f2937]">
              {won > 0 ? (
                <>
                  With these, <strong>{won} of this week&apos;s {gain.lostBefore} lost shoppers</strong> would have got a look. Together they had {inr(gain.stake)} to spend.
                </>
              ) : (
                <>These wouldn&apos;t have helped any of this week&apos;s {gain.lostBefore} lost shoppers.</>
              )}
            </p>
            <p className="mt-2 text-[12px] text-[#5b6475]">Replayed from demo requests. Budgets are what they said, not sales you would have made.</p>
          </div>
        )}
        <p className="mt-4 text-[13px] leading-relaxed text-[#5b6475]">This checks the file only. Adding products to the live store needs a store connection, which this prototype doesn&apos;t have.</p>
      </div>
      <div>
        {r.issues.length === 0 ? (
          <Empty>No problems found.</Empty>
        ) : (
          <>
            <p className="flex flex-wrap gap-2">
              {errors.length > 0 && <Tag tone="bad">{plural(errors.length, "error")}: Muse can&apos;t use the product</Tag>}
              {warnings.length > 0 && <Tag tone="warn">{plural(warnings.length, "warning")}: works, but weaker</Tag>}
            </p>
            <ul className="mt-3 max-h-[300px] divide-y divide-[#eef0f4] overflow-y-auto text-[13px]" tabIndex={0} aria-label="Problems found">
              {[...errors, ...warnings].map((i, n) => (
                <li key={n} className="flex gap-3 py-2">
                  <span className="w-14 shrink-0 tabular-nums text-[#5b6475]">Row {i.row}</span>
                  <span className="text-[#1f2937]">
                    {i.level === "error" ? <strong className="font-medium text-[#a11c1c]">Error: </strong> : "Warning: "}
                    {i.text}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
