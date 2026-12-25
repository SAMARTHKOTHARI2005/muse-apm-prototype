// The product brief's own example requests, as acceptance tests. They run on the keyword reader, so Muse has to hold up
// even when Gemini is busy. tests/live.test.ts asks the same things of the real models.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/muse/route";
import { AiUnavailable, firstToAnswer } from "@/lib/ai/gemini";
import { describeContext } from "@/lib/ai/stylist";
import { getProduct, totalFor } from "@/lib/catalogue";
import { tradition } from "@/lib/garments";
import { toneOf } from "@/lib/colours";
import type { StyleProfile } from "@/lib/profile";
import type { AiMeta, Brief, Slot, StyleReply } from "@/lib/types";

type Reply = StyleReply & { ai: AiMeta };
const profile: StyleProfile = { v: 1, name: "Sam", forWhom: "me", gender: "man", heightCm: 175, weightKg: 56, shoeUk: 8, fit: "slim", skinTone: "fair", styles: ["minimal"], avoidColours: [] };

beforeEach(() => vi.stubEnv("GEMINI_API_KEY", ""));

/** A conversation, the way the browser holds one. */
function chat(withProfile = false) {
  let brief: Brief | null = null;
  let shown: string[][] = [];
  return async (message: string, extra: object = {}) => {
    const res = await POST(new Request("http://test", { method: "POST", body: JSON.stringify({ merchant: "urban-theory", message, previous: brief, shown, edits: [], ...(withProfile ? { profile } : {}), ...extra }) }));
    const r = (await res.json()) as Reply;
    if ("brief" in r) brief = r.brief;
    if (r.kind === "looks" && r.looks.length) shown = r.looks.map((l) => l.ids);
    return r;
  };
}
const looksOf = (r: Reply) => { if (r.kind !== "looks") throw new Error(`expected looks, got ${r.kind}: ${r.reply}`); return r.looks.map((l) => l.ids); };
const piece = (ids: string[], slot: Slot) => ids.map((id) => getProduct(id)!).find((p) => p.slot === slot);
const isKurta = (ids: string[]) => tradition(piece(ids, "top")!) === 2;

describe("understanding a request", () => {
  it("cousin's engagement, classy traditional, under ₹5,000: three real kurta looks in budget", async () => {
    for (const p of [false, true]) {
      const looks = looksOf(await chat(p)("I have my cousin's engagement next week. I want a classy traditional look under ₹5,000."));
      expect(looks).toHaveLength(3);
      for (const l of looks) {
        expect(isKurta(l)).toBe(true);
        expect(totalFor(l)).toBeLessThanOrEqual(5000);
      }
    }
  });

  it("a wedding after an office shirt look starts again, but keeps the budget", async () => {
    const say = chat();
    await say("An office day with a client meeting. A shirt look. Under ₹5,000.");
    const r = await say("give me traditional wedding look");
    expect(looksOf(r).every(isKurta)).toBe(true);
    if (r.kind === "looks") expect(r.brief).toMatchObject({ occasion: "engagement", budget: 5000, direction: "traditional" });
  });

  it("a vague request gets one question, then looks", async () => {
    const say = chat();
    const first = await say("I need something for a friend's engagement");
    expect(first.kind).toBe("ask");
    expect(first.reply).toMatch(/traditional, contemporary/);
    expect(looksOf(await say("Surprise me")).length).toBeGreaterThan(0);
    expect((await chat()("hello")).kind).toBe("ask");
  });

  it("the answer to the question is used", async () => {
    const say = chat();
    await say("I have a wedding to attend. Suggest an outfit.");
    expect(looksOf(await say("Traditional, under ₹5,000")).every((l) => isKurta(l) && totalFor(l) <= 5000)).toBe(true);
  });

  it("contemporary and fusion are different things", async () => {
    expect(looksOf(await chat()("contemporary look for an engagement")).some(isKurta)).toBe(false);
    for (const l of looksOf(await chat()("an indo-western look for an engagement"))) {
      expect(tradition(piece(l, "top")!)).toBeGreaterThan(0);
      expect(tradition(piece(l, "bottom")!)).toBe(0);
    }
  });

  it("looking taller means one line of similar tones", async () => {
    const r = await chat()("I want something that makes me look taller for the office");
    const [top] = looksOf(r);
    expect(toneOf(piece(top, "top")!.colour)).toBe(toneOf(piece(top, "bottom")!.colour));
  });

  it("'this shirt' on a product page builds around that shirt", async () => {
    const r = await chat()("I like this shirt. What trousers and shoes would go with it?", { viewing: "UT-SH-12" });
    for (const l of looksOf(r)) expect(l).toContain("UT-SH-12");
  });

  it("the Style it button always includes the product, even in a colour they avoid", async () => {
    for (const anchor of ["UT-BZ-05", "UT-KU-07", "UT-FW-12", "UT-JN-01"]) {
      const r = await chat()("Style it", { anchor, profile: { ...profile, avoidColours: [getProduct(anchor)!.colour] } });
      const looks = looksOf(r);
      expect(looks.length).toBeGreaterThan(0);
      for (const l of looks) expect(l).toContain(anchor);
    }
  });
});

describe("refining without starting over", () => {
  const START = "contemporary look for an engagement under ₹6,000";

  it("change the trousers changes only the trousers", async () => {
    const say = chat();
    const [before] = looksOf(await say(START));
    const after = looksOf(await say("Change the trousers"));
    expect(after.length).toBeGreaterThan(0);
    for (const l of after) {
      expect(piece(l, "top")!.id).toBe(piece(before, "top")!.id);
      expect(piece(l, "footwear")!.id).toBe(piece(before, "footwear")!.id);
      expect(piece(l, "bottom")!.id).not.toBe(piece(before, "bottom")!.id);
    }
  });

  it("changing them twice doesn't bring back the first pair", async () => {
    const say = chat();
    const [before] = looksOf(await say(START));
    await say("Change the trousers");
    for (const l of looksOf(await say("Change the trousers"))) expect(piece(l, "bottom")!.id).not.toBe(piece(before, "bottom")!.id);
  });

  it("keep the shirt but change everything else", async () => {
    const say = chat();
    const [before] = looksOf(await say(START));
    const r = await say("Keep the shirt but change everything else");
    for (const l of looksOf(r)) {
      expect(piece(l, "top")!.id).toBe(piece(before, "top")!.id);
      expect(piece(l, "bottom")!.id).not.toBe(piece(before, "bottom")!.id);
      expect(piece(l, "footwear")!.id).not.toBe(piece(before, "footwear")!.id);
    }
    if (r.kind === "looks") expect(r.brief.pinned).toEqual([piece(before, "top")!.id]);
    // and the shirt is still there after the next change
    for (const l of looksOf(await say("Make it more relaxed"))) expect(piece(l, "top")!.id).toBe(piece(before, "top")!.id);
  });

  it("works on the look they mean", async () => {
    const say = chat();
    const before = looksOf(await say(START));
    for (const l of looksOf(await say("Change the shoes in look 2"))) expect(piece(l, "top")!.id).toBe(piece(before[1], "top")!.id);
  });

  it("swap the trousers for jeans, on a casual look", async () => {
    const say = chat();
    const [before] = looksOf(await say("a relaxed weekend look with chinos"));
    for (const l of looksOf(await say("swap the trousers for jeans"))) {
      expect(piece(l, "bottom")!.name).toMatch(/jeans/i);
      expect(piece(l, "top")!.id).toBe(piece(before, "top")!.id);
    }
  });

  it("add a jacket keeps the look and adds one", async () => {
    const say = chat();
    const [before] = looksOf(await say("contemporary look for an engagement"));
    for (const l of looksOf(await say("Add a jacket"))) {
      for (const id of before) expect(l).toContain(id);
      expect(piece(l, "layer")).toBeTruthy();
    }
  });

  it("I don't like this colour removes that colour and nothing else", async () => {
    const say = chat();
    const [before] = looksOf(await say(START));
    const items = before.map((id) => getProduct(id)!);
    const offender = items.find((p) => !p.neutral) ?? items[0];
    const r = await say("I don't like this colour");
    for (const l of looksOf(r)) {
      expect(l.some((id) => getProduct(id)!.colour === offender.colour)).toBe(false);
      expect(l.filter((id) => before.includes(id)).length).toBeGreaterThanOrEqual(1);
    }
  });

  it("I don't like bright colours is understood", async () => {
    const say = chat();
    await say("something festive for a sangeet, no fixed budget");
    const r = await say("I don't like bright colours");
    for (const l of looksOf(r)) expect(l.some((id) => ["mustard", "rust", "pink"].includes(getProduct(id)!.colour))).toBe(false);
  });

  it("more premium really costs more, and asks before going over budget", async () => {
    const say = chat();
    const before = looksOf(await say("contemporary look for an engagement"));
    const dearest = Math.max(...before.map(totalFor));
    for (const l of looksOf(await say("Show me something more premium"))) expect(totalFor(l)).toBeGreaterThan(dearest);

    const tight = chat();
    await tight("traditional look for an engagement under ₹5,000");
    const r = await tight("Show me something more premium");
    expect(r.kind).toBe("ask");
    expect(r.reply).toContain("₹5,000");
    const richer = looksOf(await tight("Stretch to ₹7,500"));
    for (const l of richer) {
      expect(isKurta(l)).toBe(true);
      expect(totalFor(l)).toBeLessThanOrEqual(7500);
    }
  });

  it("cheaper is cheaper", async () => {
    const say = chat();
    const before = looksOf(await say("contemporary look for an engagement"));
    const dearest = Math.max(...before.map(totalFor));
    for (const l of looksOf(await say("Find a cheaper alternative"))) expect(totalFor(l)).toBeLessThan(dearest);
  });

  it("more traditional moves from shirts to kurtas", async () => {
    const say = chat();
    await say("a shirt look for an engagement under ₹6,000");
    expect(looksOf(await say("Make it more traditional")).every(isKurta)).toBe(true);
  });

  it("answers size and price from the catalogue, and keeps the looks", async () => {
    const say = chat(true);
    const [first] = looksOf(await say(START));
    const size = await say("What size should I take?");
    expect(size.kind).toBe("answer");
    expect(size.reply).toContain("S in the");
    const price = await say("How much is look 1?");
    expect(price.reply).toContain(totalFor(first).toLocaleString("en-IN"));
  });

  it("says so when it can't act on a message", async () => {
    const say = chat();
    await say(START);
    expect((await say("purple monkey dishwasher sings")).kind).not.toBe("answer");
    expect((await say("hmm")).kind).toBe("unclear");
  });
});

describe("Gemini with a backup", () => {
  const fail = (m: string) => Promise.reject(new AiUnavailable(m));
  it("moves to the backup model when the first is overloaded", async () => {
    const r = await firstToAnswer(["a1", "b1"], (m) => (m === "a1" ? fail("HTTP 503: busy") : Promise.resolve("ok")));
    expect(r).toEqual({ value: "ok", model: "b1" });
  });
  it("asks the backup when the first is slow, and rests a model that failed", async () => {
    const slow = await firstToAnswer(["a2", "b2"], (m) => new Promise((ok) => setTimeout(() => ok(m), m === "a2" ? 300 : 5)), 20);
    expect(slow.model).toBe("b2");
    await firstToAnswer(["a3", "b3"], (m) => (m === "a3" ? fail("rate limited") : Promise.resolve(1)));
    const order: string[] = [];
    await firstToAnswer(["a3", "b3"], (m) => { order.push(m); return Promise.resolve(1); });
    expect(order).toEqual(["b3"]);
  });
  it("reports failure when every model fails, so the rules can take over", async () => {
    await expect(firstToAnswer(["a4", "b4"], () => fail("HTTP 503: busy"))).rejects.toThrow(/a4.*b4/);
  });
  it("never sends sizes or skin-tone colours", async () => {
    const r = await chat(true)("traditional look for an engagement under ₹5,000");
    if (r.kind !== "looks") throw new Error("expected looks");
    expect(r.brief.sizes?.bottom).toBe("30");
    const sent = describeContext({ previous: r.brief, looks: r.looks.map((l) => l.ids), focus: 0, viewing: null });
    expect(sent).not.toMatch(/sizes|palette|"fit"|charcoal/);
  });
});

describe("Muse's working steps", () => {
  const ask = (accept: string) => POST(new Request("http://test", { method: "POST", headers: { accept }, body: JSON.stringify({ merchant: "urban-theory", message: "a kurta for a sangeet under 6000" }) }));

  it("sends each step as it happens, then the same reply plain JSON gives", async () => {
    const lines = (await (await ask("application/x-ndjson")).text()).trim().split("\n").map((l) => JSON.parse(l));
    expect(lines.slice(0, -1).every((l) => l.step?.text)).toBe(true);
    const reply = lines.at(-1).reply as Reply;
    const plain = (await (await ask("application/json")).json()) as Reply;
    expect(looksOf(reply)).toEqual(looksOf(plain));
    expect(reply.ai.steps!.every((s) => s.done)).toBe(true);
    expect(reply.ai.steps!.map((s) => s.id)).toEqual(["read", "match", "build"]); // no "write" step: no AI wrote anything
  });
});
