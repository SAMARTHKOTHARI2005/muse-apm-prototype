"use client";
// The Muse conversation: a brief in the shopper's words, looks back, refine by talking or tapping.
import { useEffect, useRef, useState } from "react";
import { useShop } from "@/components/shop/shop-provider";
import { logEvent } from "@/lib/client/local-store";
import type { AiMeta, Brief, LookView, StyleReply } from "@/lib/types";
import { BriefChips } from "./brief-chips";
import { LookCard } from "./look-card";

type Reply = StyleReply & { ai: AiMeta };
type Turn = { id: number; role: "user"; text: string; quiet?: boolean } | { id: number; role: "muse"; reply: Reply; looks: LookView[] };

const EXAMPLES = [
  "A friend's engagement next week. Classy but not too formal, under ₹5,000.",
  "Office presentation on Monday. Sharp, but I hate looking stiff.",
  "Something for a sangeet. I like ivory and sage.",
  "What goes with my white sneakers for a dinner date?",
];

const STAGES = ["Reading your brief", "Pulling pieces from the collection", "Checking sizes, stock and prices", "Styling your looks"];

let nextId = 1;

export function MuseChat({ onTryOn }: { onTryOn: (look: LookView) => void }) {
  const shop = useShop();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const lastMuse = [...turns].reverse().find((t) => t.role === "muse") as Extract<Turn, { role: "muse" }> | undefined;

  // New looks: bring the top of Muse's answer into view, not the bottom of the last card.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const all = el.querySelectorAll<HTMLElement>("[data-turn]");
    const last = all[all.length - 1];
    if (!busy && last?.dataset.turn === "muse") el.scrollTo({ top: last.offsetTop - 16, behavior: "smooth" });
    else el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [turns.length, busy]);

  useEffect(() => {
    if (!busy) return;
    const t = window.setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 900);
    return () => window.clearInterval(t);
  }, [busy]);

  async function send(text: string, opts: { rebuild?: Brief; quiet?: boolean } = {}) {
    const message = text.trim();
    if (!message || busy) return;
    setError(null);
    setInput("");
    setTurns((t) => [...t, { id: nextId++, role: "user", text: message, quiet: opts.quiet }]);
    setStage(0);
    setBusy(true);
    try {
      const res = await fetch("/api/muse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message,
          previous: brief,
          shown: lastMuse?.looks.map((l) => l.ids) ?? [],
          edits: shop.edits,
          ...(opts.rebuild ? { rebuild: true, brief: opts.rebuild } : {}),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const reply = (await res.json()) as Reply;
      if ("brief" in reply) setBrief(reply.brief);
      const looks = reply.kind === "looks" ? reply.looks : [];
      setTurns((t) => [...t, { id: nextId++, role: "muse", reply, looks }]);
      if (!opts.rebuild) logEvent("brief", { text: message, occasion: "brief" in reply ? reply.brief.occasion : null, budget: "brief" in reply ? reply.brief.budget : null, ai: reply.ai.provider });
      if (looks.length) logEvent("looks_shown", { looks: looks.map((l) => l.ids), budget: "brief" in reply ? reply.brief.budget : null });
      const edit = looks.find((l) => l.edit)?.edit;
      if (edit) logEvent("edit_shown", { editId: edit.id });
    } catch {
      setError("Muse couldn't reach the stylist service. Your brief is kept, so try again.");
    } finally {
      setBusy(false);
    }
  }

  // "Style this" on a product card opens Muse with a prompt ready to go.
  useEffect(() => {
    const prompt = shop.takePendingPrompt();
    if (!prompt) return;
    const t = window.setTimeout(() => void send(prompt), 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop.pendingPrompt]);

  const updateLook = (turnId: number, index: number, look: LookView, swapped: { from: string; to: string }) => {
    setTurns((ts) => ts.map((t) => (t.id === turnId && t.role === "muse" ? { ...t, looks: t.looks.map((l, i) => (i === index ? look : l)) } : t)));
    logEvent("swap", swapped);
  };

  const addLook = (skus: string[], look: LookView) => {
    const refused = shop.add(skus);
    logEvent("add_look", { ids: look.ids, editId: look.edit?.id ?? null, skus });
    setToast(refused.length ? "Some sizes just sold out and weren't added." : `Added ${skus.length} pieces to your bag.`);
    window.setTimeout(() => setToast(null), 3200);
  };

  if (shop.paused)
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <p className="font-display text-[30px]">Muse is taking a break.</p>
        <p className="mt-2 max-w-xs text-[14px] text-graphite">Urban Theory has paused personal styling for now. The full collection is still here to browse.</p>
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto px-5 pb-6 sm:px-7">
        {turns.length === 0 ? (
          <div className="animate-fade pt-8">
            <p className="eyebrow text-clay">Personal styling</p>
            <h3 className="mt-3 font-display text-[44px] leading-[1.02]">What are we dressing for?</h3>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-graphite">
              Tell me the occasion, how you like to dress and what you want to spend. I&apos;ll put together complete looks from Urban
              Theory&apos;s collection.
            </p>
            <div className="mt-7 grid gap-2">
              {EXAMPLES.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => send(e)}
                  className="group flex items-center justify-between gap-4 border border-line bg-white/60 px-4 py-3.5 text-left text-[14px] leading-snug transition hover:border-ink hover:bg-white"
                >
                  <span>“{e}”</span>
                  <span aria-hidden className="text-stone transition group-hover:translate-x-0.5 group-hover:text-ink">
                    →
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-6 text-[12px] leading-relaxed text-stone">
              Muse only suggests pieces Urban Theory has in stock. Prices, sizes and totals come straight from the catalogue.
            </p>
          </div>
        ) : (
          <div className="space-y-6 pt-6">
            {turns.map((turn) =>
              turn.role === "user" ? (
                <div key={turn.id} data-turn="user" className="flex justify-end">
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
                  busy={busy}
                  onChip={(next, note) => send(note, { rebuild: next, quiet: true })}
                  onOption={(o) => send(o)}
                  onLook={(i, look, swapped) => updateLook(turn.id, i, look, swapped)}
                  onAdd={addLook}
                  onTryOn={(look) => {
                    logEvent("try_on", { ids: look.ids });
                    onTryOn(look);
                  }}
                />
              ),
            )}
            {busy && (
              <div className="flex items-center gap-3 text-[14px] text-stone" role="status" aria-live="polite">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-clay opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-clay" />
                </span>
                {STAGES[stage]}…
              </div>
            )}
            {error && <p className="border-l-2 border-alert pl-3 text-[14px] text-alert">{error}</p>}
          </div>
        )}
      </div>

      {toast && (
        <div className="animate-rise mx-5 mb-2 flex items-center justify-between bg-moss px-4 py-3 text-[14px] text-paper sm:mx-7" role="status">
          {toast}
          <button type="button" onClick={shop.openBag} className="underline underline-offset-4">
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
        <div className="flex items-end gap-2 border border-line bg-white px-4 py-2 focus-within:border-ink">
          <textarea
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
            placeholder={turns.length ? "Refine: “more relaxed”, “swap the shoes”, “no black”…" : "Describe the occasion, your style and budget…"}
            aria-label="Message Muse"
            className="max-h-32 min-h-[28px] flex-1 resize-none bg-transparent py-1.5 text-[15px] outline-none placeholder:text-stone/70"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send"
            className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-paper transition hover:bg-graphite disabled:opacity-30"
          >
            ↑
          </button>
        </div>
      </form>
    </div>
  );
}

function MuseTurn({
  turn,
  latest,
  busy,
  onChip,
  onOption,
  onLook,
  onAdd,
  onTryOn,
}: {
  turn: Extract<Turn, { role: "muse" }>;
  latest: boolean;
  busy: boolean;
  onChip: (next: Brief, note: string) => void;
  onOption: (o: string) => void;
  onLook: (index: number, look: LookView, swapped: { from: string; to: string }) => void;
  onAdd: (skus: string[], look: LookView) => void;
  onTryOn: (look: LookView) => void;
}) {
  const { reply, looks } = turn;
  const brief = "brief" in reply ? reply.brief : null;
  return (
    <section data-turn="muse" className="animate-fade space-y-4">
      <div>
        {reply.kind === "looks" && reply.opener && <p className="font-display text-[24px] leading-snug">{reply.opener}</p>}
        <p className={reply.kind === "looks" && reply.opener ? "mt-1 text-[14px] text-graphite" : "font-display text-[24px] leading-snug"}>
          {reply.reply}
        </p>
      </div>

      {brief && latest && reply.kind === "looks" && <BriefChips brief={brief} disabled={busy} onChange={onChip} />}

      {reply.kind === "looks" &&
        brief &&
        looks.map((look, i) => (
          <LookCard key={`${turn.id}-${i}`} look={look} index={i} brief={brief} onChange={(l, s) => onLook(i, l, s)} onAdd={onAdd} onTryOn={onTryOn} />
        ))}

      {latest && reply.options.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {reply.options.map((o) => (
            <button
              key={o}
              type="button"
              disabled={busy}
              onClick={() => onOption(o)}
              className="rounded-full border border-ink/80 px-3.5 py-1.5 text-[13px] transition hover:bg-ink hover:text-paper disabled:opacity-40"
            >
              {o}
            </button>
          ))}
        </div>
      )}

      <AiNote ai={reply.ai} looks={looks.length} />
    </section>
  );
}

function AiNote({ ai, looks }: { ai: AiMeta; looks: number }) {
  const live = ai.provider === "gemini" || ai.notes === "gemini";
  return (
    <p className="flex items-center gap-1.5 text-[11px] text-stone">
      <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-moss" : "bg-line"}`} aria-hidden />
      {live
        ? `Brief read by Gemini${ai.notes === "gemini" ? " · words by Gemini" : ""}`
        : "Basic mode: AI unavailable, keyword matching used"}
      {looks > 0 && " · pieces, prices and stock checked against the catalogue"}
      <span className="tabular-nums"> · {(ai.ms / 1000).toFixed(1)}s</span>
    </p>
  );
}

