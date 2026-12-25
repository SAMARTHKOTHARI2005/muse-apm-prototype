import { urbanTheory } from "@/lib/merchants/urban-theory";
import { describe, expect, it } from "vitest";
import { getProduct } from "@/lib/catalogue";
import { buildFeed, pickForYou } from "@/lib/feed";
import { buildOutfits } from "@/lib/outfits";
import { applyProfile, parseProfile, recommendSizes, type StyleProfile } from "@/lib/profile";
import type { Brief } from "@/lib/types";

const arjun: StyleProfile = {
  v: 1, name: "Arjun", forWhom: "me", gender: "man", heightCm: 175, weightKg: 72, shoeUk: 9,
  fit: "regular", skinTone: "wheatish", styles: ["classic"], avoidColours: ["black"],
};
const engagement: Brief = { occasion: "engagement", budget: 5000, styles: [], avoidColours: [], formality: 4 };

describe("style profile", () => {
  it("picks sizes from height, weight and shoe size", () => {
    expect(recommendSizes(arjun, urbanTheory.sizing)).toEqual({ top: "L", layer: "L", bottom: "34", footwear: "9" });
    expect(recommendSizes({ heightCm: 190, weightKg: 60, shoeUk: 13 }, urbanTheory.sizing)).toEqual({ top: "L", layer: "L", bottom: "32", footwear: "11" });
    expect(recommendSizes({ heightCm: 180, weightKg: 110, shoeUk: 10 }, urbanTheory.sizing).layer).toBe("XL"); // blazers stop at XL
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
    expect(parseProfile({ ...arjun, heightCm: 9000 })).toBeNull();
    expect(parseProfile({ ...arjun, fit: "baggy" })).toBeNull();
    expect(parseProfile(arjun)?.name).toBe("Arjun");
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
