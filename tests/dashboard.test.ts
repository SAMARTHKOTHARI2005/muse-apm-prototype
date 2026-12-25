// Muse Studio: the analytics, the experiment statistics, the CSV checker and the merchant's own settings.
import { describe, expect, it } from "vitest";
import { POST as muse } from "@/app/api/muse/route";
import { POST as studio } from "@/app/api/studio/route";
import { fallbackOpportunityWords, lostBecause } from "@/lib/ai/merchant-words";
import { contrast } from "@/lib/contrast";
import { runningEdits } from "@/lib/edits";
import { merchants } from "@/lib/merchants";
import { DEFAULT_SETTINGS, parseSettings, PLATFORM_DISCOUNT_MAX, recommendable, recommendableWith, withSettings } from "@/lib/merchants/settings";
import { analyse } from "@/lib/studio/analytics";
import { checkCsv, checkHealth, exampleCsv, readCsv, toCsv, whatIf } from "@/lib/studio/catalogue-check";
import { demoSessions } from "@/lib/studio/demo-sessions";
import { compare, pValue, runTest, verdict, visitorsNeeded, type Arm } from "@/lib/studio/experiment";
import { liveRequests } from "@/lib/studio/live-requests";
import { findOpportunities, replay, stats } from "@/lib/studio/opportunities";

const [first] = merchants;
const post = (body: unknown) => new Request("http://t", { method: "POST", body: JSON.stringify(body) });

describe.each(merchants.map((m) => [m.id, m] as const))("Studio numbers for %s", (_, m) => {
  const replayed = replay(demoSessions(m), m);
  const a = analyse(replayed, m);

  it("agree with each other, whichever chart you add up", () => {
    const s = stats(replayed);
    const sum = (rows: { served: number; lost: number }[]) => rows.reduce((n, r) => n + r.served + r.lost, 0);
    expect(a.funnel[0].count).toBe(s.sessions);
    expect(a.funnel[1].count).toBe(s.served);
    expect(a.funnel.at(-1)!.count).toBe(s.orders);
    expect(sum(a.occasions)).toBe(s.sessions);
    expect(sum(a.budgets)).toBe(replayed.filter((r) => r.session.brief.budget !== null).length);
    expect(a.days.reduce((n, d) => n + d.asked, 0)).toBe(s.sessions);
    expect(a.days).toHaveLength(7);
  });

  it("narrow at every step of the funnel, and say which steps are simulated", () => {
    a.funnel.slice(1).forEach((f, i) => expect(f.count).toBeLessThan(a.funnel[i].count));
    expect(a.funnel.map((f) => f.simulated)).toEqual([false, false, true, true, true]);
  });

  it("reads its own exported catalogue back with nothing lost", () => {
    const r = checkCsv(toCsv(m), m);
    expect(r.issues.filter((i) => i.level === "error")).toEqual([]);
    expect(r.products.map((p) => [p.id, p.slot, p.price, p.colour])).toEqual(m.products.map((p) => [p.id, p.slot, p.price, p.colour]));
    expect(r.products.map((p) => p.variants.map((v) => v.stock))).toEqual(m.products.map((p) => p.variants.map((v) => v.stock)));
  });

  it("finds the planted mistakes in the example file, and what the good rows would win back", () => {
    const r = checkCsv(exampleCsv(m), m);
    expect(r.issues.filter((i) => i.level === "error").map((i) => i.row)).toEqual([6, 7, 8]);
    expect(r.products.map((p) => p.id)).toEqual(["NEW-01", "NEW-02", "NEW-03", "NEW-04", "NEW-08"]);
    const w = whatIf(m, r.products, demoSessions(m));
    expect(w.lostBefore).toBe(replayed.filter((x) => !x.served).length);
    expect(w.lostAfter).toBeLessThan(w.lostBefore);
  });

  it("can dress every occasion the store offers", () => {
    for (const c of checkHealth(m).coverage) expect(c.looks).toBeGreaterThan(0);
  });
});

describe("The CSV reader", () => {
  it("handles quotes, commas, line breaks inside a field, and Windows files", () => {
    expect(readCsv('\uFEFFid,name\r\n1,"Shirt, ""linen"""\r\n2,"two\nlines"\r\n\r\n')).toEqual([["id", "name"], ["1", 'Shirt, "linen"'], ["2", "two\nlines"]]);
  });

  it("accepts the column names other shops export, and names any that are missing", () => {
    expect(checkCsv("SKU,Title,Product Type,Variant Price,Color,Size\nA1,Oxford shirt,Shirts,\"₹1,499\",Navy,S:2|M:0", first).products[0]).toMatchObject({ id: "A1", slot: "top", price: 1499, colour: "navy" });
    expect(checkCsv("sku,title\nA1,Shirt", first).missingColumns).toEqual(["price", "colour", "sizes"]);
    expect(checkCsv("", first).products).toEqual([]);
  });
});

describe("The experiment", () => {
  const arm = (visitors: number, orders: number, value: number): Arm => ({ visitors, orders, revenue: orders * value, revenueSq: orders * value * value, returns: 0 });
  const judge = (a: Arm, b: Arm, needed = 1000) => verdict(compare([a, b]), Math.min(a.visitors, b.visitors), needed);

  it("uses the right statistics", () => {
    expect(pValue(1.96)).toBeCloseTo(0.05, 3);
    expect(pValue(0)).toBeCloseTo(1, 6);
    expect(visitorsNeeded(0.1, 0.1)).toBeGreaterThan(14000); // the textbook answer is about 14,750
    expect(visitorsNeeded(0.1, 0.1)).toBeLessThan(15500);
  });

  it("only claims a win when there is one, and enough people to show it", () => {
    expect(judge(arm(50000, 1000, 2000), arm(50000, 1300, 2000))).toBe("better");
    expect(judge(arm(50000, 1300, 2000), arm(50000, 1000, 2000))).toBe("worse");
    expect(judge(arm(50000, 1000, 2000), arm(50000, 1010, 2000))).toBe("unclear");
    expect(judge(arm(50000, 1000, 2000), arm(50000, 1300, 2000), 60000)).toBe("early");
    expect(judge(arm(50000, 1000, 2000), arm(40000, 1300, 2000))).toBe("invalid");
  });

  it("does not call more orders a win if each visitor is worth less", () => {
    expect(judge(arm(50000, 1000, 3000), arm(50000, 1300, 1500))).toBe("worse");
  });

  it("gives the same simulated result every time", () => {
    expect(runTest(first, 14)).toEqual(runTest(first, 14));
  });
});

describe("Merchant settings", () => {
  const change = (x: object) => parseSettings({ ...DEFAULT_SETTINGS, ...x }, first);

  it("ignore anything out of bounds, whoever sends it", () => {
    expect(parseSettings("nonsense", first)).toEqual(DEFAULT_SETTINGS);
    expect(change({ discountCap: PLATFORM_DISCOUNT_MAX + 1 }).discountCap).toBeNull();
    expect(change({ discountCap: -5 }).discountCap).toBeNull();
    expect(change({ voice: "x".repeat(5000) }).voice).toHaveLength(200);
    expect(change({ accent: "red;}body{display:none" }).accent).toBeNull();
    expect(change({ excluded: ["NOT-A-PRODUCT", first.products[0].id] }).excluded).toEqual([first.products[0].id]);
  });

  it("refuse an accent shoppers couldn't read", () => {
    expect(change({ accent: "#ffe0b0" }).accent).toBeNull();
    expect(change({ accent: "#1f4d8f" }).accent).toBe("#1f4d8f");
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });

  it("keep left-out products off every look, unless the shopper starts from one", async () => {
    const ask = async (settings: object) => (await (await muse(post({ merchant: first.id, message: "office look under 6000", settings }))).json()) as { looks: { ids: string[] }[] };
    const [id] = (await ask({})).looks[0].ids;
    const after = await ask({ excluded: [id] });
    expect(after.looks.length).toBeGreaterThan(0);
    expect(after.looks.flatMap((l) => l.ids)).not.toContain(id);
    const m = withSettings(first, change({ excluded: [id] }));
    const lead = first.products.find((p) => p.id === id)!;
    expect(recommendable(m)).not.toContain(lead);
    expect(recommendableWith(m, lead)).toContain(lead);
    expect(recommendableWith(first, lead)).toHaveLength(first.products.length);
  });

  it("stop a set that breaks a rule made after it was approved", () => {
    const p = findOpportunities(replay(demoSessions(first), first), first).find((o) => o.proposal.kind === "edit")!;
    if (p.proposal.kind !== "edit") throw new Error("expected an edit");
    const edit = { id: "e", name: "Set", occasion: p.occasion, productIds: p.proposal.productIds, discountPct: p.proposal.discountPct, active: true };
    const running = (x: object) => runningEdits([edit], withSettings(first, change(x))).length;
    expect(running({})).toBe(1);
    expect(running({ discountCap: edit.discountPct - 1 })).toBe(0);
    expect(running({ excluded: [edit.productIds[0]] })).toBe(0);
  });

  it("change what Studio suggests", async () => {
    const ask = async (discountCap: number) => (await (await studio(post({ merchant: first.id, settings: { discountCap } }))).json()) as { opportunities: { proposal: { discountPct?: number } }[] };
    for (const o of (await ask(5)).opportunities) expect(o.proposal.discountPct ?? 0).toBeLessThanOrEqual(5);
  });
});

describe("The words on a suggestion", () => {
  it("give the real reason shoppers were lost: price, or nothing to sell them", () => {
    for (const m of merchants)
      for (const o of findOpportunities(replay(demoSessions(m), m), m, 10)) {
        const none = o.proposal.kind === "gap" && o.proposal.cheapest === null;
        expect(lostBecause(o)).toBe(none ? "nothing" : "price");
        expect(fallbackOpportunityWords(o).headline).toMatch(none ? /don't have one/ : /lower price/);
      }
  });
});

describe("Requests from this browser", () => {
  const e = (data: Record<string, unknown>) => ({ t: 0, type: "brief" as const, data });
  it("count a conversation once, with what the shopper settled on", () => {
    const out = liveRequests([
      e({ start: true, text: "office look", occasion: "office", budget: null }),
      e({ start: false, text: "under 5000", occasion: "office", budget: 5000 }),
      e({ start: false, text: "what fabric is it?", occasion: null, budget: null }),
      e({ start: true, text: "hello", occasion: null, budget: null }),
      e({ start: true, text: "date night", occasion: "date", budget: null }),
    ]);
    expect(out.map((r) => [r.text, r.occasion, r.budget])).toEqual([["office look", "office", 5000], ["date night", "date", null]]);
  });
});
