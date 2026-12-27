"use client";
// The Muse conversation: a brief in the shopper's words, looks back, refine by talking or tapping.
import { MerchantNote } from "@/components/demo/merchant-note";
import { AssistantName } from "@/components/muse/assistant-name";
import { AssistantMark } from "@/components/muse/assistant-mark";
import { useStore } from "@/components/shop/store-context";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useShop } from "@/components/shop/shop-provider";
import { getProduct } from "@/lib/catalogue";

import { compareLooks } from "@/lib/compare";
import { readLocal, writeLocal } from "@/lib/client/local-store";
import type { AiMeta, Brief, LookView, MuseStep, PictureRead, StyleReply } from "@/lib/types";
import { BriefChips } from "./brief-chips";
import { CompareLooks } from "./compare-looks";
import { LookCard, type PieceChange } from "./look-card";
import { PictureSheet, SeenCard } from "./picture-sheet";
import { MuseStart } from "./muse-start";
import { ProfileSetup } from "./profile-setup";
import { profileLine, recommendSizes } from "@/lib/profile";
import { ArrowUpIcon, CameraIcon, CheckIcon } from "@/components/ui/icons";

type Reply = StyleReply & { ai: AiMeta };
type Turn = { id: number; role: "user"; text: string; quiet?: boolean; picture?: string } | { id: number; role: "muse"; reply: Reply; looks: LookView[] };

/** The server sends each step as it happens, one line each, then the reply. */
async function readReply(res: Response, onStep: (s: MuseStep) => void): Promise<Reply> {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  for (let rest = ""; ; ) {
    const { value, done } = await reader.read();
    rest += value ?? "";
    const lines = rest.split("\n");
    rest = lines.pop()!;
    for (const line of lines) {
      const data = JSON.parse(line) as { step?: MuseStep; reply?: Reply | { error: string } };
      if (data.step) onStep(data.step);
      if (data.reply) {
        if ("error" in data.reply) throw new Error(data.reply.error);
        return data.reply;
      }
    }
    if (done) throw new Error("The reply was cut short");
  }
}

let nextId = 1;

interface Conversation {
  turns: Turn[];
  brief: Brief | null;
  focus: number;
}
const KEEP_TURNS = 16;

/** The last conversation in this store, kept on this device. Looks with a piece the store no longer has are left out. */
function lastConversation(key: string): Conversation {
  const c = readLocal<Partial<Conversation> | null>(key, null);
  if (!c || !Array.isArray(c.turns)) return { turns: [], brief: null, focus: 0 };
  const turns = c.turns.flatMap((t): Turn[] => {
    if (t?.role === "user") return typeof t.text === "string" ? [{ ...t, id: nextId++ }] : [];
    if (t?.role !== "muse" || !t.reply || !Array.isArray(t.looks)) return [];
    return [{ ...t, id: nextId++, looks: t.looks.filter((l) => l.ids.length && l.ids.every((id) => getProduct(id))) }];
  });
  return { turns, brief: turns.length ? (c.brief ?? null) : null, focus: c.focus ?? 0 };
}

export function MuseChat({ onTryOn }: { onTryOn: (look: LookView) => void }) {
  const { merchant, log, settings, catalogue, keys, assistant } = useStore();
  const shop = useShop();
  const [start] = useState(() => lastConversation(keys.chat));
  const [turns, setTurns] = useState<Turn[]>(start.turns);
  const [brief, setBrief] = useState<Brief | null>(start.brief);
  const [picturing, setPicturing] = useState(false);
  const [retry, setRetry] = useState<(() => void) | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<MuseStep[]>([]);
  const [toast, setToast] = useState<{ text: string; ids: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  /** The look they last touched: "change the trousers" means the trousers in this one. */
  const [focus, setFocus] = useState(start.focus);
  useEffect(() => {
    writeLocal(keys.chat, turns.length ? { turns: turns.slice(-KEEP_TURNS).map((t) => (t.role === "user" ? { ...t, picture: undefined } : t)), brief, focus } : null);
  }, [keys.chat, turns, brief, focus]);
  const pathname = usePathname();
  const viewing = pathname.includes("/product/") ? pathname.split("/product/")[1].toUpperCase() : null;
  const box = useRef<HTMLTextAreaElement>(null);
  const clearing = useRef(0);
  const lastMuse = [...turns].reverse().find((t) => t.role === "muse") as Extract<Turn, { role: "muse" }> | undefined;

  // An answer or a question doesn't take the looks away, so keep pointing at the last ones shown.
  const lastLooks = [...turns].reverse().find((t) => t.role === "muse" && t.looks.length > 0) as Extract<Turn, { role: "muse" }> | undefined;

  // The figure beside the conversation wears the look being discussed.
  const discussed = lastLooks?.looks[focus]?.ids;
  const wear = shop.setWearing;
  useEffect(() => {
    wear(discussed ?? []);
  }, [discussed, wear]);

  // New looks: bring the top of Muse's answer into view, not the bottom of the last card.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const all = el.querySelectorAll<HTMLElement>("[data-turn]");
    const last = all[all.length - 1];
    if (!last) el.scrollTo({ top: 0 }); // the opening questions start at the top
    else if (!busy && last.dataset.turn === "muse") el.scrollTo({ top: last.offsetTop - 16, behavior: "smooth" });
    else el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [turns.length, busy]);

  const { setThinking } = shop;
  useEffect(() => setThinking(busy), [busy, setThinking]);

  async function send(text: string, opts: { rebuild?: Brief; quiet?: boolean; anchor?: string; complete?: boolean; seen?: PictureRead; picture?: string; again?: boolean } = {}) {
    const message = text.trim();
    if (!message || busy) return;
    setError(null);
    setInput("");
    setRetry(null);
    if (!opts.again) setTurns((t) => [...t, { id: nextId++, role: "user", text: message, quiet: opts.quiet, picture: opts.picture }]);
    setSteps([]);
    setBusy(true);
    try {
      const res = await fetch("/api/muse", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/x-ndjson" },
        body: JSON.stringify({
          merchant: merchant.id,
          settings,
          catalogue,
          message,
          ...(opts.seen ? { picture: opts.seen } : {}),
          previous: brief,
          shown: lastLooks?.looks.map((l) => l.ids) ?? [],
          focus,
          viewing,
          ...(opts.anchor ? { anchor: opts.anchor } : {}),
          ...(opts.complete ? { complete: true } : {}),
          edits: shop.edits,
          profile: shop.styling && { ...shop.styling, avatar: undefined, weightKg: null, name: "" }, // how the figure is drawn, and who they are, is nobody else's business
          ...(opts.rebuild ? { rebuild: true, brief: opts.rebuild } : {}),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const reply = await readReply(res, (step) => setSteps((all) => (all.some((x) => x.id === step.id) ? all.map((x) => (x.id === step.id ? step : x)) : [...all, step])));
      if ("brief" in reply) setBrief(reply.brief);
      const looks = reply.kind === "looks" ? reply.looks : [];
      if (looks.length) setFocus(0);
      setTurns((t) => [...t, { id: nextId++, role: "muse", reply, looks }]);
      if (!opts.rebuild) log("brief", { text: message, occasion: "brief" in reply ? reply.brief.occasion : null, budget: "brief" in reply ? reply.brief.budget : null, ai: reply.ai.provider, start: turns.length === 0, styles: "brief" in reply ? reply.brief.styles : [], colours: "brief" in reply ? (reply.brief.likeColours ?? []) : [], avoid: "brief" in reply ? reply.brief.avoidColours : [] });
      if (looks.length) log("looks_shown", { looks: looks.map((l) => l.ids), budget: "brief" in reply ? reply.brief.budget : null });
      const edit = looks.find((l) => l.edit)?.edit;
      if (edit) log("edit_shown", { editId: edit.id });
    } catch {
      setError(`${assistant} couldn't be reached. What you've said so far is kept.`);
      setRetry(() => () => void send(message, { ...opts, again: true }));
    } finally {
      setBusy(false);
    }
  }

  // "Style this" on a product card opens Muse with a prompt ready to go.
  const ready = !shop.editingProfile;
  // It is taken only at the moment it is sent: taking it re-runs this effect, which would cancel the send.
  useEffect(() => {
    const prompt = shop.pendingPrompt;
    if (!ready || busy || !prompt) return;
    const t = window.setTimeout(() => {
      shop.takePendingPrompt();
      void send(prompt.text, { anchor: prompt.anchor });
    }, 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop.pendingPrompt, ready, busy]);

  const updateLook = (turnId: number, index: number, look: LookView, change: PieceChange) => {
    setTurns((ts) => ts.map((t) => (t.id === turnId && t.role === "muse" ? { ...t, looks: t.looks.map((l, i) => (i === index ? look : l)) } : t)));
    // A piece they took out or swapped away is no longer one to keep.
    if (brief?.pinned?.includes(change.from) && change.to !== change.from) setBrief({ ...brief, pinned: brief.pinned.filter((x) => x !== change.from) });
    setFocus(index);
  };

  /** Pinned pieces stay in every look until they let go of them. */
  const togglePin = (index: number, id: string) => {
    if (!brief) return;
    const slot = getProduct(id)?.slot;
    const pinned = brief.pinned ?? [];
    const next = pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned.filter((x) => getProduct(x)?.slot !== slot), id];
    setBrief({ ...brief, pinned: next });
    setFocus(index);
  };

  /** Side by side, worked out here from the looks as they now stand. */
  const compare = () => {
    if (!lastLooks || !brief) return;
    const why = compareLooks(lastLooks.looks, brief)?.why;
    if (!why) return;
    log("compared", { looks: lastLooks.looks.map((l) => l.ids) });
    setTurns((t) => [...t, { id: nextId++, role: "user", text: "Compare these looks", quiet: true }, { id: nextId++, role: "muse", looks: [], reply: { kind: "answer", reply: why, brief, compare: true, options: ["Change the trousers", "Something cheaper", "Different looks"], ai: { provider: "rules", notes: "rules", ms: 0 } } }]);
  };
  const goWith = (index: number) => {
    setFocus(index);
    scroller.current?.querySelector(`[data-look="${lastLooks?.id}-${index}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const noSizes = !shop.profile || !Object.keys(recommendSizes(shop.profile, merchant.sizing)).length;

  const addLook = (skus: string[], look: LookView) => {
    const refused = shop.add(skus);
    log("add_look", { ids: look.ids, editId: look.edit?.id ?? null, skus });
    setToast({ text: refused.length ? "Some sizes just sold out and weren't added." : `Added ${skus.length} pieces.`, ids: refused.length ? [] : look.ids });
    window.clearTimeout(clearing.current);
    clearing.current = window.setTimeout(() => setToast(null), 8000);
  };

  if (shop.paused)
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <p className="font-display text-[30px]">{assistant} is taking a break.</p>
        <p className="mt-2 max-w-xs text-[14px] text-graphite">{merchant.name} has paused personal styling for now. The full collection is still here to browse.</p>
      </div>
    );

  if (!ready) return <ProfileSetup />;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {picturing && (
        <PictureSheet
          onClose={() => setPicturing(false)}
          onRead={(seen, picture, kind) => {
            setPicturing(false);
            log("image_read", { by: seen.by, garments: seen.garments.map((g) => g.garment), colours: seen.palette });
            void send(kind === "An outfit I own" ? "Find me something like this outfit I own" : "Find me pieces like this", { seen, picture });
          }}
        />
      )}
      {turns.length > 0 && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-2 text-[12px] sm:px-7">
          <span className="truncate text-stone">{shop.profile ? `For ${shop.profile.name || (shop.profile.forWhom === "me" ? "you" : "them")} · ${profileLine(shop.profile, merchant.sizing)}` : "No sizes yet, so I show everything in stock"}</span>
          <span className="flex shrink-0 gap-3">
            <button type="button" onClick={() => shop.editProfile("sizes")} className="min-h-8 text-clay underline-offset-4 hover:underline">
              {noSizes ? "Add my sizes" : "Edit"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setTurns([]);
                setBrief(null);
                setFocus(0);
                setError(null);
              }}
              className="min-h-8 underline-offset-4 hover:underline disabled:opacity-40"
            >
              Start over
            </button>
          </span>
        </div>
      )}
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto px-5 pb-6 sm:px-7">
        {turns.length === 0 ? (
          <MuseStart onSend={(m, complete) => void send(m, { complete })} onPicture={() => setPicturing(true)} />
        ) : (
          <div className="space-y-6 pt-6">
            {turns.map((turn) =>
              turn.role === "user" ? (
                <div key={turn.id} data-turn="user" className="flex flex-col items-end gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- held in this page only */}
                  {turn.picture && <img src={turn.picture} alt="The picture you shared" className="h-40 w-32 rounded-2xl object-cover" />}
                  <p
                    className={
                      turn.quiet
                        ? "text-[12px] text-stone"
                        : "max-w-[85%] rounded-[18px] rounded-br-[4px] bg-ink px-4 py-2.5 text-[14px] leading-relaxed text-paper"
                    }
                  >
                    {turn.text}
                  </p>
                </div>
              ) : (
                <MuseTurn
                  key={turn.id}
                  turn={turn}
                  latest={turn === lastMuse}
                  active={turn === lastLooks}
                  focus={focus}
                  pinned={brief?.pinned ?? []}
                  currentBrief={brief}
                  onCompare={compare}
                  onGoWith={goWith}
                  comparing={lastLooks?.looks ?? []}
                  onAddSizes={noSizes ? () => shop.editProfile("sizes") : undefined}
                  onPin={togglePin}
                  onRefine={(i) => {
                    setFocus(i);
                    box.current?.focus();
                  }}
                  busy={busy}
                  onChip={(next, note) => send(note, { rebuild: next, quiet: true })}
                  onOption={(o) => send(o)}
                  onLook={(i, look, change) => updateLook(turn.id, i, look, change)}
                  onAdd={addLook}
                  onTryOn={(look) => {
                    log("try_on", { ids: look.ids });
                    onTryOn(look);
                  }}
                />
              ),
            )}
            {busy && (
              <div className="animate-fade rounded-2xl bg-linen p-4" role="status" aria-live="polite">
                <Steps steps={steps.length ? steps : [{ id: "read", text: "Reading your message", done: false }]} />
              </div>
            )}
            {error && (
              <p role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-l-2 border-alert pl-3 text-[14px] text-alert">
                {error}
                {retry && <button type="button" onClick={retry} className="min-h-9 font-medium underline underline-offset-4">Try again</button>}
              </p>
            )}
          </div>
        )}
      </div>

      {toast && (
        <div className="animate-rise mx-5 mb-2 on-dark flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-night px-4 py-3 text-[14px] text-paper sm:mx-7" role="status">
          <span className="mr-auto">{toast.text}</span>
          {toast.ids.length > 0 && settings.tryOn && (
            <button type="button" onClick={() => shop.showBagOnFigure(toast.ids)} className="flex min-h-10 items-center gap-2 bg-paper px-3.5 text-[13px] font-medium text-ink">
              <AssistantMark size={18} /> See it on my figure
            </button>
          )}
          <button type="button" onClick={shop.openBag} className="min-h-10 text-[13px] underline underline-offset-4">
            View bag
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="border-t border-line bg-paper px-5 py-4 sm:px-7"
      >
        {lastLooks && lastLooks.looks.length > 1 && (
          <p className="mb-2 text-[12px] text-stone" aria-live="polite">
            Talking about look {focus + 1}: {lastLooks.looks[focus]?.title}
          </p>
        )}
        <div className={`flex items-end gap-2 rounded-2xl border border-edge bg-white py-2 pr-2 focus-within:border-clay ${settings.uploads ? "pl-1.5" : "pl-4"}`}>
          {settings.uploads && (
            <button type="button" disabled={busy} onClick={() => setPicturing(true)} aria-label="Show a picture" title="Show a picture" className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center text-graphite hover:bg-linen disabled:opacity-40">
              <CameraIcon size={20} />
            </button>
          )}
          <textarea
            ref={box}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            maxLength={500}
            placeholder={turns.length ? "Ask for any change" : "Where are you going?"}
            aria-label={`Message ${assistant}`}
            className="max-h-32 min-h-[28px] flex-1 resize-none bg-transparent py-1.5 text-[16px] outline-none placeholder:text-stone/70"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send"
            className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-clay text-white transition hover:bg-ink disabled:opacity-30"
          >
            <ArrowUpIcon size={18} />
          </button>
        </div>
      </form>
    </div>
  );
}

function MuseTurn({
  turn,
  latest,
  active,
  focus,
  pinned,
  currentBrief,
  comparing,
  onCompare,
  onGoWith,
  onAddSizes,
  onPin,
  onRefine,
  busy,
  onChip,
  onOption,
  onLook,
  onAdd,
  onTryOn,
}: {
  turn: Extract<Turn, { role: "muse" }>;
  latest: boolean;
  /** These are the looks a follow-up will act on. */
  active: boolean;
  focus: number;
  pinned: string[];
  currentBrief: Brief | null;
  comparing: LookView[];
  onCompare: () => void;
  onGoWith: (index: number) => void;
  /** Present when we have no size for them yet. */
  onAddSizes?: () => void;
  onPin: (index: number, id: string) => void;
  onRefine: (index: number) => void;
  busy: boolean;
  onChip: (next: Brief, note: string) => void;
  onOption: (o: string) => void;
  onLook: (index: number, look: LookView, change: PieceChange) => void;
  onAdd: (skus: string[], look: LookView) => void;
  onTryOn: (look: LookView) => void;
}) {
  const { reply, looks } = turn;
  const brief = "brief" in reply ? reply.brief : null;
  const compared = reply.kind === "answer" && reply.compare && latest ? compareLooks(comparing, reply.brief) : null;
  return (
    <section data-turn="muse" className="animate-fade space-y-4">
      <div>
        {reply.kind === "looks" && reply.opener && <p className="font-display text-[24px] leading-snug">{reply.opener}</p>}
        <p className={reply.kind === "looks" && reply.opener ? "mt-1 text-[14px] text-graphite" : "font-display text-[24px] leading-snug"}>
          {reply.reply}
        </p>
      </div>

      {reply.kind === "looks" && reply.seen && <SeenCard seen={reply.seen} />}
      {compared && <CompareLooks data={compared} onPick={onGoWith} />}
      {brief && latest && reply.kind === "looks" && <BriefChips brief={currentBrief ?? brief} disabled={busy} onChange={onChip} />}

      {brief && latest && reply.kind === "looks" && <MerchantNote brief={brief} looks={looks} />}

      {reply.kind === "looks" &&
        brief &&
        looks.map((look, i) => (
          <div key={`${turn.id}-${i}`} data-look={`${turn.id}-${i}`} className="scroll-mt-4">
          <LookCard look={look} index={i} brief={brief} onChange={(l, s) => onLook(i, l, s)} onAdd={onAdd} onTryOn={onTryOn} refine={active ? { selected: focus === i && looks.length > 1, pinned, onPin: (id) => onPin(i, id), onRefine: () => onRefine(i) } : undefined} />
          </div>
        ))}

      {active && looks.length > 1 && (
        <button type="button" disabled={busy} onClick={onCompare} className="min-h-12 w-full border border-ink bg-white text-[14px] font-medium transition hover:bg-ink hover:text-paper disabled:opacity-40">
          Compare these looks
        </button>
      )}
      {latest && looks.length > 0 && onAddSizes && (
        <p className="flex items-center justify-between gap-4 rounded-2xl bg-linen px-4 py-3 text-[14px]">
          What size do you usually wear? Then I&apos;ll only show pieces in stock for you.
          <button type="button" onClick={onAddSizes} className="min-h-10 shrink-0 text-[13px] font-medium text-clay underline underline-offset-4">Add my sizes</button>
        </p>
      )}

      {latest && reply.options.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {reply.options.map((o) => (
            <button
              key={o}
              type="button"
              disabled={busy}
              onClick={() => onOption(o)}
              className="min-h-10 rounded-full border border-ink/80 px-4 text-[13px] transition hover:bg-ink hover:text-paper disabled:opacity-40"
            >
              {o}
            </button>
          ))}
        </div>
      )}

      {reply.ai.steps && <AiNote ai={reply.ai} looks={looks.length} />}
    </section>
  );
}

function Steps({ steps }: { steps: MuseStep[] }) {
  return (
    <ol className="space-y-2.5 text-[14px]">
      {steps.map((s) => (
        <li key={s.id} className={`animate-fade flex items-start gap-2.5 ${s.done ? "text-graphite" : "text-ink"}`}>
          {s.done ? <span className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-clay text-white"><CheckIcon size={12} /></span> : <AssistantMark size={18} busy className="mt-0.5" />}
          <span className="first-letter:uppercase">{s.text}</span>
        </li>
      ))}
    </ol>
  );
}

/** What Muse actually did for this answer, and which parts were AI. */
function AiNote({ ai, looks }: { ai: AiMeta; looks: number }) {
  const who = [ai.provider === "gemini" && "Request read by Gemini", ai.notes === "gemini" && "words by Gemini"].filter(Boolean).join(", ");
  return (
    <details className="group text-[13px] text-stone">
      <summary className="inline-flex min-h-9 items-center gap-2 rounded-full border border-line bg-white px-3 text-graphite hover:border-clay">
        <AssistantMark size={16} /> How <AssistantName /> worked this out <span className="tabular-nums text-stone">{(ai.ms / 1000).toFixed(1)}s</span>
      </summary>
      <div className="mt-2 rounded-2xl bg-linen p-4">
        {ai.steps && <Steps steps={ai.steps} />}
        <p className="mt-3 leading-relaxed">
          {who ? `${who}. ` : ai.fallbackReason ? "Gemini is busy, so the built-in rules did this. " : "Worked out by the built-in rules. "}
          {looks > 0 && "Pieces, prices, sizes and stock always come from the catalogue, never from the AI."}
        </p>
      </div>
    </details>
  );
}
