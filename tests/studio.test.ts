import { urbanTheory } from "@/lib/merchants/urban-theory";
import { describe, expect, it } from "vitest";
import { totalFor } from "@/lib/catalogue";
import { editForBrief, editPrice, editProblems } from "@/lib/edits";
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
