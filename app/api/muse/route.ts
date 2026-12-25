// One shopper turn: read the words into a Move, let code carry it out, then write about the result.
import { hasGeminiKey } from "@/lib/ai/gemini";
import { answerQuestion, fallbackWords, writeLookWords } from "@/lib/ai/notes";
import { interpret } from "@/lib/ai/stylist";
import { isBrief } from "@/lib/brief-guard";
import { getProduct, sells } from "@/lib/catalogue";
import { editForBrief, editItems, editPrice, parseEdits, runningEdits } from "@/lib/edits";
import { EVENTS } from "@/lib/events";
import { explainLook, inr } from "@/lib/explain";
import { tradition } from "@/lib/garments";
import { recommendable } from "@/lib/merchants/settings";
import { OCCASIONS } from "@/lib/occasions";
import { briefFromPicture, parsePictureRead } from "@/lib/picture";
import { forMerchant, liveMerchant } from "@/lib/server/live";
import type { Merchant } from "@/lib/merchants/types";
import { buildOutfits, validateOutfit } from "@/lib/outfits";
import { applyProfile, gapLine, parseProfile, recommendSizes, sizeLine } from "@/lib/profile";
import { askReply, factAnswer, lookReply, stretchReply, whatChanged } from "@/lib/replies";
import { parseBudget, readMove } from "@/lib/stylist";
import { briefAround, planTurn, type Move, type Plan, type TurnContext } from "@/lib/turn";
import type { AiMeta, Brief, LookView, MuseStep, Product, StyleReply } from "@/lib/types";

const NO_NOTE = { kept: [], changed: [], price: null, droppedColour: null };

/** Next steps that make sense for what is on screen. */
function followUps(brief: Brief, looks: Product[][], usualBudget: number): string[] {
  const out: string[] = [];
  const ceremony = brief.occasion === "engagement" || brief.occasion === "festive";
  if (ceremony && !brief.direction && looks.every((l) => l.every((p) => tradition(p) < 2))) out.push("Make it more traditional");
  if (looks.length > 1) out.push("Which one is best?");
  out.push("Change the trousers", brief.budget === null ? `Keep it under ${inr(usualBudget)}` : "Something cheaper");
  if (!looks.some((l) => l.some((p) => p.slot === "layer"))) out.push("Add a jacket");
  out.push(brief.formality <= 2 ? "Make it a little dressier" : "Make it more relaxed", "Something more premium", "Different looks");
  return out.slice(0, 6);
}

/** The brief in a few words, for "Understood: …". Only what was actually read. */
function understood(b: Brief): string {
  const said = [b.event ? EVENTS[b.event].label.replace(/^(?:your|an?) /, "") : b.occasion && OCCASION_NAME[b.occasion], b.direction, ...Object.values(b.kinds ?? {}), b.budget !== null && `under ${inr(b.budget)}`, b.avoidColours.length > 0 && `no ${b.avoidColours.join(" or ")}`];
  return said.filter(Boolean).join(", ");
}
const OCCASION_NAME = { engagement: "engagement or wedding", festive: "festive", office: "office", date: "evening out", casual: "off-duty" };

type Body = Record<string, unknown> & { message?: unknown };
type Tell = (id: MuseStep["id"], text: string, done?: boolean) => void;

/** Answers in one piece, or, when the page asks for it, line by line: each step as it happens, then the reply. */
export async function POST(request: Request): Promise<Response> {
  const body: Body | null = await request.json().catch(() => null);
  if (!request.headers.get("accept")?.includes("application/x-ndjson")) {
    const { status, data } = await turn(body, () => {});
    return Response.json(data, { status });
  }
  const text = new TextEncoder();
  const stream = new ReadableStream({
    async start(out) {
      const line = (data: unknown) => out.enqueue(text.encode(`${JSON.stringify(data)}\n`));
      try {
        const { data } = await turn(body, (id, words, done = false) => line({ step: { id, text: words, done } }));
        line({ reply: data });
      } catch {
        line({ reply: { error: "Something went wrong" } });
      }
      out.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}

/** Every turn belongs to one merchant, as they have set up their store right now. Nobody else's products can be read during it. */
async function turn(body: Body | null, announce: Tell): Promise<{ status: number; data: unknown }> {
  const bad = (error: string) => ({ status: 400, data: { error } });
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 500) : "";
  if (!body || !message) return bad("Send a message");
  const live = liveMerchant(body);
  if (!live) return bad("Unknown merchant");
  return forMerchant(live.merchant, () => answer(body, message, live.merchant, announce));
}

async function answer(body: Body, message: string, merchant: Merchant, announce: Tell): Promise<{ status: number; data: unknown }> {
  const started = Date.now();
  const pool = recommendable(merchant);
  const ours = (id: unknown): id is string => sells(merchant, id);

  const looks: string[][] = Array.isArray(body.shown)
    ? body.shown
        .slice(0, 3)
        .filter((ids: unknown) => Array.isArray(ids) && ids.length > 0 && ids.length <= 5 && ids.every(ours))
    : [];
  const ctx: TurnContext = {
    previous: isBrief(body.previous) && (body.previous.pinned ?? []).every(ours) ? body.previous : null,
    looks,
    focus: Number.isInteger(body.focus) && (body.focus as number) >= 0 && (body.focus as number) < looks.length ? (body.focus as number) : 0,
    viewing: ours(body.viewing) ? getProduct(body.viewing)! : null,
  };
  const edits = runningEdits(parseEdits(body.edits, merchant.discountCap), merchant).filter((e) => e.productIds.every(ours));
  const profile = parseProfile(body.profile);
  const meta: AiMeta = { provider: "rules", notes: "rules", ms: 0 };
  const steps: MuseStep[] = [];
  const tell: Tell = (id, words, done = false) => {
    const at = steps.findIndex((s) => s.id === id);
    if (at < 0) steps.push({ id, text: words, done });
    else steps[at] = { id, text: words, done };
    announce(id, words, done);
  };
  const send = (reply: StyleReply) => ({ status: 200, data: { ...reply, ai: { ...meta, steps, ms: Date.now() - started } } });
  const failed = (e: unknown) => { meta.fallbackReason = e instanceof Error ? e.message : "AI error"; };

  // 1. What do they want? A tapped chip or "Style it" button is already exact; words are read by Gemini, or by rules if it's busy.
  const anchor = ours(body.anchor) ? getProduct(body.anchor) : undefined;
  const exact = body.rebuild === true && isBrief(body.brief) && (body.brief.pinned ?? []).every(ours) ? (body.brief as Brief) : anchor ? { ...briefAround(anchor), budget: ctx.previous?.budget ?? null, avoidColours: ctx.previous?.avoidColours.filter((c) => c !== anchor.colour) ?? [] } : null;
  const seen = parsePictureRead(body.picture);
  let plan: Plan;
  let pictureLine = "";
  tell("read", seen ? "Matching your picture to this store" : "Reading your message");
  if (seen) {
    const known = profile ? recommendSizes(profile, merchant.sizing) : undefined;
    const from = briefFromPicture(seen, pool, { budget: parseBudget(message.toLowerCase()) ?? ctx.previous?.budget ?? null, avoidColours: ctx.previous?.avoidColours ?? [], sizes: known });
    pictureLine = from.line;
    plan = { do: "looks", brief: from.brief, options: {}, note: NO_NOTE };
    if (seen.by === "gemini") meta.provider = "gemini";
  } else if (exact) plan = { do: "looks", brief: exact, options: {}, note: NO_NOTE };
  else {
    let move: Move | null = null;
    if (hasGeminiKey()) {
      try {
        const read = await interpret(message, ctx);
        move = read.move;
        meta.provider = "gemini";
        meta.model = read.model;
      } catch (e) {
        failed(e);
      }
    } else meta.fallbackReason = "AI key not configured";
    move ??= readMove(message, ctx);
    // The start screen already asked everything, so don't ask again.
    plan = planTurn(move, body.complete === true && !ctx.previous ? { ...ctx, previous: { occasion: null, budget: null, styles: [], avoidColours: [], formality: 2 } } : ctx);
  }

  const got = "brief" in plan ? understood(plan.brief) : "";
  tell("read", got ? `Understood: ${got}` : "Read your message", true);

  // 2. Turns that don't need new looks.
  if (plan.do === "unclear")
    return send({ kind: "unclear", reply: "I'm not sure what to change there. You can name a piece, a colour, a budget or the feel you want.", options: ["Change the trousers", "Make it more relaxed", "Different looks"] });
  const already = (brief: Brief) =>
    send({ kind: "answer", brief, reply: "These looks already fit that, so I've left them as they are. I can change a piece, or show you different ones.", options: ["Different looks", "Change the trousers", "Something more premium"] });
  if (plan.do === "same") return already(plan.brief);
  if (plan.do === "ask") return send({ kind: "ask", brief: plan.brief, ...askReply(plan.about, merchant, plan.brief.event) });
  if (plan.do === "stretch") return send({ kind: "ask", brief: plan.brief, ...stretchReply(plan.brief, plan.top) });
  if (plan.do === "answer") {
    let reply = factAnswer(plan.topic, plan.look, plan.brief, profile, looks);
    if (plan.topic === "compare") return send({ kind: "answer", brief: plan.brief, reply: reply!, compare: looks.length > 1, options: ["Change the trousers", "Something cheaper", "Different looks"] });
    const items = plan.look.map((id) => getProduct(id)!);
    if (!reply && hasGeminiKey()) {
      tell("write", "Looking at the pieces to answer you");
      try {
        reply = await answerQuestion(message, items, plan.brief, merchant);
        if (reply) meta.notes = "gemini";
        tell("write", "Looked at the pieces to answer you", true);
      } catch (e) {
        failed(e);
      }
    }
    return send({ kind: "answer", brief: plan.brief, reply: reply ?? `I don't have that detail. What I can tell you: ${explainLook(items, plan.brief).join(" ")}`, options: ["Different looks", "Change the trousers"] });
  }

  // 3. Code builds and checks the looks. The profile adds sizes that must be in stock, a colour nudge, fit and taste.
  const brief = applyProfile(plan.brief, profile, merchant.sizing);
  if (brief.occasion && !pool.some((p) => p.occasions.includes(brief.occasion!)))
    return send({ kind: "unclear", reply: `${merchant.name} doesn't have pieces for ${brief.event ? EVENTS[brief.event].label : OCCASIONS[brief.occasion].label}. Here is what it does best.`, options: merchant.muse.occasions.map((o) => o.phrase) });
  tell("match", `Going through ${pool.length} pieces`);
  const result = buildOutfits(brief, pool, plan.options);
  tell("match", `Went through ${pool.length} pieces: ${result.pieces} suit this${brief.sizes ? " and are in stock in your sizes" : " and are in stock"}`, true);
  let built: Product[][] = result.outfits.filter((o) => validateOutfit(o, brief).length === 0).map((o) => o.items);
  // Nothing inside the budget: show the closest, said plainly to be over it.
  const over = !built.length && result.status === "limited" && result.nearest.length > 0;
  if (over) built = result.nearest.filter((o) => validateOutfit(o, { ...brief, budget: null }).length === 0).map((o) => o.items);

  // 4. A merchant-approved set that fits this brief leads, unless they are adjusting a look they already have.
  const adjusting = !!(plan.options.hold || plan.options.minTotal || plan.options.near);
  const edit = adjusting ? null : editForBrief(brief, edits);
  if (edit) {
    if (over) built = [];
    const items = editItems(edit);
    const key = [...edit.productIds].sort().join();
    built = [items, ...built.filter((l) => l.map((p) => p.id).sort().join() !== key)].slice(0, 3);
  }

  tell("build", `Compared ${result.compared.toLocaleString("en-IN")} ${result.compared === 1 ? "outfit" : "outfits"} and ${over && !edit ? "none are inside your budget, so these are the closest" : built.length ? `kept ${built.length}. Prices and stock checked` : "none fit"}`, true);

  // If the change made no difference, say that instead of presenting the same looks as new.
  const keyOf = (ls: string[][]) => ls.map((ids) => [...ids].sort().join("+")).sort().join("|");
  if (!exact && !seen && !over && looks.length && built.length && keyOf(built.map((l) => l.map((p) => p.id))) === keyOf(looks)) return already(brief);

  // 5. Words. Gemini writes them from the checked looks only; rules if that fails.
  let words = fallbackWords(built, brief);
  let opener: string | undefined;
  if (hasGeminiKey() && built.length && (meta.provider === "gemini" || exact)) {
    tell("write", "Writing your stylist's notes");
    try {
      const out = await writeLookWords(built, brief, merchant, message, whatChanged(plan.note));
      words = out.looks;
      opener = out.opener ?? undefined;
      if (out.usedAi.some(Boolean)) meta.notes = "gemini";
    } catch (e) {
      failed(e);
    }
  }

  if (steps.some((s) => s.id === "write")) tell("write", meta.notes === "gemini" ? "Wrote your stylist's notes" : "Used standard notes, because the AI was busy", true);

  const views: LookView[] = built.map((items, i) => ({
    ids: items.map((p) => p.id),
    ...words[i],
    ...(edit && i === 0 ? { title: edit.name, edit: { id: edit.id, name: edit.name, discountPct: edit.discountPct, price: editPrice(edit) } } : {}),
  }));
  if (edit) opener = `${merchant.name} has a set made for exactly this: ${edit.name}.`;

  const tooDear = over && !edit;
  let reply = [pictureLine, lookReply(brief, result, tooDear ? 0 : views.length, plan.note, merchant.name)].filter(Boolean).join(" ");
  if (tooDear) opener = undefined;
  if (brief.vibe && views.length && !plan.note.changed.length) reply += ` I read that as ${brief.vibe.replace(/[.\s]+$/, "").toLowerCase()}: the general feel, not a copy of anyone's look.`;
  if (profile && views.length) {
    const s = recommendSizes(profile, merchant.sizing);
    const known = built.flat().filter((p) => s[p.slot as keyof typeof s]);
    const all = known.every((p) => p.variants.some((v) => v.size === s[p.slot as keyof typeof s] && v.stock > 0));
    const gap = looks.length ? null : gapLine(profile, merchant.sizing);
    if (gap) reply += ` ${gap}`;
    if (known.length) reply += all ? ` Every piece is in stock in your sizes (${sizeLine(s, merchant.sizing).replaceAll(" · ", ", ")}).` : " One piece you're keeping is sold out in your size, so check it before you add it.";
  }
  // Nothing fits: offer the smallest budget that would, or let go of a rule.
  const floor = result.status === "limited" && result.limit === "budget" ? result.cheapestTotal : null;
  const wayOut = floor ? [`Stretch to ${inr(Math.ceil(floor / 500) * 500)}`, "Different looks"] : ["Different looks", "Make it more relaxed"];
  return send({ kind: "looks", reply, brief, looks: views, options: tooDear ? [...wayOut.slice(0, 1), "Make it more relaxed", "Different looks"] : views.length ? followUps(brief, built, merchant.muse.budgets[1]) : wayOut, opener, ...(seen ? { seen } : {}) });
}
