"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { isAvailable } from "@/lib/catalogue";
import { inr } from "@/lib/explain";
import { merchantById } from "@/lib/merchants";
import { ruledOut } from "@/lib/merchants/settings";
import { checkCsv, checkHealth, CORE, exampleCsv, missingFrom, toCsv, whatIf, type CsvReport } from "@/lib/studio/catalogue-check";
import { importProducts, type Import } from "@/lib/studio/catalogue-edit";
import { demoSessions } from "@/lib/studio/demo-sessions";
import type { Product } from "@/lib/types";
import { Meter } from "../charts";
import { useStudio } from "../context";
import { ProductEditor, TYPES as SLOT } from "../product-editor";
import { BUTTON, Card, download, Empty, FIELD, LINK, pct, plural, PRIMARY, SECONDARY, Stat, Tag } from "../ui";
import { Waiting } from "./overview";

/** The page reads what to show from its address, so an insight can link straight to one product or one problem. */
export const CatalogueView = () => (
  <Suspense fallback={<Waiting />}>
    <Catalogue />
  </Suspense>
);

function Catalogue() {
  const { merchant, data } = useStudio();
  const h = useMemo(() => checkHealth(merchant), [merchant]);
  const labels = new Map(merchant.muse.occasions.map((o) => [o.id, o.label]));
  const never = data?.analytics.products.never;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Products Muse can use" value={String(h.total)} note={h.total < merchant.products.length ? `${merchant.products.length - h.total} left out by your settings, or off sale` : "Your whole catalogue"} />
        <Stat label="With every detail" value={pct(h.complete / Math.max(1, h.total))} note="Photo, description, fabric, fit, colour, sizes, occasions and styles" />
        <Stat label="Sold out" value={String(h.soldOut.length)} note={h.soldOut.length ? "No stock in any size" : "Everything is in stock"} />
        <Stat label="Never suggested" value={never ? String(never.length) : "–"} note="In stock, but in nobody's looks this period" />
      </div>

      <Sync />
      <Products never={never ?? []} />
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

    </>
  );
}

const when = (t: number) => new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function Sync() {
  const { merchant, catalogue, changeCatalogue } = useStudio();
  const [state, setState] = useState<"idle" | "reading" | "done">("idle");
  const [undoing, setUndoing] = useState(false);
  const base = merchantById(merchant.id)!;
  const edits = Object.keys(catalogue.edits).length;
  const read = () => {
    setState("reading");
    window.setTimeout(() => {
      changeCatalogue((now) => ({ ...now, syncedAt: Date.now() }));
      setState("done");
    }, 700);
  };
  return (
    <Card title="Where your products come from" right={<Tag tone="good">In sync</Tag>}>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <p className="min-w-0 flex-1 basis-[300px] text-[14px] leading-relaxed text-[#374151]">
          {plural(base.products.length, "product")} from the demo store{catalogue.added.length ? `, ${catalogue.added.length} added from files` : ""}
          {edits ? `, ${edits} edited here` : ""}. {catalogue.syncedAt ? `Last read ${when(catalogue.syncedAt)}.` : "Read when the store was set up."} The demo store&apos;s catalogue doesn&apos;t change on its own; a real connection would keep prices and stock up to date.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={read} disabled={state === "reading"} className={SECONDARY}>
            {state === "reading" ? "Reading…" : "Read again"}
          </button>
          {(edits > 0 || catalogue.added.length > 0) &&
            (undoing ? (
              <>
                <span className="text-[14px]">Remove every edit and added product?</span>
                <button type="button" onClick={() => { changeCatalogue((now) => ({ ...now, edits: {}, added: [] })); setUndoing(false); }} className={`${BUTTON} bg-[#a11c1c] text-white hover:bg-[#861616]`}>
                  Remove them
                </button>
                <button type="button" onClick={() => setUndoing(false)} className={SECONDARY}>
                  Keep them
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setUndoing(true)} className={LINK}>
                Go back to the original catalogue
              </button>
            ))}
        </div>
      </div>
      <p role="status" className="text-[13px] text-[#14633f]">
        {state === "done" && <span className="mt-3 block">Read {plural(base.products.length, "product")}. Nothing has changed at the source, and your edits were kept.</span>}
      </p>
    </Card>
  );
}

const PAGE = 15;
const LOW = 5;
const units = (p: Product) => p.variants.reduce((n, v) => n + v.stock, 0);
const SHOWS: Record<string, string> = { "": "Every product", incomplete: "Missing details", gaps: "Some sizes sold out", never: "Never suggested", out: "Left out of Muse", edited: "Edited or added by you" };
const STOCKS: Record<string, string> = { "": "Any stock", in: "In stock", low: "Low on stock", none: "Sold out" };

function Products({ never }: { never: string[] }) {
  const { merchant, catalogue } = useStudio();
  const params = useSearchParams();
  const router = useRouter();
  const [find, setFind] = useState("");
  const [category, setCategory] = useState("");
  const [stock, setStock] = useState("");
  const [page, setPage] = useState(0);
  const show = Object.hasOwn(SHOWS, params.get("show") ?? "") ? (params.get("show") ?? "") : "";
  const editing = merchant.products.find((p) => p.id === params.get("edit"));

  const go = (change: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(change)) if (v) q.set(k, v); else q.delete(k);
    const text = q.toString();
    router.replace(`/studio/${merchant.id}/catalogue${text && `?${text}`}`, { scroll: false });
  };

  const q = find.trim().toLowerCase();
  const unseen = new Set(never);
  const rows = merchant.products.filter((p) => {
    if (q && !`${p.name} ${p.id} ${p.colour} ${p.fabric ?? ""}`.toLowerCase().includes(q)) return false;
    if (category && p.category !== category) return false;
    const n = units(p);
    if (stock === "in" ? n === 0 : stock === "none" ? n > 0 : stock === "low" && (n === 0 || n > LOW * p.variants.length)) return false;
    if (show === "incomplete") return missingFrom(p).length > 0;
    if (show === "gaps") return isAvailable(p) && p.variants.some((v) => v.stock === 0);
    if (show === "never") return unseen.has(p.id);
    if (show === "out") return !!ruledOut(merchant, p) || !p.active;
    if (show === "edited") return !!catalogue.edits[p.id] || !!p.imported;
    return true;
  });
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const here = Math.min(page, pages - 1);
  const reset = (fn: () => void) => () => { fn(); setPage(0); };
  const clear = reset(() => { setFind(""); setCategory(""); setStock(""); go({ show: null }); });

  return (
    <Card
      title="Products"
      note="Change anything here and the store and Muse follow at once."
      right={
        <button type="button" onClick={() => download(`${merchant.id}-catalogue.csv`, toCsv(merchant))} className={LINK}>
          Download as CSV
        </button>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <input type="search" aria-label="Search products" placeholder="Search by name, ID, colour or fabric" value={find} onChange={(e) => reset(() => setFind(e.target.value))()} className={FIELD} />
        <select aria-label="Category" value={category} onChange={(e) => reset(() => setCategory(e.target.value))()} className={FIELD}>
          <option value="">Every category</option>
          {[...new Set(merchant.products.map((p) => p.category))].sort().map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Stock" value={stock} onChange={(e) => reset(() => setStock(e.target.value))()} className={FIELD}>
          {Object.entries(STOCKS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select aria-label="Show" value={show} onChange={(e) => reset(() => go({ show: e.target.value || null }))()} className={FIELD}>
          {Object.entries(SHOWS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <p role="status" className="mt-3 text-[13px] text-[#5b6475]">
        {plural(rows.length, "product")}
        {(q || category || stock || show) && (
          <>
            {" "}
            <button type="button" onClick={clear} className={LINK}>
              Clear filters
            </button>
          </>
        )}
      </p>
      {rows.length === 0 ? (
        <div className="mt-3">
          <Empty>{show === "incomplete" && !q && !category && !stock ? "Every product has all its details." : "No products match."}</Empty>
        </div>
      ) : (
        <div className="-mx-5 mt-2 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
          <table className="w-full min-w-[820px] text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-[#5b6475]">
                <th className="py-2 font-normal">Product</th>
                <th className="py-2 pl-4 font-normal">Category</th>
                <th className="py-2 pl-4 text-right font-normal">Price</th>
                <th className="py-2 pl-4 font-normal">Stock</th>
                <th className="py-2 pl-4 font-normal">Details</th>
                <th className="py-2 pl-4 font-normal">In Muse</th>
                <th className="py-2 pl-4" aria-label="Edit" />
              </tr>
            </thead>
            <tbody>
              {rows.slice(here * PAGE, (here + 1) * PAGE).map((p) => {
                const [n, gone, missing, rule] = [units(p), p.variants.filter((v) => v.stock === 0).map((v) => v.size), missingFrom(p), ruledOut(merchant, p)];
                return (
                  <tr key={p.id} className="border-t border-[#eef0f4] align-middle hover:bg-[#f6f7f9]">
                    <td className="py-2">
                      <span className="flex items-center gap-3">
                        <span className="relative h-14 w-12 shrink-0 overflow-hidden rounded-md bg-studio">
                          <ProductImage product={p} sizes="48px" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14px]">{p.name}</span>
                          <span className="block text-[12px] text-[#5b6475]">
                            {p.id} · <span className="capitalize">{p.colour}</span>
                            {p.imported ? " · From a file" : catalogue.edits[p.id] ? " · Edited" : ""}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="py-2 pl-4">
                      {p.category}
                      <span className="block text-[12px] text-[#5b6475]">{SLOT[p.slot]}</span>
                    </td>
                    <td className="py-2 pl-4 text-right tabular-nums">
                      {inr(p.price)}
                      {p.compareAt && <span className="block text-[12px] text-[#5b6475] line-through">{inr(p.compareAt)}</span>}
                    </td>
                    <td className="py-2 pl-4 tabular-nums">
                      {n === 0 ? <Tag tone="bad">Sold out</Tag> : n}
                      {n > 0 && gone.length > 0 && <span className="block text-[12px] text-[#8a4b00]">Out of {gone.join(", ")}</span>}
                    </td>
                    <td className="py-2 pl-4">{missing.length ? <Tag tone="warn">No {missing[0]}{missing.length > 1 ? ` +${missing.length - 1}` : ""}</Tag> : <Tag tone="good">Complete</Tag>}</td>
                    <td className="py-2 pl-4">{!p.active ? <Tag>Off sale</Tag> : rule ? <span className="text-[12px] text-[#5b6475]">{rule}</span> : n === 0 ? <span className="text-[12px] text-[#5b6475]">Waiting for stock</span> : "Yes"}</td>
                    <td className="py-2 pl-4 text-right">
                      <button type="button" onClick={() => go({ edit: p.id })} aria-label={`Edit ${p.name}`} className={`${LINK} min-h-10`}>
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="button" disabled={here === 0} onClick={() => setPage(here - 1)} className={SECONDARY}>
            Back
          </button>
          <p className="text-[13px] tabular-nums text-[#5b6475]">
            Page {here + 1} of {pages}
          </p>
          <button type="button" disabled={here === pages - 1} onClick={() => setPage(here + 1)} className={SECONDARY}>
            Next
          </button>
        </div>
      )}
      {editing && <ProductEditor key={editing.id} product={editing} onClose={() => go({ edit: null })} />}
    </Card>
  );
}

const MAX_BYTES = 3_000_000;

function CsvCheck() {
  const { merchant, catalogue, changeCatalogue } = useStudio();
  const [brought, setBrought] = useState<Import | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const report = useMemo(() => (file ? checkCsv(file.text, merchant) : null), [file, merchant]);
  const gain = useMemo(() => (report?.products.length ? whatIf(merchant, report.products, demoSessions(merchant)) : null), [report, merchant]);

  const take = async (f: File | undefined) => {
    if (!f) return;
    setProblem(null);
    setBrought(null);
    if (f.size > MAX_BYTES) return setProblem("That file is over 3 MB. Split it and check one part at a time.");
    if (!/\.csv$/i.test(f.name) && f.type !== "text/csv") return setProblem("That isn't a CSV file. In a spreadsheet, choose Download or Save as, then CSV.");
    setFile({ name: f.name, text: await f.text() });
  };

  const bring = () => {
    if (!report) return;
    const result = importProducts(merchantById(merchant.id)!, catalogue, report.products);
    changeCatalogue(() => result.overlay);
    setBrought(result);
    setFile(null);
  };

  return (
    <Card
      title="Add products from a file"
      note="Muse checks your CSV first, and shows which of this week's lost shoppers it would have helped. Nothing is added until you say so. The file stays in your browser."
    >
      <span id="import" className="block scroll-mt-6" />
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
        <button type="button" onClick={() => { setProblem(null); setBrought(null); setFile({ name: "Example file", text: exampleCsv(merchant) }); }} className={SECONDARY}>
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
      <div aria-live="polite">{file && report && <Report name={file.name} report={report} gain={gain} onAdd={bring} />}
        {brought && (
          <p className="mt-4 rounded-lg bg-[#e8f6ee] px-4 py-3 text-[14px] text-[#14633f]">
            {brought.added > 0 && `${plural(brought.added, "product")} added`}
            {brought.added > 0 && brought.updated > 0 && ", "}
            {brought.updated > 0 && `${plural(brought.updated, "product")} updated`}
            {brought.added + brought.updated === 0 ? "Nothing could be added." : ". They're in your store now, and Muse can suggest them."}
            {brought.skipped.length > 0 && ` Left out: ${brought.skipped.join(", ")}. The ID can only have letters, numbers, dots and dashes.`}
          </p>
        )}
      </div>
    </Card>
  );
}

function Report({ name, report: r, gain, onAdd }: { name: string; report: CsvReport; gain: ReturnType<typeof whatIf> | null; onAdd: () => void }) {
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
        {r.products.length > 0 && (
          <button type="button" onClick={onAdd} className={`${PRIMARY} mt-5`}>
            Add {plural(r.products.length, "product")} to the store
          </button>
        )}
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
