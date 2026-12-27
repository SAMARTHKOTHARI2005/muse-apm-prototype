// Muse Studio's reports: visits become numbers, numbers become insights, and what a merchant changes reaches shoppers.
import { describe, expect, it } from "vitest";
import { POST as muse } from "@/app/api/muse/route";
import { POST as studio } from "@/app/api/studio/route";
import type { MuseEvent } from "@/lib/client/local-store";
import { getProduct, isAvailable } from "@/lib/catalogue";
import { merchants } from "@/lib/merchants";
import { NO_OVERLAY, parseOverlay, withOverlay, type Overlay } from "@/lib/merchants/overlay";
import { forMerchant } from "@/lib/server/live";
import { checkCsv, exampleCsv, missingFrom, toCsv } from "@/lib/studio/catalogue-check";
import { changesTo, importProducts, originalOf, withEdit } from "@/lib/studio/catalogue-edit";
import { demoJourneys, liveJourneys, parseJourneys } from "@/lib/studio/journeys";
import { before, byMonth, daysIn, funnel, lastDays, overTime, productRows, totals, within } from "@/lib/studio/metrics";
import { costOf, ended, invoices, moveTo, nextMonth, PLANS, sessionPrice, settle, START, upgradeCost } from "@/lib/studio/plans";

const [first] = merchants;
const post = (body: unknown) => new Request("http://t", { method: "POST", body: JSON.stringify(body) });
const TODAY = new Date("2026-12-25T23:59:00+05:30");

describe.each(merchants.map((m) => [m.id, m] as const))("Reports for %s", (_, m) => {
  const js = demoJourneys(m, TODAY);
  const range = lastDays(28, TODAY.getTime());
  const now = within(js, range);
  const t = totals(now);

  it("add up the same way in every chart", () => {
    const { buckets } = overTime(now, range);
    const sum = (key: "sessions" | "completed" | "tryOns" | "orders" | "revenue") => buckets.reduce((n, b) => n + b[key], 0);
    expect([sum("sessions"), sum("completed"), sum("tryOns"), sum("orders"), sum("revenue")]).toEqual([t.sessions, t.completed, t.tryOns, t.orders, t.revenue]);
    const steps = funnel(now);
    expect([steps[0].count, steps[2].count, steps[5].count]).toEqual([t.sessions, t.completed, t.orders]);
    steps.slice(1).forEach((s, i) => expect(s.count).toBeLessThanOrEqual(steps[i].count));
    expect(byMonth(js).reduce((n, x) => n + x.tryOns, 0)).toBe(totals(js).tryOns);
  });

  it("compare with a period of the same length just before", () => {
    expect(daysIn(before(range))).toBe(28);
    expect(within(js, before(range)).filter((j) => now.includes(j))).toEqual([]);
  });

  it("never count more shoppers bagging or trying a product than were shown or swapped to it", () => {
    for (const r of productRows(now)) {
      expect(r.added).toBeLessThanOrEqual(r.shown + r.swappedIn);
      expect(r.ordered).toBeLessThanOrEqual(r.added);
    }
  });

  it("charge orders at the store's own prices", () => {
    for (const j of now) if (j.order) expect(j.order.total).toBe(j.order.ids.reduce((n, id) => n + getProduct(id)!.price, 0));
  });

  it("say nothing in an insight about a product the store doesn't sell", async () => {
    const r = (await (await studio(post({ merchant: m.id }))).json()) as { insights: { observed: string; products: string[] }[] };
    expect(r.insights.length).toBeGreaterThan(2);
    for (const i of r.insights) {
      expect(i.observed).toMatch(/\d/); // always from a count
      for (const id of i.products) expect(m.products.some((p) => p.id === id)).toBe(true);
    }
  });
});

describe("This browser's own visits", () => {
  const [a, b, c] = first.products.filter(isAvailable);
  const e = (type: MuseEvent["type"], data?: Record<string, unknown>, s = "one"): MuseEvent => ({ t: Date.now(), s, type, data });
  const events = [
    e("muse_opened"), e("brief", { occasion: "office", budget: 6000 }), e("looks_shown", { looks: [[a.id, b.id]] }), e("try_on", { ids: [a.id, b.id] }), e("try_on_done", { ids: [a.id, b.id] }),
    e("swap", { from: b.id, to: c.id, with: [a.id] }), e("add_look", { ids: [a.id, c.id] }), e("checkout_started"),
    e("purchase", { styled: [a.id, c.id], items: [{ id: a.id, qty: 1, price: a.price }, { id: c.id, qty: 1, price: c.price }] }),
    e("product_viewed", { id: a.id }, "two"), // looked round the store, never opened Muse
  ];
  const mine = parseJourneys(JSON.parse(JSON.stringify(liveJourneys(events))), first);

  it("become one journey, from opening Muse to the order", () => {
    expect(mine).toHaveLength(1);
    expect(totals(mine)).toMatchObject({ sessions: 1, completed: 1, tryOns: 1, checkouts: 1, orders: 1, revenue: a.price + c.price, live: 1 });
  });

  it("move the numbers a merchant sees", async () => {
    const ask = async (journeys: unknown) => ((await (await studio(post({ merchant: first.id, journeys }))).json()) as { now: { orders: number; revenue: number } }).now;
    const [without, withMine] = [await ask([]), await ask(mine)];
    expect(withMine.orders - without.orders).toBe(1);
    expect(withMine.revenue - without.revenue).toBe(a.price + c.price);
  });

  it("are ignored when they make no sense", () => {
    expect(parseJourneys([{ at: "never" }, null, "x"], first)).toEqual([]);
    expect(parseJourneys([{ at: new Date().toISOString(), added: ["NOT-REAL"], order: { ids: ["NOT-REAL"], total: 5 } }], first)[0]).toMatchObject({ added: [], order: null });
  });
});

describe("Changing the catalogue in Studio", () => {
  const ask = async (extra: object) => (await (await muse(post({ merchant: first.id, message: "office look under 6000", ...extra }))).json()) as { looks: { ids: string[] }[] };
  const p = first.products.find(isAvailable)!;

  it("keeps only what differs, and nothing once it is put back", () => {
    const patch = changesTo(p, { ...p, price: p.price + 100 });
    expect(patch).toEqual({ price: p.price + 100 });
    expect(withEdit(withEdit(NO_OVERLAY, p.id, patch), p.id, changesTo(p, p)).edits).toEqual({});
  });

  it("stops Muse suggesting a product once it sells out", async () => {
    const [id] = (await ask({})).looks[0].ids;
    const old = originalOf(first, NO_OVERLAY, id)!;
    const catalogue = withEdit(NO_OVERLAY, id, changesTo(old, { ...old, variants: old.variants.map((v) => ({ ...v, stock: 0 })) }));
    const after = await ask({ catalogue });
    expect(after.looks.length).toBeGreaterThan(0);
    expect(after.looks.flatMap((l) => l.ids)).not.toContain(id);
  });

  it("holds a budget to the new price", async () => {
    const [id] = (await ask({})).looks[0].ids;
    const after = await ask({ catalogue: { ...NO_OVERLAY, edits: { [id]: { price: 9000 } } } });
    expect(after.looks.flatMap((l) => l.ids)).not.toContain(id);
  });

  it("stops suggesting a category that has been left out", async () => {
    const shoes = first.products.find((x) => x.id === getProduct(x.id)!.id && x.slot === "footwear")!.category;
    const after = await ask({ settings: { blocked: [shoes] } });
    for (const id of after.looks.flatMap((l) => l.ids)) expect(getProduct(id)!.category).not.toBe(shoes);
  });

  it("brings a file in, and the products survive the trip to the server", async () => {
    const rows = checkCsv(exampleCsv(first), first).products;
    const { overlay, added, updated, skipped } = importProducts(first, NO_OVERLAY, rows, 1);
    expect([added, updated, skipped]).toEqual([rows.length, 0, []]); // everything the check passed really goes in
    const sent: Overlay = parseOverlay(JSON.parse(JSON.stringify(overlay)), first);
    expect(sent.added.map((x) => x.id)).toEqual(overlay.added.map((x) => x.id));
    const live = withOverlay(first, sent);
    expect(live.products).toHaveLength(first.products.length + added);
    await forMerchant(live, async () => expect(getProduct(sent.added[0].id)?.name).toBe(sent.added[0].name));
  });

  it("changes nothing when a store's own export is brought back", () => {
    const r = importProducts(first, NO_OVERLAY, checkCsv(toCsv(first), first).products, 1);
    expect([r.added, r.updated, r.skipped]).toEqual([0, first.products.length, []]);
    expect(r.overlay.edits).toEqual({});
  });

  it("names the details a product is missing", () => {
    expect(missingFrom({ ...p, description: undefined, styles: [] })).toEqual(["description", "styles"]);
  });
});

describe("Plans", () => {
  const [starter, growth, enterprise] = PLANS;
  it("match the prices in the pitch deck", () => {
    expect(PLANS.map((p) => [p.name, p.price, p.sessions])).toEqual([["Starter", 1999, 1000], ["Growth", 4999, 2500], ["Enterprise", 24999, 12500]]);
    expect([1200, 2499, 2500, 3199, 3200, 3999, 4000, 9000].map(sessionPrice)).toEqual([2, 2, 3, 3, 4, 4, 5, 5]);
  });
  it("still open for a browser that saved the old name of the biggest plan", () => {
    const old = { id: "scale", next: null, log: [{ id: "growth", from: "2026-01-01" }, { id: "scale", from: "2026-11-01" }] };
    expect(settle(old, "2026-12")).toEqual({ id: "enterprise", next: null, log: [{ id: "growth", from: "2026-01-01" }, { id: "enterprise", from: "2026-11-01" }] });
    expect(settle({ id: "growth", next: { id: "scale", from: "2027-01" } }, "2026-12").next).toEqual({ id: "enterprise", from: "2027-01" });
  });
  it("change at the right time", () => {
    expect(settle({ id: "growth", next: { id: "starter", from: "2027-01" } }, "2026-12").id).toBe("growth");
    expect(settle({ id: "growth", next: { id: "starter", from: "2027-01" } }, "2027-01")).toMatchObject({ id: "starter", next: null });
    expect(ended(settle({ id: "growth", next: { id: "none", from: "2027-01" } }, "2027-02"), "2027-02")).toBe(true);
    expect(settle("nonsense", "2026-12").id).toBe("growth");
    expect(nextMonth("2026-12")).toBe("2027-01");
  });
  it("charge for part of a month, and for usage past the plan", () => {
    expect(upgradeCost(growth, enterprise, "2026-12-01")).toBe(20000);
    expect(upgradeCost(growth, enterprise, "2026-12-31")).toBe(Math.round(20000 / 31));
    const month = (m: string, asked: number) => ({ month: m, asked, tryOns: 900 }) as Parameters<typeof invoices>[0][number];
    const bills = invoices([month("2026-09", 1), month("2026-10", 990), month("2026-11", 1110), month("2026-12", 5)], "2026-12", 2700, { ...START, id: "starter", log: [{ id: "starter", from: "2026-01-01" }] });
    expect(bills.map((b) => [b.month, b.total])).toEqual([["2026-11", 1999 + 110 * 3], ["2026-10", 1999]]);
  });
  it("leave old bills alone, and add only part of a month, when a store upgrades", () => {
    const now = moveTo(START, "enterprise", "2026-12-16");
    const cost = (m: string, s: typeof now) => costOf(m, 10, 2700, s).total;
    expect(cost("2026-11", now)).toBe(growth.price);
    expect(cost("2026-12", now)).toBe(growth.price + upgradeCost(growth, enterprise, "2026-12-16"));
    expect(cost("2027-01", now)).toBe(enterprise.price);
    const later = settle({ ...now, next: { id: "starter", from: "2027-02" } }, "2027-02");
    expect([cost("2027-01", later), cost("2027-02", later)]).toEqual([enterprise.price, starter.price]);
  });
});
