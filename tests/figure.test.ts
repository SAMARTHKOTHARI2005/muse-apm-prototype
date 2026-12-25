import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { merchants } from "@/lib/merchants";
import { bodyFrom, DEFAULT_AVATAR, fitTrousers, fitUpper, garmentFor, parseAvatar } from "@/lib/figure";

const products = merchants.flatMap((m) => m.products);
const person = { heightCm: 175, weightKg: 68, fit: "regular", skinTone: null } as const;

describe("the avatar's body", () => {
  it("follows height and weight", () => {
    const base = bodyFrom(person);
    expect(bodyFrom({ ...person, heightCm: 190, weightKg: 80 }).waistY).toBeGreaterThan(base.waistY);
    expect(bodyFrom({ ...person, weightKg: 100 }).waist).toBeGreaterThan(base.waist);
    expect(bodyFrom({ ...person, weightKg: 52 }).atMiddle).toBeLessThan(base.atMiddle);
  });

  it("follows the shape choices without changing height", () => {
    const base = bodyFrom(person);
    expect(bodyFrom(person, { ...DEFAULT_AVATAR, shoulders: 1 }).shoulder).toBeGreaterThan(base.shoulder);
    expect(bodyFrom(person, { ...DEFAULT_AVATAR, middle: 1 }).atMiddle).toBeGreaterThan(base.atMiddle);
    const legs = bodyFrom(person, { ...DEFAULT_AVATAR, legs: 1 });
    expect(legs.crotchY).toBeGreaterThan(base.crotchY);
    expect(legs.height).toBe(base.height);
  });

  it("stays drawable at the extremes", () => {
    for (const [heightCm, weightKg] of [[120, 250], [230, 30], [150, 120], [200, 45]])
      for (const step of [-1, 1] as const) {
        const b = bodyFrom({ ...person, heightCm, weightKg }, { ...DEFAULT_AVATAR, shoulders: step, middle: step, legs: step });
        expect(b.collarY).toBeGreaterThan(b.waistY);
        expect(b.waistY).toBeGreaterThan(b.crotchY);
        expect(b.crotchY).toBeGreaterThan(b.hemY);
        expect(b.waist).toBeLessThan(b.shoulder * 1.2);
      }
  });

  it("ignores broken saved settings", () => {
    expect(parseAvatar({ hair: "<script>", shoulders: 99, beard: 4 })).toEqual(DEFAULT_AVATAR);
    expect(parseAvatar(null, "woman").presentation).toBe("feminine");
  });
});

describe("garments on the body", () => {
  it("every product has a cut-out that exists", () => {
    for (const p of products) {
      const g = garmentFor(p.id);
      expect(g, p.id).toBeTruthy();
      expect(existsSync(`public${g!.src}`), p.id).toBe(true);
      if (p.slot === "top" || p.slot === "layer") expect(g!.opening && g!.cuff && g!.shoulder, p.id).toBeTruthy();
      if (p.slot === "bottom") expect(g!.waist && g!.leg && g!.fork, p.id).toBeTruthy();
    }
  });

  it("lines up with the body: collars at the neck, hems at the ankle, legs under the hips", () => {
    const b = bodyFrom(person);
    for (const p of products) {
      const g = garmentFor(p.id)!;
      if (p.slot === "top" || p.slot === "layer") {
        const f = fitUpper(g, b);
        expect(f.y(0)).toBeCloseTo(b.collarY);
        expect(f.y(g.cuff!.y)).toBeGreaterThan(b.wristY - 14);
        // photo to body never folds back on itself
        for (let u = 0.02; u < g.aspect / 2; u += 0.02) expect(f.x(u, 0.5)).toBeGreaterThan(f.x(u - 0.02, 0.5));
      } else if (p.slot === "bottom") {
        const f = fitTrousers(g, b);
        expect(f.y(1)).toBeCloseTo(b.hemY);
        expect(f.y(g.fork!)).toBeCloseTo(b.crotchY);
      }
    }
  });
});
