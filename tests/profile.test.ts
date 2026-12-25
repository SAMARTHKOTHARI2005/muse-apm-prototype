import { urbanTheory } from "@/lib/merchants/urban-theory";
import { describe, expect, it } from "vitest";
import { getProduct } from "@/lib/catalogue";
import { buildFeed, pickForYou } from "@/lib/feed";
import { buildOutfits } from "@/lib/outfits";
import { applyProfile, BLANK_PROFILE, parseProfile, sizeGaps, recommendSizes, type StyleProfile } from "@/lib/profile";
import type { Brief } from "@/lib/types";

const arjun: StyleProfile = {
  ...BLANK_PROFILE, name: "Arjun", topSize: "L", trouserSize: 33, shoeUk: 9,
  fit: "regular", skinTone: "light-medium", styles: ["classic"], avoidColours: ["black"],
};
const engagement: Brief = { occasion: "engagement", budget: 5000, styles: [], avoidColours: [], formality: 4 };

describe("style profile", () => {
  it("picks sizes from usual sizes, or from measurements when they are given", () => {
    const chart = urbanTheory.sizing;
    expect(recommendSizes(arjun, chart)).toEqual({ top: "L", layer: "L", bottom: "34", footwear: "9" });
    expect(recommendSizes({ ...arjun, body: { chest: 37 } }, chart).top).not.toBe("L"); // the tape measure wins
    expect(recommendSizes({ ...BLANK_PROFILE, trouserSize: 32 }, chart)).toEqual({ bottom: "32" }); // nothing is guessed
    expect(recommendSizes(BLANK_PROFILE, chart)).toEqual({});
    expect(sizeGaps({ ...BLANK_PROFILE, topSize: "3XL" }, chart)).toContain("layer"); // blazers stop at XL, and Muse says so
  });

  it("never turns weight into a size", () => {
    for (const weightKg of [45, 70, 120]) expect(applyProfile(engagement, { ...BLANK_PROFILE, weightKg }, urbanTheory.sizing).sizes).toBeUndefined();
  });

  it("every look Muse builds with a profile is in stock in their sizes and avoids their colours", () => {
    const brief = applyProfile(engagement, arjun, urbanTheory.sizing);
    const { outfits } = buildOutfits(brief, urbanTheory.products);
    expect(outfits.length).toBeGreaterThan(0);
    for (const o of outfits)
      for (const p of o.items) {
        expect(p.variants.some((v) => v.size === brief.sizes![p.slot] && v.stock > 0)).toBe(true);
        expect(p.colour).not.toBe("black");
      }
  });

  it("rejects a profile the browser sends in the wrong shape", () => {
    expect(parseProfile("hello")).toBeNull();
    expect(parseProfile({ name: "x" })).toBeNull();
    expect(parseProfile({ ...arjun, heightCm: 9000, fit: "baggy" })).toMatchObject({ heightCm: null, fit: null, name: "Arjun" });
    expect(parseProfile(arjun)?.name).toBe("Arjun");
  });

  it("brings a first-version profile along without asking again", () => {
    const old = { v: 1, name: "Sam", forWhom: "me", gender: "woman", heightCm: 170, weightKg: 64, shoeUk: 6, fit: "slim", skinTone: "dusky", styles: ["minimal"], avoidColours: ["black"] };
    expect(parseProfile(old)).toMatchObject({ v: 2, topSize: "M", trouserSize: 32, skinTone: "medium", styles: ["minimal"], avoidColours: ["black"], avatar: { presentation: "feminine" } });
  });

  it("builds a feed across occasions without repeating a look, and respects skips", () => {
    const feed = buildFeed(urbanTheory, arjun, 6000, []);
    expect(new Set(feed.map((f) => f.occasion)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(feed.map((f) => f.key)).size).toBe(feed.length);
    for (const f of feed) expect(f.look.ids.reduce((n, id) => n + getProduct(id)!.price, 0)).toBeLessThanOrEqual(6000);
    const skipped = feed[0].look.ids[0];
    expect(buildFeed(urbanTheory, arjun, 6000, [skipped]).some((f) => f.look.ids.includes(skipped))).toBe(false);
  });

  it("home picks come from different categories, in their size", () => {
    const picks = pickForYou(urbanTheory, arjun, 4);
    expect(picks).toHaveLength(4);
    expect(new Set(picks.map((p) => p.category)).size).toBe(4);
  });
});
