import { urbanTheory } from "@/lib/merchants/urban-theory";
import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/muse/route";
import { getProduct, totalFor } from "@/lib/catalogue";
import { NO_OVERLAY, withOverlay } from "@/lib/merchants/overlay";
import { forMerchant } from "@/lib/server/live";
import { changesTo, withEdit } from "@/lib/studio/catalogue-edit";
import { editForBrief, editPrice, editProblems, setFormProblems } from "@/lib/edits";
import { DEFAULT_SETTINGS, withSettings } from "@/lib/merchants/settings";
import { demoSessions } from "@/lib/studio/demo-sessions";
import { findOpportunities, replay } from "@/lib/studio/opportunities";
import type { Edit } from "@/lib/types";

const replayed = replay(demoSessions(urbanTheory), urbanTheory);
const opps = findOpportunities(replayed, urbanTheory);

describe("Lost looks", () => {
  it("is reproducible: the same data gives the same opportunities", () => {
    expect(findOpportunities(replay(demoSessions(urbanTheory), urbanTheory), urbanTheory)).toEqual(opps);
  });

  it("only counts sessions the engine really could not serve", () => {
    for (const o of opps) {
      expect(o.lost).toBeLessThanOrEqual(o.asked);
      expect(o.lostBudgets).toHaveLength(o.lost);
    }
  });

  it("proposes sets that pass every guardrail and are priced by code", () => {
    for (const o of opps) {
      if (o.proposal.kind !== "edit") continue;
      const edit: Edit = { id: o.id, name: "Test", occasion: o.occasion, productIds: o.proposal.productIds, discountPct: o.proposal.discountPct, active: true };
      expect(editProblems(edit)).toEqual([]);
      expect(o.proposal.discountPct).toBeLessThanOrEqual(urbanTheory.discountCap);
      expect(o.proposal.listTotal).toBe(totalFor(o.proposal.productIds));
      expect(o.proposal.price).toBe(editPrice(edit));
      const price = o.proposal.price;
      expect(o.proposal.covers).toBe(o.lostBudgets.filter((b) => b >= price).length);
    }
  });

  it("closes the loop: an approved set now serves a brief that got nothing before", () => {
    const o = opps.find((x) => x.proposal.kind === "edit" && x.proposal.covers > 0)!;
    const p = o.proposal;
    if (p.kind !== "edit") throw new Error("expected an edit");
    const lostSession = replayed.find((r) => r.served === 0 && r.session.brief.occasion === o.occasion && r.session.brief.budget! >= p.price)!;
    const edit: Edit = { id: "e", name: "Set", occasion: o.occasion, productIds: p.productIds, discountPct: p.discountPct, active: true };
    expect(editForBrief(lostSession.session.brief, [edit])?.id).toBe("e");
  });
});

describe("a set the merchant makes", () => {
  const mine: Edit = { id: "own-1", name: "Client Day", occasion: "office", productIds: ["UT-SH-01", "UT-TR-04", "UT-FW-06"], discountPct: 15, active: true };
  const part = (patch: Partial<Edit>, m = urbanTheory, others: Edit[] = []) => setFormProblems({ ...mine, ...patch }, m, others);
  const clear = { name: null, occasion: null, discount: null, pieces: null };

  it("can go live when it is complete, in stock and within the limit", () => {
    expect(part({})).toEqual(clear);
  });

  it("says which part is wrong", () => {
    expect(part({ name: "  " })).toMatchObject({ ...clear, name: expect.any(String) });
    expect(part({ occasion: "" as Edit["occasion"] })).toMatchObject({ ...clear, occasion: expect.any(String) });
    expect(part({ discountPct: urbanTheory.discountCap + 1 })).toMatchObject({ ...clear, discount: expect.stringContaining(`${urbanTheory.discountCap}%`) });
    expect(part({ productIds: ["UT-SH-01"] }).pieces).toContain("bottoms and shoes");
    expect(part({ productIds: [...mine.productIds, "UT-SH-04"] }).pieces).toContain("same slot");
    expect(part({ productIds: ["UT-SH-01", "TN-PY-01", "UT-FW-06"] }).pieces).toContain("different merchants");
  });

  it("can't be a copy of another set", () => {
    expect(part({ name: "Other" }, urbanTheory, [{ ...mine, id: "x" }]).pieces).toContain("Client Day");
    expect(part({ name: "client day", occasion: "date" }, urbanTheory, [{ ...mine, id: "x" }])).toMatchObject({ ...clear, name: expect.any(String) });
  });

  it("can't use a sold-out product", () => {
    const old = getProduct("UT-SH-01")!;
    const gone = withOverlay(urbanTheory, withEdit(NO_OVERLAY, old.id, changesTo(old, { ...old, variants: old.variants.map((v) => ({ ...v, stock: 0 })) })));
    return forMerchant(gone, async () => expect(part({}, gone).pieces).toContain(`${old.name} is out of stock`));
  });

  it("follows the merchant's settings: a left-out product and a lower limit both stop it", () => {
    const strict = withSettings(urbanTheory, { ...DEFAULT_SETTINGS, excluded: ["UT-SH-01"], discountCap: 5 });
    expect(part({ discountPct: 0 }, strict).pieces).toContain("excluded by you");
    expect(part({}, strict).discount).toContain("5%");
  });

  it("leads the shopper's results, at the price the merchant set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const ask = async (edits: Edit[]) => (await POST(new Request("http://test", { method: "POST", body: JSON.stringify({ merchant: "urban-theory", message: "An office look under ₹6,000", previous: null, shown: [], edits }) }))).json();
    const [before, after, paused] = [await ask([]), await ask([mine]), await ask([{ ...mine, active: false }])];
    expect(after.looks[0]).toMatchObject({ ids: mine.productIds, title: "Client Day", edit: { id: "own-1", price: editPrice(mine) } });
    expect(before.looks.some((l: { edit?: unknown }) => l.edit)).toBe(false);
    expect(paused.looks.some((l: { edit?: unknown }) => l.edit)).toBe(false);
  });
});
