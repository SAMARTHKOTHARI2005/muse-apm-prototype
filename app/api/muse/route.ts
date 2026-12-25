// One shopper turn: AI reads the words, code picks and checks the looks, AI writes about them.
import { hasGeminiKey } from "@/lib/ai/gemini";
import { fallbackWords, writeLookWords } from "@/lib/ai/notes";
import { interpret, ruleBasedStylist } from "@/lib/ai/stylist";
import { isBrief } from "@/lib/brief-guard";
import { getProduct } from "@/lib/catalogue";
import { editForBrief, editItems, editPrice, parseEdits } from "@/lib/edits";
import { replyFor } from "@/lib/explain";
import { buildOutfits, validateOutfit } from "@/lib/outfits";
import { applyProfile, parseProfile, recommendSizes } from "@/lib/profile";
import type { AiMeta, Brief, LookView, Product, StyleReply } from "@/lib/types";

const FOLLOW_UPS = ["Make it more relaxed", "Show me something cheaper", "Different looks", "Add a jacket"];

export async function POST(request: Request): Promise<Response> {
  const started = Date.now();
  const body = await request.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 500) : "";
  if (!message) return Response.json({ error: "Send a message" }, { status: 400 });

  const previous = isBrief(body.previous) ? body.previous : null;
  const shown: string[][] = Array.isArray(body.shown)
    ? body.shown
        .slice(0, 3)
        .filter((ids: unknown) => Array.isArray(ids) && ids.length > 0 && ids.every((id) => typeof id === "string" && getProduct(id)))
    : [];
  const edits = parseEdits(body.edits);
  const profile = parseProfile(body.profile);
  const meta: AiMeta = { provider: "rules", notes: "rules", ms: 0 };

  // 1. Read the brief. A chip edit sends the brief itself; otherwise Gemini when available, keyword rules if not.
  const rebuilt = body.rebuild === true && isBrief(body.brief);
  let brief: Brief | null = rebuilt ? body.brief : null;
  if (!brief && hasGeminiKey()) {
    try {
      brief = await interpret(message, previous, shown);
      meta.provider = "gemini";
    } catch (e) {
      meta.fallbackReason = e instanceof Error ? e.message : "AI error";
    }
  } else if (!brief) meta.fallbackReason = "AI key not configured";
  if (!brief) brief = previous ? await ruleBasedStylist.refineBrief(previous, message, shown) : await ruleBasedStylist.readBrief(message);

  const send = (reply: StyleReply) => Response.json({ ...reply, ai: { ...meta, ms: Date.now() - started } });

  if (!brief) {
    return send({
      kind: "unclear",
      reply: "I didn't catch what to change. Try a colour, a budget, an occasion or a piece to include.",
      options: ["Make it cheaper", "More relaxed", "Different looks"],
    });
  }

  // One question, and only when there is nothing to go on.
  if (!brief.occasion && !brief.slots && !brief.kinds && !brief.styles.length && !brief.likeColours && !brief.owned) {
    return send({
      kind: "ask",
      reply: "What are we dressing for?",
      brief,
      options: ["A friend's engagement", "A festive day", "The office", "A dinner date", "A relaxed weekend"],
    });
  }

  // The profile adds sizes that must be in stock, a colour nudge, fit and taste. Rules, not AI.
  brief = applyProfile(brief, profile);

  // 2. Code builds and checks the looks. Nothing that fails a check reaches the shopper.
  const result = buildOutfits(brief);
  let looks: Product[][] = result.outfits.filter((o) => validateOutfit(o, brief).length === 0).map((o) => o.items);

  // 3. A merchant-approved Edit that fits this brief leads the list.
  const edit = editForBrief(brief, edits);
  if (edit) {
    const items = editItems(edit);
    const key = [...edit.productIds].sort().join();
    looks = [items, ...looks.filter((l) => l.map((p) => p.id).sort().join() !== key)].slice(0, 3);
  }

  // 4. Words. Gemini writes them from the checked looks only; rules if that fails.
  let words = fallbackWords(looks, brief);
  let opener: string | undefined;
  if ((meta.provider === "gemini" || (rebuilt && hasGeminiKey())) && looks.length) {
    try {
      const out = await writeLookWords(looks, brief, message);
      words = out.looks;
      opener = out.opener ?? undefined;
      if (out.usedAi.some(Boolean)) meta.notes = "gemini";
    } catch (e) {
      meta.fallbackReason = e instanceof Error ? e.message : "AI error";
    }
  }

  const views: LookView[] = looks.map((items, i) => ({
    ids: items.map((p) => p.id),
    ...words[i],
    ...(edit && i === 0 ? { title: edit.name, edit: { id: edit.id, name: edit.name, discountPct: edit.discountPct, price: editPrice(edit) } } : {}),
  }));
  if (edit && !opener) opener = `Urban Theory has a set made for exactly this: ${edit.name}.`;

  let reply = replyFor(brief, result, views.length);
  if (profile && views.length) {
    const s = recommendSizes(profile);
    reply += ` Every piece is in stock in your sizes (${s.top}, waist ${s.bottom}, UK ${s.footwear}).`;
  }
  return send({ kind: "looks", reply, brief, looks: views, options: FOLLOW_UPS, opener });
}
