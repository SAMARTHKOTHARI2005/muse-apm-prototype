import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/muse/route";
import { lostLookFor } from "@/lib/demo-story";
import { urbanTheory } from "@/lib/merchants/urban-theory";
import { demoSessions } from "@/lib/studio/demo-sessions";
import { findOpportunities, replay } from "@/lib/studio/opportunities";
import { totalFor } from "@/lib/catalogue";

const STORY = urbanTheory.demo.story!;
const opps = findOpportunities(replay(demoSessions(urbanTheory), urbanTheory), urbanTheory);

describe("The example on the welcome screen", () => {
  it("is what Muse answers: nothing fits, and the closest costs what we say", async () => {
    const res = await POST(new Request("http://x/api/muse", { method: "POST", body: JSON.stringify({ merchant: "urban-theory", message: STORY.ask }) }));
    const { brief, looks } = await res.json();
    expect(brief).toMatchObject({ occasion: STORY.occasion, budget: STORY.budget });
    expect(Math.min(...looks.map((l: { ids: string[] }) => totalFor(l.ids)))).toBe(STORY.closest);
  });

  it("is what Studio suggests, and its link lands on that suggestion", () => {
    const target = lostLookFor(`#lost-${STORY.occasion}-${STORY.budget}`, opps)!;
    expect(target.proposal).toMatchObject({ kind: "edit", discountPct: STORY.discountPct });
    expect([...(target.proposal as { productIds: string[] }).productIds].sort()).toEqual([...STORY.set].sort());
  });
});

describe("Links to a lost look", () => {
  it("finds one by name, falls back to the first, and ignores anything else", () => {
    expect(lostLookFor(`#${opps[1].id}`, opps)).toBe(opps[1]);
    expect(lostLookFor("#lost-office-4000", opps.filter((o) => o.occasion !== "office"))).toBe(opps.filter((o) => o.occasion !== "office")[0]);
    expect(lostLookFor("", opps)).toBeUndefined();
    expect(lostLookFor("#lost-festive-3500", [])).toBeUndefined();
  });
});
