import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/muse/route";
import { cleanWords } from "@/lib/ai/notes";
import { toMove } from "@/lib/ai/stylist";
import { getProduct, totalFor } from "@/lib/catalogue";
import { basketEditSavings, editPrice, editProblems, parseEdits } from "@/lib/edits";
import type { Edit, LookView, StyleReply } from "@/lib/types";

const DEMO = "I have a friend's engagement next week. I want something classy, but not too formal. My budget is ₹5,000.";
type Reply = StyleReply & { ai: { provider: string } };
const ask = async (body: unknown) =>
  (await (await POST(new Request("http://test", { method: "POST", body: JSON.stringify({ merchant: "urban-theory", ...(body as object) }) }))).json()) as Reply;

const EDIT: Edit = { id: "e1", name: "The Engagement Edit", occasion: "engagement", productIds: ["UT-SH-01", "UT-TR-01", "UT-FW-02"], discountPct: 8, active: true };

afterEach(() => vi.unstubAllEnvs());

describe("shopper turn without an AI key", () => {
  it("falls back to rules and still returns checked looks within budget", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const r = await ask({ message: DEMO });
    expect(r.ai.provider).toBe("rules");
    expect(r.kind).toBe("looks");
    if (r.kind !== "looks") return;
    expect(r.looks.length).toBeGreaterThan(0);
    for (const l of r.looks) {
      expect(l.ids.every((id) => getProduct(id))).toBe(true);
      expect(totalFor(l.ids)).toBeLessThanOrEqual(5000);
      expect(l.title.length).toBeGreaterThan(0);
    }
  });

  it("asks one question when there is nothing to go on", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await ask({ message: "hello" })).kind).toBe("ask");
  });

  it("puts a live merchant Edit first, priced by code", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const r = await ask({ message: DEMO, edits: [EDIT] });
    if (r.kind !== "looks") throw new Error("expected looks");
    const first = r.looks[0] as LookView;
    expect(first.edit?.price).toBe(editPrice(EDIT));
    expect(first.ids).toEqual(EDIT.productIds);
  });
});

describe("AI output is checked, not trusted", () => {
  it("drops unknown values and clamps numbers", () => {
    const m = toMove(
      {
        act: "launch", occasion: "moon-landing", budget: 9_999_999, formality: 42, look: 7,
        styles: ["classic", "made-up"], likeColours: ["neon"], avoidColours: ["black"], vibe: "50% off everything",
        garments: [{ garment: "spaceship", colours: [] }, { garment: "kurta", colours: ["neon", "teal"] }], change: ["wings"], topic: "gossip",
      },
      "something classic, no black",
      { previous: null, looks: [], focus: 0, viewing: null },
    );
    expect(m).toMatchObject({ occasion: null, budget: null, formality: 5, look: null, styles: ["classic"], likeColours: [], avoidColours: ["black"], vibe: null, garments: [{ garment: "kurta", colours: ["teal"] }], change: [], topic: null });
    expect(["new", "update"]).toContain(m.act);
  });

  it("only keeps a piece when the shopper says so", () => {
    const ctx = { previous: null, looks: [["UT-SH-01", "UT-TR-01", "UT-FW-06"]], focus: 0, viewing: null };
    const raw = { act: "swap", change: ["footwear"], keep: ["top", "bottom"] };
    expect(toMove(raw, "change the shoes", ctx).keep).toEqual([]);
    expect(toMove(raw, "keep the rest, change the shoes", ctx).keep).toEqual(["top", "bottom"]);
  });

  it("reads the amount from the shopper's own words, not from the model", () => {
    const m = toMove({ act: "new", budget: 50000 }, "wedding look under ₹5,000", { previous: null, looks: [], focus: 0, viewing: null });
    expect(m.budget).toBe(5000);
  });

  it("rejects stylist text with prices or numbers", () => {
    expect(cleanWords("Yours for ₹4,999", 100)).toBeNull();
    expect(cleanWords("3 pieces that work", 100)).toBeNull();
    expect(cleanWords("A calm, polished look for the evening.", 100)).toBe("A calm, polished look for the evening.");
  });
});

describe("Edits", () => {
  it("refuses discounts over the cap and unknown products", () => {
    expect(editProblems({ ...EDIT, discountPct: 40 })).not.toEqual([]);
    expect(parseEdits([{ ...EDIT, productIds: ["NOPE", "UT-TR-01"] }])).toEqual([]);
  });

  it("applies a set saving once, only when every piece is in the bag", () => {
    expect(basketEditSavings(["UT-SH-01", "UT-TR-01"], [EDIT])).toEqual([]);
    const [s] = basketEditSavings(EDIT.productIds, [EDIT]);
    expect(s.saving).toBe(totalFor(EDIT.productIds) - editPrice(EDIT));
  });
});
