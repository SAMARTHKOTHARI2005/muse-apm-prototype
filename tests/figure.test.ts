import { existsSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import garments from "@/data/avatar-garments.json";
import { getProduct } from "@/lib/catalogue";
import { merchants } from "@/lib/merchants";
import { wornFrom } from "@/lib/worn";
import { DEFAULT_AVATAR, garmentFor, parseAvatar, shapeFrom, type Garment, type Step } from "@/lib/figure";
import { buildBody, PART, readRaw, type Body } from "@/lib/figure-body";
import { dressLower, dressUpper, K, readCut, slicer, tape, type Dressed } from "@/lib/figure-cloth";

const products = merchants.flatMap((m) => m.products);
const file = (n: string) => { const b = readFileSync(`public/figure/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
const raw = { man: readRaw(file("man"), file("mesh")), woman: readRaw(file("woman"), file("mesh")) };
const person = { heightCm: 174, weightKg: 70, fit: "regular" as const, skinTone: null };
const bodyOf = (p: Partial<typeof person> = {}, look = DEFAULT_AVATAR) => { const s = shapeFrom({ ...person, ...p }, look); return { shape: s, b: buildBody(raw[s.sex], s) }; };
const around = (b: Body, y: number) => tape(slicer(b, (p) => p === PART.torso)(y), 0, 0)!;
const girth = (b: Body, y: number) => around(b, y).reduce((a, r) => a + r, 0) / K;

describe("the figure's body", () => {
  it("is as tall as the shopper and grows with weight", () => {
    const top = (b: Body) => b.position.reduce((m, v, i) => (i % 3 === 1 ? Math.max(m, v) : m), 0);
    for (const heightCm of [150, 174, 200]) expect(top(bodyOf({ heightCm }).b)).toBeCloseTo(heightCm, 0);
    const waist = [50, 70, 90, 110].map((weightKg) => girth(bodyOf({ weightKg }).b, 105));
    expect(waist).toEqual([...waist].sort((a, b) => a - b));
    expect(waist[3]).toBeGreaterThan(waist[0] * 1.25);
  });

  it("follows the optional shape choices", () => {
    const base = bodyOf().b, y = 104;
    expect(bodyOf({}, { ...DEFAULT_AVATAR, shoulders: 1 }).b.joint.shoulder[0]).toBeGreaterThan(base.joint.shoulder[0] + 1);
    expect(girth(bodyOf({}, { ...DEFAULT_AVATAR, middle: 1 }).b, y)).toBeGreaterThan(girth(base, y));
    expect(bodyOf({}, { ...DEFAULT_AVATAR, legs: 1 }).b.joint.knee[1]).toBeGreaterThan(base.joint.knee[1]);
  });

  it("stands with its feet pointing ahead", () => {
    for (const sex of ["masculine", "feminine"] as const) {
      const { b } = bodyOf({}, { ...DEFAULT_AVATAR, presentation: sex });
      const foot = [...b.part.keys()].filter((i) => b.part[i] === PART.foot && b.position[i * 3] > 0).map((i) => [b.position[i * 3], b.position[i * 3 + 2]]);
      const z = foot.map((p) => p[1]), lo = Math.min(...z), hi = Math.max(...z);
      const mid = (from: number, to: number) => { const x = foot.filter((p) => p[1] >= from && p[1] <= to).map((p) => p[0]); return (Math.min(...x) + Math.max(...x)) / 2; };
      const out = (Math.atan2(mid(hi - 7, hi - 4) - mid(lo, lo + 4), hi - lo - 7) * 180) / Math.PI;
      expect(Math.abs(out)).toBeLessThan(9);
    }
  });
});

describe("clothes on the figure", () => {
  const one: Record<string, string> = { shirt: "UT-SH-01", polo: "UT-PO-01", kurta: "UT-KU-01", blazer: "UT-BZ-01", trousers: "UT-TR-01" };
  const cutOf = async (g: Garment) => {
    const { data, info } = await sharp(`public${g.src}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return readCut(g, info.width, info.height, (x, y) => data[(y * info.width + x) * 4 + 3]);
  };
  /** Smallest gap between the cloth and what is under it, in centimetres. Below zero means it pokes through. */
  const gap = (outer: Dressed, inner: (y: number) => number[][], from: number, to: number) => {
    let least = Infinity;
    for (let y = from; y < to; y += 2) {
      const a = tape(outer.outline(y), 0, 0), b = tape(inner(y), 0, 0);
      if (a && b) for (let i = 0; i < K; i++) least = Math.min(least, a[i] - b[i]);
    }
    return least;
  };

  it.each(["masculine", "feminine"] as const)("cover every %s build without the body or the layer below showing through", async (presentation) => {
    const cloth = Object.fromEntries(await Promise.all(Object.entries(one).map(async ([k, id]) => { const g = garmentFor(id)!; return [k, { g, cut: await cutOf(g) }] as const; })));
      for (const [heightCm, weightKg] of [[150, 42], [150, 85], [174, 70], [168, 105], [195, 70], [195, 130]])
        for (const fit of ["slim", "regular", "relaxed"] as const) for (const step of [-1, 1] as Step[]) {
          const { b, shape } = bodyOf({ heightCm, weightKg, fit: fit as "regular" }, { ...DEFAULT_AVATAR, presentation, shoulders: step, middle: step, legs: step });
          const at = `${presentation} ${heightCm} cm ${weightKg} kg ${fit} ${step}`;
          const trunk = slicer(b, (p) => p === PART.torso || p === PART.legL || p === PART.legR);
          const legs = dressLower(cloth.trousers.g, cloth.trousers.cut, b, { ease: shape.ease });
          expect(gap(legs, trunk, b.joint.hip[1], legs.top - 2), `trousers, ${at}`).toBeGreaterThan(0);
          for (const k of ["shirt", "polo", "kurta"]) {
            const top = dressUpper(cloth[k].g, cloth[k].cut, b, { ease: shape.ease, over: [legs] });
            const chest = b.joint.shoulder[1] - heightCm * 0.08;
            expect(gap(top, trunk, top.hem + 2, chest), `${k}, ${at}`).toBeGreaterThan(0);
            expect(gap(top, legs.outline, Math.max(top.hem + 2, b.joint.hip[1]), legs.top - 2), `${k} over trousers, ${at}`).toBeGreaterThan(-0.05);
            if (k === "polo") continue;
            const jacket = dressUpper(cloth.blazer.g, cloth.blazer.cut, b, { ease: shape.ease, over: [legs, top] });
            expect(gap(jacket, top.outline, jacket.hem + 2, chest), `blazer over ${k}, ${at}`).toBeGreaterThan(-0.05);
          }
        }
  }, 60_000);

  it("have no pinholes in the middle of the cloth", async () => {
    const torn = await Promise.all(products.map((p) => ({ id: p.id, g: garmentFor(p.id)! })).filter(({ g }) => g.opening && g.kind !== "shoe").map(async ({ id, g }) => {
      const { data, info: { width: w, height: h } } = await sharp(`public${g.src}`).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
      // Below the collar, and above where a jacket's front opens, the middle of a top is all cloth.
      for (let y = Math.round(h * 0.25); y < h * 0.75; y++) for (let x = Math.round(w * 0.32); x < w * 0.68; x++) if (data[y * w + x] < 128) return id;
    }));
    expect(torn.filter(Boolean)).toEqual([]);
  });

  it("exist for every product, and are used by no one else", () => {
    for (const p of products) expect(existsSync(`public${garmentFor(p.id)?.src}`), p.id).toBe(true);
    for (const id of Object.keys(garments)) expect(products.some((p) => p.id === id), id).toBe(true);
  });
});

describe("saved looks", () => {
  it("read safely from the browser", () => {
    expect(parseAvatar(null)).toEqual(DEFAULT_AVATAR);
    expect(parseAvatar(null, "woman")).toMatchObject({ hair: "long", presentation: "feminine" });
    expect(parseAvatar({ shoulders: 9, hair: "<b>", beard: "full" })).toEqual({ ...DEFAULT_AVATAR, beard: "full" });
  });
});

describe("the bag on the figure", () => {
  const store = merchants[0];
  const of = (slot: string) => store.products.filter((p) => p.slot === slot).map((p) => p.id);
  const [topA, topB] = of("top"), [bottom] = of("bottom");

  it("wears the newest piece in each slot, until another is picked", () => {
    expect(wornFrom(store, [topA, topB]).ids).toContain(topB);
    const picked = wornFrom(store, [topA, topB], [topA]);
    expect(picked.ids).toContain(topA);
    expect(picked.ids).not.toContain(topB);
    expect(picked.choices).toEqual([{ slot: "top", ids: [topA, topB] }]);
  });

  it("names what it borrowed to finish the look, and never borrows for an empty bag", () => {
    const worn = wornFrom(store, [topA, bottom]);
    expect(worn.borrowed).toHaveLength(1);
    expect(getProduct(worn.borrowed[0])!.slot).toBe("footwear");
    expect(wornFrom(store, [])).toEqual({ ids: [], borrowed: [], choices: [] });
  });

  it("ignores another store's pieces", () => {
    expect(wornFrom(store, [merchants[1].products[0].id]).ids).toEqual([]);
  });
});
