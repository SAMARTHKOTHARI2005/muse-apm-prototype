import { describe, expect, it } from "vitest";
import { merchants } from "@/lib/merchants";
import { urbanTheory } from "@/lib/merchants/urban-theory";
import { buildOutfits, validateOutfit } from "@/lib/outfits";
import { parseBudget, ruleBasedStylist } from "@/lib/stylist";

const DEMO = "I have a friend's engagement next week. I want something classy, but not too formal. My budget is ₹5,000.";
const read = (m: string) => ruleBasedStylist.readBrief(m);

const products = merchants.flatMap((m) => m.products);

describe("catalogue integrity", () => {
  it("has unique product IDs and SKUs, and whole-rupee prices", () => {
    const skus = products.flatMap((p) => p.variants.map((v) => v.sku));
    expect(new Set(products.map((p) => p.id)).size).toBe(products.length);
    expect(new Set(skus).size).toBe(skus.length);
    for (const p of products) expect(Number.isInteger(p.price) && p.price > 0).toBe(true);
  });
});

describe("reading the brief", () => {
  it("understands the demo sentence", async () => {
    expect(await read(DEMO)).toEqual({ occasion: "engagement", budget: 5000, styles: ["classic"], avoidColours: [], formality: 3 });
  });
  it.each([
    ["under 5k", 5000], ["budget is around rs. 4,500", 4500], ["₹3000 max", 3000],
    ["5000 rupees", 5000], ["office look, 6k", 6000],
    ["in 2 weeks", null], ["i wear size 42", null],
  ])("budget in %j is %j", (text, want) => expect(parseBudget(text)).toBe(want));
});

describe("building outfits", () => {
  it("gives three valid, distinct looks for the demo brief", async () => {
    const brief = await read(DEMO);
    const result = buildOutfits(brief, urbanTheory.products);
    expect(result.status).toBe("ok");
    expect(result.outfits).toHaveLength(3);
    for (const o of result.outfits) expect(validateOutfit(o, brief)).toEqual([]);
    for (const slot of [0, 1]) expect(new Set(result.outfits.map((o) => o.items[slot].id)).size).toBe(3);
    expect(new Set(result.outfits.map((o) => o.items[2].id)).size).toBeGreaterThan(1); // not the same shoes three times
  });

  it("holds up across every occasion and many budgets", async () => {
    for (const occasion of ["engagement", "festive", "office", "date", "casual"] as const)
      for (let budget = 1000; budget <= 9000; budget += 250) {
        const brief = { occasion, budget, styles: [], avoidColours: ["black"], formality: 3 };
        for (const o of buildOutfits(brief, urbanTheory.products).outfits) {
          expect(validateOutfit(o, brief)).toEqual([]);
          expect(o.items.some((i) => i.colour === "black")).toBe(false);
        }
      }
  });

  it("admits it when the budget is impossible, and never goes over", async () => {
    const result = buildOutfits(await read("engagement outfit under ₹2,000"), urbanTheory.products);
    expect(result.status).toBe("limited");
    expect(result.outfits).toHaveLength(0);
    if (result.status === "limited") expect(result.cheapestTotal).toBeGreaterThan(2000);
  });

  it("never recommends the sold-out kurta", async () => {
    const result = buildOutfits(await read("traditional kurta for an engagement, budget 9000"), urbanTheory.products);
    expect(result.outfits.flatMap((o) => o.items.map((i) => i.id))).not.toContain("UT-KU-02");
  });
});

describe("the validator catches bad AI output", () => {
  it("rejects invented products, wrong prices and wrong totals", async () => {
    const brief = await read(DEMO);
    const good = buildOutfits(brief, urbanTheory.products).outfits[0];
    const [first, ...rest] = good.items;
    expect(validateOutfit({ ...good, items: [{ ...first, id: "UT-FAKE-99" }, ...rest] }, brief)[0]).toContain("not in the catalogue");
    expect(validateOutfit({ ...good, items: [{ ...first, price: 1 }, ...rest] }, brief)[0]).toContain("price");
    expect(validateOutfit({ ...good, total: 1 }, brief)[0]).toContain("total");
  });
});
