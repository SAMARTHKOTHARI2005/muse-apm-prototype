"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ProductImage } from "@/components/product/product-image";
import { getProduct } from "@/lib/catalogue";
import { SWATCH } from "@/lib/colours";
import { inr } from "@/lib/explain";
import { colourGaps, nameOf } from "@/lib/studio/analytics";
import type { ProductRow } from "@/lib/studio/metrics";
import { Columns, Funnel, Legend, Ranked, shortDay, SplitBars } from "../charts";
import { useStudio, type StudioData } from "../context";
import { RangeBar } from "../range-bar";
import { Card, csv, download, Empty, FIELD, Figures, LINK, pct, plural, SECONDARY, Segmented, Tag } from "../ui";
import { Waiting } from "./overview";

const ASKED = "#6a4ce2";
const STOCKED = "#8d97a8";
type Tab = "shoppers" | "products" | "commerce" | "returns";
const TABS: { value: Tab; label: string }[] = [
  { value: "shoppers", label: "Shoppers" },
  { value: "products", label: "Products" },
  { value: "commerce", label: "Commerce" },
  { value: "returns", label: "Returns and fit" },
];

/** The rows behind each tab, as a spreadsheet would want them. */
function report(tab: Tab, d: StudioData): (string | number)[][] {
  if (tab === "products")
    return [["Product ID", "Name", "Category", "Price", "Suggested", "Viewed", "Tried on", "Added to bag", "Ordered", "Swapped out", "Swapped in"], ...d.rows.map((r) => { const p = getProduct(r.id)!; return [r.id, p.name, p.category, p.price, r.shown, r.viewed, r.tried, r.added, r.ordered, r.swappedOut, r.swappedIn]; })];
  if (tab === "commerce") return [[d.time.unit === "week" ? "Week from" : "Day", "Muse visits", "Got a look", "Try-ons", "Orders", "Revenue"], ...d.time.buckets.map((b) => [b.day, b.sessions, b.completed, b.tryOns, b.orders, b.revenue])];
  if (tab === "returns") return [["Product ID", "Name", "Visits it was suggested in", "Sizes sold out"], ...d.sizeGaps.map((g) => [g.id, nameOf(g.id), g.shown, g.out.join(" ")])];
  const b = d.behaviour;
  return [["Group", "Name", "Visits"], ...b.occasions.map((x) => ["Occasion", x.label, x.count]), ...b.styles.map((x) => ["Style", x.label, x.count]), ...b.colours.map((x) => ["Colour asked for", x.label, x.count]), ...d.rows.filter((r) => r.swappedOut + r.removed).map((r) => ["Turned down", nameOf(r.id), r.swappedOut + r.removed])];
}

export function AnalyticsView() {
  const { merchant, data } = useStudio();
  const [tab, setTab] = useState<Tab>("shoppers");
  return (
    <>
      <RangeBar />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Section" value={tab} options={TABS} onChange={setTab} />
        <button
          type="button"
          disabled={!data}
          onClick={() => data && download(`${merchant.id}-${tab}-${data.range.from}-to-${data.range.to}.csv`, csv([["Demo data: most visits are made up"], ...report(tab, data)]))}
          className={SECONDARY}
        >
          Download as CSV
        </button>
      </div>
      {!data ? <Waiting /> : tab === "shoppers" ? <Shoppers d={data} /> : tab === "products" ? <Products d={data} /> : tab === "commerce" ? <Commerce d={data} /> : <Returns d={data} />}
    </>
  );
}

function Shoppers({ d }: { d: StudioData }) {
  const { analytics: a, behaviour: b } = d;
  const gaps = new Set(colourGaps(a).map((c) => c.colour));
  const widest = Math.max(0.01, ...a.colours.flatMap((c) => [c.askedShare, c.shelfShare]));
  const refused = d.rows.map((r) => ({ id: r.id, count: r.swappedOut + r.removed, of: r.shown })).filter((r) => r.count).sort((x, y) => y.count - x.count).slice(0, 6);
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="What they were dressing for" note="Checked against your catalogue as it is now.">
          <SplitBars rows={a.occasions} head="Occasion" />
        </Card>
        <Card title="What they wanted to spend" note={b.budget.median ? `For the whole look. Half gave ${inr(b.budget.median)} or less.` : "Only shoppers who gave a budget, for the whole look."}>
          <SplitBars rows={a.budgets} head="Budget" />
        </Card>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Styles they like" note="From what they said, or picked in their style profile.">
          {b.styles.length ? <Ranked rows={b.styles} of={d.now.asked} /> : <Empty>No styles mentioned in this period.</Empty>}
        </Card>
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
                <th className="hidden w-[70px] pb-2 sm:table-cell" aria-label="Verdict" />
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
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Pieces they turned down" note="Swapped for something else, or taken out of a look.">
          {refused.length ? <Lines rows={refused.map((r) => ({ ids: [r.id], text: nameOf(r.id), value: `${r.count} of ${r.of.toLocaleString("en-IN")} visits` }))} /> : <Empty>Nobody changed a look in this period.</Empty>}
        </Card>
        <Card title="Your own requests" note="What you type into Muse in this browser is counted with the rest.">
          {d.recent.length ? (
            <ul className="space-y-2">
              {d.recent.map((r) => (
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

function Lines({ rows }: { rows: { ids: string[]; text: string; value: string; note?: string }[] }) {
  return (
    <ul className="-my-2 divide-y divide-[#eef0f4]">
      {rows.map((r) => (
        <li key={r.ids.join()} className="flex items-center gap-3 py-2 text-[14px]">
          <span className="flex shrink-0 gap-1">
            {r.ids.map((id) => {
              const p = getProduct(id);
              return (
                p && (
                  <span key={id} className="relative h-12 w-11 overflow-hidden rounded-md bg-studio">
                    <ProductImage product={p} sizes="44px" />
                  </span>
                )
              );
            })}
          </span>
          <span className="min-w-0 flex-1">
            {r.text}
            {r.note && <span className="block text-[12px] text-[#5b6475]">{r.note}</span>}
          </span>
          <span className="shrink-0 text-right text-[13px] tabular-nums text-[#374151]">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

type Key = "shown" | "tried" | "added" | "ordered" | "swappedOut" | "rate";
const COLUMNS: { key: Key; label: string }[] = [
  { key: "shown", label: "Suggested" },
  { key: "tried", label: "Tried on" },
  { key: "added", label: "Added" },
  { key: "ordered", label: "Ordered" },
  { key: "swappedOut", label: "Swapped out" },
  { key: "rate", label: "Added when suggested" },
];
const rate = (r: ProductRow) => (r.shown ? r.added / r.shown : 0);

function Products({ d }: { d: StudioData }) {
  const { merchant } = useStudio();
  const [sort, setSort] = useState<{ key: Key; down: boolean }>({ key: "shown", down: true });
  const [category, setCategory] = useState("");
  const [only, setOnly] = useState(false);
  const [all, setAll] = useState(false);
  const typical = useMemo(() => { const [s, a] = d.rows.reduce(([s, a], r) => [s + r.shown, a + r.added], [0, 0]); return s ? a / s : 0; }, [d.rows]);
  const tries = d.rows.map((r) => r.tried).sort((a, b) => a - b);
  const often = tries[Math.floor(tries.length * 0.6)] ?? 0;
  /** Tried on more than most, bagged far less than most. */
  const stuck = (r: ProductRow) => r.tried >= Math.max(5, often) && rate(r) < typical * 0.6;
  const value = (r: ProductRow) => (sort.key === "rate" ? rate(r) : r[sort.key]);
  const rows = d.rows.filter((r) => (!category || getProduct(r.id)!.category === category) && (!only || stuck(r))).sort((a, b) => (sort.down ? value(b) - value(a) : value(a) - value(b)));
  const categories = [...new Set(d.rows.map((r) => getProduct(r.id)!.category))].sort();
  const shown = all ? rows : rows.slice(0, 12);

  return (
    <>
      <Card title="How each product did" note="Counted in visits. Click a heading to sort.">
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className={`${FIELD} max-w-[220px]`}>
            <option value="">Every category</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <label className="flex min-h-10 cursor-pointer items-center gap-2 text-[14px] text-[#374151]">
            <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} className="h-4 w-4 accent-[#2563eb]" />
            Tried on often, rarely added
          </label>
        </div>
        {rows.length === 0 ? (
          <Empty>{only ? "Nothing fits that in this period." : "No products were suggested in this period."}</Empty>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
            <table className="w-full min-w-[760px] text-[13px]">
              <thead>
                <tr className="text-[12px] text-[#5b6475]">
                  <th className="pb-2 text-left font-normal">Product</th>
                  {COLUMNS.map((c) => (
                    <th key={c.key} aria-sort={sort.key === c.key ? (sort.down ? "descending" : "ascending") : "none"} className="pb-2 pl-3 text-right font-normal">
                      <button type="button" onClick={() => setSort({ key: c.key, down: sort.key === c.key ? !sort.down : true })} className={`min-h-8 ${sort.key === c.key ? "font-medium text-[#0f172a]" : "hover:text-[#0f172a]"}`}>
                        {c.label} <span aria-hidden="true">{sort.key === c.key ? (sort.down ? "↓" : "↑") : ""}</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {shown.map((r) => {
                  const p = getProduct(r.id)!;
                  return (
                    <tr key={r.id} className="border-t border-[#eef0f4] hover:bg-[#f6f7f9]">
                      <td className="py-2">
                        <Link href={`/studio/${merchant.id}/catalogue?edit=${r.id}`} className="flex items-center gap-3 hover:text-[#1d4ed8]">
                          <span className="relative h-10 w-9 shrink-0 overflow-hidden rounded-md bg-studio">
                            <ProductImage product={p} sizes="36px" />
                          </span>
                          <span className="min-w-0">
                            {p.name} {stuck(r) && <Tag tone="warn">Tried, not added</Tag>}
                          </span>
                        </Link>
                      </td>
                      {COLUMNS.map((c) => (
                        <td key={c.key} className="py-2 pl-3 text-right">
                          {c.key === "rate" ? pct(rate(r)) : r[c.key].toLocaleString("en-IN")}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 12 && (
          <button type="button" onClick={() => setAll(!all)} className={`${LINK} mt-4`}>
            {all ? "Show fewer" : `Show all ${rows.length}`}
          </button>
        )}
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Swapped most often" note="What shoppers took out, and what they put in.">
          {d.combos.swaps.length ? <Lines rows={d.combos.swaps.slice(0, 6).map((s) => ({ ids: [s.a, s.b], text: `${nameOf(s.a)} for ${nameOf(s.b)}`, value: plural(s.count, "time") }))} /> : <Empty>No swaps in this period.</Empty>}
        </Card>
        <Card title="Bagged together" note="Pairs that went into the bag in the same visit.">
          {d.combos.together.length ? <Lines rows={d.combos.together.slice(0, 6).map((s) => ({ ids: [s.a, s.b], text: `${nameOf(s.a)} and ${nameOf(s.b)}`, value: plural(s.count, "visit") }))} /> : <Empty>Nothing was bagged in this period.</Empty>}
        </Card>
      </div>
      <Card title="Colour pairings" note="Top with trousers. How many shoppers who saw each one tried it on or bagged it.">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[12px] text-[#5b6475]">
              <th className="pb-2 font-normal">Pairing</th>
              <th className="pb-2 text-right font-normal">Seen in</th>
              <th className="pb-2 text-right font-normal">Tried or bagged</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {d.combos.colours.slice(0, 8).map((c) => (
              <tr key={c.top + c.bottom} className="border-t border-[#eef0f4]">
                <td className="py-2">
                  {[c.top, c.bottom].map((x) => (
                    <span key={x} aria-hidden="true" className="mr-1 inline-block h-4 w-4 rounded-full border border-black/15 align-[-3px]" style={{ background: SWATCH[x] }} />
                  ))}
                  <span className="ml-1 inline-block first-letter:uppercase">
                    {c.top} with {c.bottom}
                  </span>
                </td>
                <td className="py-2 text-right">{plural(c.shown, "visit")}</td>
                <td className="py-2 text-right">{pct(c.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

function Commerce({ d }: { d: StudioData }) {
  const { comparing } = useStudio();
  const [n, w, t] = [d.now, comparing ? d.was : null, d.behaviour.triedFirst];
  const vs = (k: "orders" | "revenue" | "aov" | "conversion" | "itemsPerOrder") => (w ? { now: n[k], was: w[k] } : {});
  return (
    <>
      <Card title="Orders with Muse in them" note="Only the pieces that came from Muse are counted. Whether Muse caused the sale is for the experiment to say." right={<Tag>Associated with Muse</Tag>}>
        <Figures
          items={[
            { label: "Revenue", value: inr(n.revenue), note: "Muse pieces, at the price paid", ...vs("revenue") },
            { label: "Orders", value: n.orders.toLocaleString("en-IN"), note: "With at least one Muse piece", ...vs("orders") },
            { label: "Conversion rate", value: `${(n.conversion * 100).toFixed(1)}%`, note: "Orders out of all Muse visits", ...vs("conversion") },
            { label: "Average order value", value: inr(n.aov), note: "Muse pieces only", ...vs("aov") },
            { label: "Items per order", value: n.itemsPerOrder.toFixed(1), note: "Muse pieces only", ...vs("itemsPerOrder") },
          ]}
        />
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Revenue over time" note={d.time.unit === "week" ? "By week." : "By day."}>
          <Columns measure="Revenue" format={inr} rows={d.time.buckets.map((b) => ({ key: b.day, label: shortDay(b.day), full: d.time.unit === "week" ? `Week from ${shortDay(b.day)}` : shortDay(b.day, true), value: b.revenue }))} />
        </Card>
        <Card title="Where visits stop">
          <Funnel steps={d.funnel} />
        </Card>
      </div>
      <Card title="Does trying on go with buying?" note="Shoppers who saw a look, split by whether they tried one on. Keener shoppers may simply try more, so this isn't proof that trying on sells.">
        <Figures
          items={[
            { label: "Tried a look on", value: pct(t.tried), note: "Put something in the bag" },
            { label: "Didn't try one on", value: pct(t.notTried), note: "Put something in the bag" },
          ]}
        />
      </Card>
    </>
  );
}

function Returns({ d }: { d: StudioData }) {
  const { merchant } = useStudio();
  return (
    <>
      <Card title="Returns" right={<Tag>No data yet</Tag>}>
        <p className="max-w-[70ch] text-[14px] leading-relaxed text-[#374151]">
          Muse hasn&apos;t received any returns for this store, so there is nothing to show here. Once your order system is connected, this page would list return rates and reasons by product and size, and compare
          Muse orders with the rest.
        </p>
      </Card>
      <Card title="Sizes shoppers couldn't have" note="Pieces Muse suggested in this period that are sold out in some sizes today. A shopper who wears those sizes never sees them.">
        {d.sizeGaps.length ? (
          <>
            <Lines rows={d.sizeGaps.map((g) => ({ ids: [g.id], text: nameOf(g.id), note: `Suggested in ${g.shown.toLocaleString("en-IN")} visits`, value: `Out of ${g.out.join(", ")}` }))} />
            <Link href={`/studio/${merchant.id}/catalogue?show=gaps`} className={`${LINK} mt-4 inline-block`}>
              Update stock in the catalogue
            </Link>
          </>
        ) : (
          <Empty>Everything Muse suggested is in stock in every size.</Empty>
        )}
      </Card>
    </>
  );
}
