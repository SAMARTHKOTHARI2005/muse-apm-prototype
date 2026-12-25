"use client";
// The Muse conversation: a brief in the shopper's words, looks back, refine by talking or tapping.
import { useStore } from "@/components/shop/store-context";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useShop } from "@/components/shop/shop-provider";
import { getProduct } from "@/lib/catalogue";

import type { AiMeta, Brief, LookView, StyleReply } from "@/lib/types";
import { BriefChips } from "./brief-chips";
import { LookCard } from "./look-card";
import { MuseStart } from "./muse-start";
import { ProfileSetup } from "./profile-setup";
import { profileLine } from "@/lib/profile";
import { ArrowUpIcon } from "@/components/ui/icons";

type Reply = StyleReply & { ai: AiMeta };
type Turn = { id: number; role: "user"; text: string; quiet?: boolean } | { id: number; role: "muse"; reply: Reply; looks: LookView[] };

const STAGES = ["Reading your brief", "Pulling pieces from the collection", "Checking sizes, stock and prices", "Styling your looks"];

let nextId = 1;

export function MuseChat({ onTryOn }: { onTryOn: (look: LookView) => void }) {
  const { merchant, log, settings } = useStore();
  const shop = useShop();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  /** The look they last touched: "change the trousers" means the trousers in this one. */
  const [focus, setFocus] = useState(0);
  const pathname = usePathname();
  const viewing = pathname.includes("/product/") ? pathname.split("/product/")[1].toUpperCase() : null;
  const box = useRef<HTMLTextAreaElement>(null);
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

  useEffect(() => {
    if (!busy) return;
    const t = window.setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 900);
    return () => window.clearInterval(t);
  }, [busy]);

  async function send(text: string, opts: { rebuild?: Brief; quiet?: boolean; anchor?: string; complete?: boolean } = {}) {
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
          merchant: merchant.id,
          settings,
          message,
          previous: brief,
          shown: lastLooks?.looks.map((l) => l.ids) ?? [],
          focus,
          viewing,
          ...(opts.anchor ? { anchor: opts.anchor } : {}),
          ...(opts.complete ? { complete: true } : {}),
          edits: shop.edits,
          profile: shop.profile && { ...shop.profile, avatar: undefined }, // how the figure is drawn is nobody else's business
          ...(opts.rebuild ? { rebuild: true, brief: opts.rebuild } : {}),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const reply = (await res.json()) as Reply;
      if ("brief" in reply) setBrief(reply.brief);
      const looks = reply.kind === "looks" ? reply.looks : [];
      if (looks.length) setFocus(0);
      setTurns((t) => [...t, { id: nextId++, role: "muse", reply, looks }]);
      if (!opts.rebuild) log("brief", { text: message, occasion: "brief" in reply ? reply.brief.occasion : null, budget: "brief" in reply ? reply.brief.budget : null, ai: reply.ai.provider, start: turns.length === 0 });
      if (looks.length) log("looks_shown", { looks: looks.map((l) => l.ids), budget: "brief" in reply ? reply.brief.budget : null });
      const edit = looks.find((l) => l.edit)?.edit;
      if (edit) log("edit_shown", { editId: edit.id });
    } catch {
      setError("Muse couldn't reach the stylist service. Your brief is kept, so try again.");
    } finally {
      setBusy(false);
    }
  }

  // "Style this" on a product card opens Muse with a prompt ready to go.
  // Without a profile it waits: Muse asks who it is dressing first, then sends it.
  const ready = !!shop.profile && !shop.editingProfile;
  useEffect(() => {
    if (!ready) return;
    const prompt = shop.takePendingPrompt();
    if (!prompt) return;
    const t = window.setTimeout(() => void send(prompt.text, { anchor: prompt.anchor }), 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop.pendingPrompt, ready]);

  const updateLook = (turnId: number, index: number, look: LookView, swapped: { from: string; to: string }) => {
    setTurns((ts) => ts.map((t) => (t.id === turnId && t.role === "muse" ? { ...t, looks: t.looks.map((l, i) => (i === index ? look : l)) } : t)));
    log("swap", swapped);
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

  const addLook = (skus: string[], look: LookView) => {
    const refused = shop.add(skus);
    log("add_look", { ids: look.ids, editId: look.edit?.id ?? null, skus });
    setToast(refused.length ? "Some sizes just sold out and weren't added." : `Added ${skus.length} pieces to your bag.`);
    window.setTimeout(() => setToast(null), 3200);
  };

  if (shop.paused)
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <p className="font-display text-[30px]">Muse is taking a break.</p>
        <p className="mt-2 max-w-xs text-[14px] text-graphite">{merchant.name} has paused personal styling for now. The full collection is still here to browse.</p>
      </div>
    );

  if (!ready) return <ProfileSetup />;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {turns.length > 0 && shop.profile && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-2 text-[12px] sm:px-7">
          <span className="truncate text-stone">For {shop.profile.name || (shop.profile.forWhom === "me" ? "you" : "them")} · {profileLine(shop.profile, merchant.sizing)}</span>
          <span className="flex shrink-0 gap-3">
            <button type="button" onClick={shop.editProfile} className="text-clay underline-offset-4 hover:underline">
              Edit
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
              className="underline-offset-4 hover:underline disabled:opacity-40"
            >
              New brief
            </button>
          </span>
        </div>
      )}
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto px-5 pb-6 sm:px-7">
        {turns.length === 0 ? (
          <MuseStart onSend={(m) => void send(m, { complete: true })} />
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
                  active={turn === lastLooks}
                  focus={focus}
                  pinned={brief?.pinned ?? []}
                  currentBrief={brief}
                  onPin={togglePin}
                  onRefine={(i) => {
                    setFocus(i);
                    box.current?.focus();
                  }}
                  busy={busy}
                  onChip={(next, note) => send(note, { rebuild: next, quiet: true })}
                  onOption={(o) => send(o)}
                  onLook={(i, look, swapped) => updateLook(turn.id, i, look, swapped)}
                  onAdd={addLook}
                  onTryOn={(look) => {
                    log("try_on", { ids: look.ids });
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
        {lastLooks && lastLooks.looks.length > 1 && (
          <p className="mb-2 text-[12px] text-stone" aria-live="polite">
            Talking about look {focus + 1}: {lastLooks.looks[focus]?.title}
          </p>
        )}
        <div className="flex items-end gap-2 border border-line bg-white px-4 py-2 focus-within:border-ink">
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
            placeholder={turns.length ? "“Change the trousers”, “keep the shirt”, “more premium”…" : "Or say it your way: “cousin’s sangeet, kurta under ₹4,000”"}
            aria-label="Message Muse"
            className="max-h-32 min-h-[28px] flex-1 resize-none bg-transparent py-1.5 text-[15px] outline-none placeholder:text-stone/70"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send"
            className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-paper transition hover:bg-graphite disabled:opacity-30"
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
  onPin: (index: number, id: string) => void;
  onRefine: (index: number) => void;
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

      {brief && latest && reply.kind === "looks" && <BriefChips brief={currentBrief ?? brief} disabled={busy} onChange={onChip} />}

      {reply.kind === "looks" &&
        brief &&
        looks.map((look, i) => (
          <LookCard key={`${turn.id}-${i}`} look={look} index={i} brief={brief} onChange={(l, s) => onLook(i, l, s)} onAdd={onAdd} onTryOn={onTryOn} refine={active ? { selected: focus === i && looks.length > 1, pinned, onPin: (id) => onPin(i, id), onRefine: () => onRefine(i) } : undefined} />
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
    <p className="flex items-center gap-1.5 text-[12px] text-stone">
      <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-moss" : "bg-line"}`} aria-hidden />
      {live
        ? [ai.provider === "gemini" && "Request read by Gemini", ai.notes === "gemini" && "words by Gemini"].filter(Boolean).join(" · ")
        : ai.fallbackReason
          ? "Gemini is busy, so Muse used its built-in rules"
          : "Worked out by Muse's built-in rules"}
      {looks > 0 && " · pieces, prices and stock checked against the catalogue"}
      <span className="tabular-nums"> · {(ai.ms / 1000).toFixed(1)}s</span>
    </p>
  );
}

