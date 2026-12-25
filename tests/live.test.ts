// The same requests against the real Gemini models. Skipped unless asked for, because it uses the free quota:
//   npm run test:live
import { expect, it } from "vitest";
import { POST } from "@/app/api/muse/route";
import { getProduct, totalFor } from "@/lib/catalogue";
import type { AiMeta, Brief, StyleReply } from "@/lib/types";

type Reply = StyleReply & { ai: AiMeta };
const profile = { v: 1, name: "Sam", forWhom: "me", gender: "man", heightCm: 175, weightKg: 56, shoeUk: 8, fit: "slim", skinTone: "fair", styles: ["minimal", "smart-casual"], avoidColours: [] };

const CHATS: string[][] = [
  ["I have my cousin's engagement next week. I want a classy traditional look under ₹5,000.", "Show me something more premium", "Stretch to ₹7,500", "Keep the kurta but change everything else"],
  ["I need something for a friend's engagement", "a mix of both, around 6k", "I don't like bright colours", "Replace the trousers"],
  ["Style me like Ranbir Kapoor's casual outfits", "which of these is best for a long day of walking?", "Can you make it more relaxed?"],
  ["I want something that makes me look taller for a dinner date", "I don't like this colour", "What size should I take?"],
];
const one = process.env.MUSE_CHAT;

it.skipIf(!process.env.MUSE_LIVE)("live conversations", async () => {
  const run = async (lines: string[], n: number) => {
    const out: string[] = [];
    let brief: Brief | null = null;
    let shown: string[][] = [];
    for (const message of lines) {
      const res = await POST(new Request("http://test", { method: "POST", body: JSON.stringify({ merchant: process.env.MUSE_STORE ?? "urban-theory", message, previous: brief, shown, edits: [], profile }) }));
      const r = (await res.json()) as Reply;
      if ("brief" in r) brief = r.brief;
      out.push(`\n${n}> ${message}\n   [${r.kind} · read ${r.ai.provider} · words ${r.ai.notes} · ${r.ai.model ?? "-"} · ${r.ai.ms}ms${r.ai.fallbackReason ? ` · ${r.ai.fallbackReason.slice(0, 120)}` : ""}]`);
      if ("opener" in r && r.opener) out.push(`   "${r.opener}"`);
      out.push(`   ${r.reply}`);
      if (r.kind === "looks") {
        if (r.looks.length) shown = r.looks.map((l) => l.ids);
        for (const l of r.looks) out.push(`   - ${l.title}: ${l.ids.map((id) => getProduct(id)!.name).join(" + ")} = ${totalFor(l.ids)}\n       ${l.note}`);
        for (const l of r.looks) if (r.brief.budget) expect(totalFor(l.ids)).toBeLessThanOrEqual(r.brief.budget);
      }
    }
    console.log(out.join("\n"));
  };
  await Promise.all(CHATS.map((c, i) => (one && Number(one) !== i + 1 ? null : run(c, i + 1))));
}, 90_000);
