// The smarter conversation: plans that need one question, budgets that can't be met, comparing, pictures and noticed tastes.
// Runs on the keyword reader and plain code, so it holds with or without Gemini.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/muse/route";
import { POST as picture } from "@/app/api/picture/route";
import { getProduct, totalFor } from "@/lib/catalogue";
import type { MuseEvent } from "@/lib/client/local-store";
import { compareLooks } from "@/lib/compare";
import { readEvent } from "@/lib/events";
import { merchants } from "@/lib/merchants";
import { parsePictureRead } from "@/lib/picture";
import { BLANK_PROFILE } from "@/lib/profile";
import { alternatives, cheaperSwap } from "@/lib/swaps";
import { noticed } from "@/lib/taste";
import type { AiMeta, Brief, StyleReply } from "@/lib/types";

const store = merchants[0];
type Reply = StyleReply & { ai: AiMeta };
beforeEach(() => vi.stubEnv("GEMINI_API_KEY", ""));

function chat(base: object = {}) {
  let brief: Brief | null = null;
  let shown: string[][] = [];
  return async (message: string, extra: object = {}) => {
    const res = await POST(new Request("http://t", { method: "POST", body: JSON.stringify({ merchant: store.id, message, previous: brief, shown, ...base, ...extra }) }));
    const r = (await res.json()) as Reply;
    if ("brief" in r) brief = r.brief;
    if (r.kind === "looks" && r.looks.length) shown = r.looks.map((l) => l.ids);
    return r;
  };
}
const looks = (r: Reply) => { if (r.kind !== "looks") throw new Error(`expected looks, got ${r.kind}: ${r.reply}`); return r.looks.map((l) => l.ids); };
const slot = (ids: string[], s: string) => ids.find((id) => getProduct(id)!.slot === s);

describe("an office offsite", () => {
  const first = "I'm going for an office offsite with my colleagues. Suggest something.";
  it("asks the one thing that changes the outfit", async () => {
    const r = await chat()(first);
    expect(r.kind).toBe("ask");
    expect(r.reply).toMatch(/casual activities.*client dinner/i);
    expect(r.kind === "ask" && r.options).toContain("Mostly casual activities");
  });
  it.each([["Mostly casual activities", 2], ["There's a client dinner too", 4], ["A bit of both", 3]])("dresses for “%s”", async (answer, formality) => {
    const say = chat();
    await say(first);
    const r = await say(answer);
    expect(looks(r)).toHaveLength(3);
    expect("brief" in r && r.brief).toMatchObject({ event: "offsite", formality });
    expect(r.reply).toContain("your office offsite");
  });
  it("doesn't ask when they already said", async () => {
    expect(looks(await chat()("Office offsite, mostly games and a trek, under 6000")).every((l) => totalFor(l) <= 6000)).toBe(true);
    expect(readEvent("office offsite with a client dinner", null)?.dress?.occasion).toBe("office");
  });
  it("leaves weddings and festivals alone", async () => {
    const r = await chat()("a party after my friend's wedding, something traditional");
    expect("brief" in r && r.brief.occasion).toBe("engagement");
  });
});

describe("changing part of a look", () => {
  it("replaces only the footwear when told to keep everything else", async () => {
    const say = chat();
    const before = looks(await say("dinner date under 9000"))[0];
    const after = looks(await say("Keep everything else, but replace the footwear"));
    for (const l of after) {
      expect(slot(l, "top")).toBe(slot(before, "top"));
      expect(slot(l, "bottom")).toBe(slot(before, "bottom"));
      expect(slot(l, "footwear")).not.toBe(slot(before, "footwear"));
    }
  });
  it("offers the kind of swap they asked for", () => {
    const ids = store.muse.starter;
    const brief: Brief = { occasion: null, budget: null, styles: [], avoidColours: [], formality: 3 };
    const now = getProduct(ids[0])!;
    const cheaper = alternatives(ids, 0, brief, 6, "cheaper").options;
    expect(cheaper.length).toBeGreaterThan(0);
    expect(cheaper.every((p) => p.price < now.price)).toBe(true);
    expect(alternatives(ids, 0, brief, 6, "colour").options.every((p) => p.colour !== now.colour)).toBe(true);
  });
});

describe("a budget that can't be met", () => {
  it("says so, shows the closest looks, and offers a way down", async () => {
    const r = await chat()("office look under 1500");
    const found = looks(r);
    expect(found.length).toBeGreaterThan(0);
    expect(r.reply).toMatch(/Nothing for the office fits ₹1,500.*closest.*over/);
    for (const l of found) expect(totalFor(l)).toBeGreaterThan(1500);
    // "The closest I can do" has to be true: no swap may make the first one cheaper.
    expect(r.kind === "looks" && cheaperSwap(found[0], { ...r.brief, budget: null })).toBeNull();
    expect(r.kind === "looks" && r.options[0]).toMatch(/^Stretch to/);
  });
  it("finds a substitution that really saves money", () => {
    const dear = [...store.products].filter((p) => p.occasions.includes("office")).sort((a, b) => b.price - a.price);
    const ids = ["top", "bottom", "footwear"].map((s) => dear.find((p) => p.slot === s)!.id);
    const s = cheaperSwap(ids, { occasion: "office", budget: 1000, styles: [], avoidColours: [], formality: 4 })!;
    expect(getProduct(ids[s.index])!.price - s.to.price).toBe(s.saving);
  });
});

describe("comparing looks", () => {
  it("picks one with a reason, and never one that is over budget", async () => {
    const r = await chat()("office look under 8000");
    if (r.kind !== "looks") throw new Error(r.reply);
    const c = compareLooks(r.looks, r.brief)!;
    expect(c.looks).toHaveLength(3);
    expect(c.why).toMatch(/look [123]/);
    const dearest = Math.max(...c.looks.map((l) => l.total));
    const tight = compareLooks(r.looks, { ...r.brief, budget: dearest - 1 })!;
    expect(tight.looks.find((l) => l.index === tight.best)!.total).toBeLessThan(dearest);
  });
  it("answers “which one is best?” in the chat", async () => {
    const say = chat();
    await say("office look under 8000");
    const r = await say("Which one is best?");
    expect(r).toMatchObject({ kind: "answer", compare: true });
  });
});

describe("a picture they like", () => {
  const seen = { garments: [{ garment: "blazer", colours: ["navy"] }, { garment: "trousers", colours: ["beige"] }, { garment: "sneakers", colours: ["white"] }], palette: ["navy", "beige", "white"], styles: ["smart-casual"], formality: 3 };
  it("becomes real products of the same kind", async () => {
    const r = await chat()("Find me pieces like this", { picture: seen });
    for (const l of looks(r)) {
      const [layer, shoes] = [getProduct(slot(l, "layer")!)!, getProduct(slot(l, "footwear")!)!];
      expect(layer.colour).toBe("navy");
      expect(shoes.name).toMatch(/sneakers/i);
    }
    expect(r.reply).toMatch(/From your picture/);
  });
  it("is honest when the store has nothing like a piece", async () => {
    const r = await chat({ merchant: merchants[1].id })("Find me pieces like this", { picture: seen });
    expect(r.reply).toMatch(/doesn't have|closest/);
    expect(looks(r).flat().every((id) => merchants[1].products.some((p) => p.id === id))).toBe(true);
  });
  it("drops anything that isn't in our vocabulary", () => {
    expect(parsePictureRead({ garments: [{ garment: "cape", colours: ["neon"] }], palette: ["ultraviolet"] })).toBeNull();
    expect(parsePictureRead(null)).toBeNull();
  });
  it("is never read without consent, or when the store turned uploads off", async () => {
    const post = (b: object) => picture(new Request("http://t", { method: "POST", body: JSON.stringify({ merchant: store.id, image: "data:image/png;base64,AAAA", ...b }) }));
    expect((await post({})).status).toBe(400);
    expect((await post({ consent: true, settings: { uploads: false } })).status).toBe(403);
    expect((await post({ consent: true })).status).toBe(503); // no key: say so, don't pretend
  });
});

describe("what Muse notices", () => {
  const navy = store.products.filter((p) => p.colour === "navy").map((p) => p.id);
  const other = store.products.find((p) => p.colour !== "navy")!.id;
  const ev = (type: MuseEvent["type"], data: object): MuseEvent => ({ t: 1, type, data: data as Record<string, unknown> });
  it("needs several choices, and one rejection means nothing", () => {
    expect(noticed([ev("add_item", { id: navy[0] })], BLANK_PROFILE)).toEqual([]);
    expect(noticed([ev("swap", { from: navy[0], to: other })], BLANK_PROFILE).filter((n) => n.kind === "avoid")).toEqual([]);
    expect(noticed(navy.slice(0, 3).map((id) => ev("add_item", { id })), BLANK_PROFILE).some((n) => n.key === "colour:navy")).toBe(true);
  });
  it("doesn't repeat what they told us or already turned down", () => {
    const events = navy.slice(0, 3).map((id) => ev("add_item", { id }));
    expect(noticed(events, { ...BLANK_PROFILE, likeColours: ["navy"] }).some((n) => n.key === "colour:navy")).toBe(false);
    expect(noticed(events, BLANK_PROFILE, ["colour:navy"]).some((n) => n.key === "colour:navy")).toBe(false);
  });
});

describe("the merchant's decisions reach the shopper", () => {
  it("stops suggesting a category they block, a piece they exclude or prices outside their range", async () => {
    const free = looks(await chat()("office look"));
    const blocked = getProduct(slot(free[0], "bottom")!)!.category;
    const settings = { blocked: [blocked], excluded: [slot(free[0], "top")], priceMax: 2500 };
    for (const p of looks(await chat({ settings })("office look")).flat().map((id) => getProduct(id)!)) {
      expect(p.category).not.toBe(blocked);
      expect(settings.excluded).not.toContain(p.id);
      expect(p.price).toBeLessThanOrEqual(2500);
    }
  });
  it("uses a changed price and drops a piece that has sold out", async () => {
    const top = slot(looks(await chat()("office look"))[0], "top")!;
    const p = getProduct(top)!;
    const gone = { edits: { [top]: { stock: Object.fromEntries(p.variants.map((v) => [v.size, 0])) } }, added: [], syncedAt: null };
    expect(looks(await chat({ catalogue: gone })("office look")).flat()).not.toContain(top);
    const say = chat({ catalogue: { edits: { [top]: { price: 1234 } }, added: [], syncedAt: null } });
    await say("office look");
    expect((await say("How much is it?")).reply).toMatch(/₹/);
    expect(getProduct(top)!.price).toBe(p.price); // one request's edits never leak into another
  });
});
