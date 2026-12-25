// Muse is a platform: any merchant, no merchant hardcoded, and nothing shared between them.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as muse } from "@/app/api/muse/route";
import { POST as studio } from "@/app/api/studio/route";
import { keysFor } from "@/components/shop/store-context";
import { getProduct, sells, totalFor } from "@/lib/catalogue";
import { COLOURS } from "@/lib/colours";
import { editProblems } from "@/lib/edits";
import { garmentFor } from "@/lib/figure";
import { merchants, onShelf } from "@/lib/merchants";
import { tansenRow } from "@/lib/merchants/tansen-row";
import { urbanTheory } from "@/lib/merchants/urban-theory";
import { BLANK_PROFILE, recommendSizes, sizeGaps } from "@/lib/profile";
import type { AiMeta, StyleReply } from "@/lib/types";

const profile = { ...BLANK_PROFILE, name: "Sam", topSize: "M", trouserSize: 34, shoeUk: 9, fit: "regular" };
const ask = async (body: object) => {
  const res = await muse(new Request("http://t", { method: "POST", body: JSON.stringify(body) }));
  return { status: res.status, reply: (await res.json()) as StyleReply & { ai: AiMeta } };
};
const looks = (r: StyleReply) => (r.kind === "looks" ? r.looks.map((l) => l.ids) : []);

beforeEach(() => vi.stubEnv("GEMINI_API_KEY", ""));

describe("Muse names no merchant", () => {
  it("has no store name or product ID anywhere outside lib/merchants", () => {
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.(tsx?|css)$/.test(f) ? [p] : []; });
    const names = new RegExp([...merchants.flatMap((m) => [m.name, m.id]), "\\b(?:UT|TN)-[A-Z]{2}-\\d"].join("|"), "i");
    const found = ["lib", "components", "app"].flatMap(files).filter((f) => !f.startsWith("lib/merchants")).filter((f) => names.test(readFileSync(f, "utf8")));
    expect(found).toEqual([]);
  });
});

describe.each(merchants)("$name is set up completely", (m) => {
  it("only refers to its own products, all with photos and avatar garments", () => {
    const { muse: s, store } = m;
    const used = [...s.occasions.map((o) => o.pic), ...Object.values(s.stylePics).flat(), ...s.starter, ...store.hero.look, ...store.tiles.map((t) => t.pic), ...store.feature.look];
    for (const id of used) expect(sells(m, id), id).toBe(true);
    for (const p of m.products) {
      expect(existsSync(`public${p.image}`), p.id).toBe(true);
      expect(garmentFor(p.id), p.id).toBeTruthy();
      expect(COLOURS, p.id).toContain(p.colour);
    }
  });

  it("has a size chart that matches what it stocks, for every build", () => {
    for (let chest = 28; chest <= 60; chest++)
      for (const fit of ["slim", "relaxed"] as const) {
        const person = { ...BLANK_PROFILE, fit, shoeUk: 9, body: { chest, waist: chest - 6 } };
        const s = recommendSizes(person, m.sizing);
        // Every build gets a size the store carries, or is told plainly that it doesn't cut one.
        for (const slot of ["top", "bottom", "layer", "footwear"] as const) {
          const stocked = m.products.filter((p) => p.slot === slot).flatMap((p) => p.variants.map((v) => v.size));
          if (s[slot]) expect(stocked, `${slot} chest ${chest}`).toContain(s[slot]);
          else expect(sizeGaps(person, m.sizing)).toContain(slot);
        }
      }
  });

  it("has shelves that exist and aren't empty", () => {
    const labels = m.store.shelves.map((s) => s.label);
    for (const l of [...m.store.nav, ...m.store.tiles.map((t) => t.shelf), m.store.feature.shelf]) expect(labels).toContain(l);
    for (const s of m.store.shelves) expect(m.products.some((p) => onShelf(p, s)), s.label).toBe(true);
  });

  it("can serve every occasion and style it offers", async () => {
    for (const o of m.muse.occasions)
      for (const w of m.muse.wear) {
        const { reply } = await ask({ merchant: m.id, message: `${o.phrase}. ${w.phrase}. No fixed budget.`, complete: true });
        // Some pairings honestly don't exist (a polo for a wedding), but every occasion must work with the open choice.
        if (w === m.muse.wear[0]) expect(looks(reply).length, `${o.label} / ${w.label}`).toBeGreaterThan(0);
        for (const ids of looks(reply)) for (const id of ids) expect(sells(m, id)).toBe(true);
      }
  });

  it("keeps text readable in its own colours", () => {
    const css = readFileSync("app/globals.css", "utf8");
    const token = (n: string) => m.theme[`--color-${n}`] ?? css.match(new RegExp(`--color-${n}: (#[0-9a-f]{6})`))![1];
    const lum = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a: string, b: string) => { const [x, y] = [lum(token(a)), lum(token(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    for (const text of ["ink", "graphite", "stone", "clay"]) for (const on of ["paper", "linen"]) expect(ratio(text, on), `${text} on ${on}`).toBeGreaterThanOrEqual(4.5);
    expect(ratio("gilt", "night")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("edge", "paper")).toBeGreaterThanOrEqual(3);
  });
});

describe("the same request, two merchants", () => {
  const message = "traditional look for my cousin's engagement";
  it("is answered from each one's own catalogue, in its own sizes", async () => {
    const a = await ask({ merchant: urbanTheory.id, message, profile });
    const b = await ask({ merchant: tansenRow.id, message, profile });
    expect(looks(a.reply)).toHaveLength(3);
    expect(looks(b.reply)).toHaveLength(3);
    expect(a.reply.reply).toContain("size M, waist 34");
    expect(b.reply.reply).toContain("chest 40, trousers L");
  });

  it("honours a named jacket and its cloth, even over a traditional look", async () => {
    const first = await ask({ merchant: tansenRow.id, message: "traditional look for a wedding" });
    if (first.reply.kind !== "looks") throw new Error("expected looks");
    const { reply } = await ask({ merchant: tansenRow.id, message: "add a velvet jacket", previous: first.reply.brief, shown: looks(first.reply) });
    expect(looks(reply)[0]).toEqual([...looks(first.reply)[0], "TN-JK-01"]);
  });

  it("says plainly when a store doesn't sell something", async () => {
    const { reply } = await ask({ merchant: tansenRow.id, message: "a shirt look for the office", complete: true });
    expect(looks(reply)).toHaveLength(0);
    expect(reply.reply).toContain("Tansen Row doesn't have pieces for the office");
  });
});

describe("merchants stay apart", () => {
  it("refuses a turn without a known merchant", async () => {
    expect((await ask({ message: "hello" })).status).toBe(400);
    expect((await ask({ merchant: "someone-else", message: "hello" })).status).toBe(400);
    expect((await studio(new Request("http://t", { method: "POST", body: "{}" }))).status).toBe(400);
  });

  it("ignores another store's products, however they arrive", async () => {
    const theirs = ["TN-KU-10", "TN-PY-01", "TN-FW-02"];
    const previous = { occasion: "engagement", budget: null, styles: [], avoidColours: [], formality: 4, pinned: ["TN-KU-10"] };
    const edit = { id: "e", name: "Theirs", occasion: "engagement", productIds: theirs, discountPct: 5, active: true };
    for (const extra of [{ shown: [theirs], previous }, { anchor: "TN-KU-10" }, { viewing: "TN-KU-10" }, { rebuild: true, brief: previous }, { edits: [edit] }]) {
      const { reply } = await ask({ merchant: urbanTheory.id, message: "I like this kurta, a traditional look for an engagement", ...extra });
      expect(looks(reply).length).toBeGreaterThan(0);
      for (const ids of looks(reply)) for (const id of ids) expect(sells(urbanTheory, id)).toBe(true);
    }
  });

  it("won't sell a set that mixes stores, or beat a merchant's own discount cap", () => {
    const base = { id: "e", name: "Set", occasion: "engagement" as const, active: true };
    expect(editProblems({ ...base, productIds: ["UT-SH-01", "TN-PY-01"], discountPct: 5 })).toContain("pieces from different merchants");
    expect(editProblems({ ...base, productIds: ["TN-KU-05", "TN-PY-01"], discountPct: 12 }).join()).toContain("0 to 10%");
    expect(editProblems({ ...base, productIds: ["UT-SH-01", "UT-TR-01"], discountPct: 12 })).toEqual([]);
  });

  it("gives every store its own bag, profile and history in the browser", () => {
    const [a, b] = [keysFor(urbanTheory.id), keysFor(tansenRow.id)];
    for (const k of Object.keys(a) as (keyof typeof a)[]) expect(a[k]).not.toBe(b[k]);
  });

  it("gives every store its own Studio insights", async () => {
    const run = async (merchant: string) => (await (await studio(new Request("http://t", { method: "POST", body: JSON.stringify({ merchant }) }))).json()) as { now: { aov: number }; opportunities: { proposal: { kind: string; productIds?: string[] } }[] };
    const [a, b] = [await run(urbanTheory.id), await run(tansenRow.id)];
    expect(b.now.aov).toBeGreaterThan(a.now.aov * 2);
    for (const [r, m] of [[a, urbanTheory], [b, tansenRow]] as const) for (const o of r.opportunities) for (const id of o.proposal.productIds ?? []) expect(sells(m, id)).toBe(true);
  });

  it("never gives two products the same ID", () => {
    expect(totalFor(["UT-SH-01", "TN-KU-01"])).toBe(getProduct("UT-SH-01")!.price + getProduct("TN-KU-01")!.price);
  });
});
