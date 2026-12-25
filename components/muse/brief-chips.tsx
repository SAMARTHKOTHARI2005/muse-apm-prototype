"use client";
// The brief as Muse understood it. Visible, so the shopper can see what the AI read, and editable in one tap.
import { useState } from "react";
import { getProduct } from "@/lib/catalogue";
import { inr } from "@/lib/explain";
import type { EventId } from "@/lib/events";
import { styleLabel } from "@/lib/styles";
import type { Brief, Occasion, Slot } from "@/lib/types";
import { CloseIcon } from "@/components/ui/icons";

const EVENT_LABEL: Record<EventId, string> = { offsite: "Office offsite", "client-dinner": "Client dinner", interview: "Interview", presentation: "Presentation", trip: "Trip", airport: "Travel day", brunch: "Brunch", college: "College", party: "Party" };
const OCCASION_LABEL: Record<Occasion, string> = {
  engagement: "Engagement",
  festive: "Festive",
  office: "Office",
  date: "Evening out",
  casual: "Off-duty",
};
const FORMALITY = ["", "Lounge", "Relaxed", "Smart-casual", "Dressed up", "Formal"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface Chip {
  key: string;
  label: string;
  remove?: () => Brief;
}

function chipsFor(b: Brief): Chip[] {
  const chips: Chip[] = [];
  if (b.occasion) chips.push({ key: "occasion", label: b.event ? EVENT_LABEL[b.event] : OCCASION_LABEL[b.occasion], remove: () => { const next: Brief = { ...b, occasion: null }; delete next.event; return next; } });
  chips.push({ key: "formality", label: b.notFormal ? `${FORMALITY[b.formality]}, not too formal` : FORMALITY[b.formality] });
  if (b.direction)
    chips.push({ key: "direction", label: cap(b.direction), remove: () => { const next = { ...b }; delete next.direction; return next; } });
  for (const id of b.pinned ?? [])
    chips.push({ key: `pin-${id}`, label: `Keeping: ${getProduct(id)?.name ?? id}`, remove: () => ({ ...b, pinned: b.pinned!.filter((x) => x !== id) }) });
  for (const f of b.fabrics ?? []) chips.push({ key: `cloth-${f}`, label: cap(f), remove: () => ({ ...b, fabrics: b.fabrics!.filter((x) => x !== f) }) });
  if (b.goal === "taller") chips.push({ key: "goal", label: "Looks taller", remove: () => { const next = { ...b }; delete next.goal; return next; } });
  if (b.vibe) chips.push({ key: "vibe", label: cap(b.vibe), remove: () => { const next = { ...b }; delete next.vibe; return next; } });
  for (const s of b.styles.filter((x) => !(x === "festive" && b.direction)).filter((x) => !(b.occasion && OCCASION_LABEL[b.occasion].toLowerCase() === x))) chips.push({ key: `style-${s}`, label: styleLabel(s), remove: () => ({ ...b, styles: b.styles.filter((x) => x !== s) }) });
  for (const [slot, kind] of Object.entries(b.kinds ?? {})) {
    const colours = b.kindColours?.[slot as Slot];
    chips.push({
      key: `kind-${slot}`,
      label: cap(`${colours?.length ? `${colours.join("/")} ` : ""}${kind}`),
      remove: () => {
        const kinds = { ...b.kinds };
        const kindColours = { ...b.kindColours };
        delete kinds[slot as Slot];
        delete kindColours[slot as Slot];
        return { ...b, kinds, kindColours };
      },
    });
  }
  if (b.owned)
    chips.push({
      key: "owned",
      label: `With your ${b.owned.colour ? `${b.owned.colour} ` : ""}${b.owned.garment}`,
      remove: () => {
        const next = { ...b };
        delete next.owned;
        delete next.slots;
        return next;
      },
    });
  for (const c of b.likeColours ?? []) chips.push({ key: `like-${c}`, label: `Likes ${c}`, remove: () => ({ ...b, likeColours: b.likeColours!.filter((x) => x !== c) }) });
  for (const c of b.avoidColours) chips.push({ key: `avoid-${c}`, label: `No ${c}`, remove: () => ({ ...b, avoidColours: b.avoidColours.filter((x) => x !== c) }) });
  return chips;
}

export function BriefChips({ brief, disabled, onChange }: { brief: Brief; disabled?: boolean; onChange: (next: Brief, note: string) => void }) {
  const [editingBudget, setEditingBudget] = useState(false);
  const [budget, setBudget] = useState(String(brief.budget ?? ""));

  const saveBudget = () => {
    setEditingBudget(false);
    const n = Math.round(Number(budget.replace(/[^\d]/g, "")));
    const next = n >= 300 ? n : null;
    if (next !== brief.budget) onChange({ ...brief, budget: next }, next ? `Budget changed to ${inr(next)}` : "Budget removed");
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="What Muse understood">
      {editingBudget ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveBudget();
          }}
          className="flex items-center rounded-full border border-ink bg-white pl-3 text-[13px]"
        >
          <span className="text-stone">Under ₹</span>
          <input
            autoFocus
            inputMode="numeric"
            aria-label="Budget in rupees"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            onBlur={saveBudget}
            className="w-20 bg-transparent py-1.5 outline-none"
          />
        </form>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setBudget(String(brief.budget ?? ""));
            setEditingBudget(true);
          }}
          className="min-h-10 rounded-full border border-edge bg-white px-3.5 text-[13px] font-medium transition hover:border-ink disabled:opacity-50"
        >
          {brief.budget ? `Under ${inr(brief.budget)}` : "Add a budget"} <span aria-hidden className="text-stone">✎</span>
        </button>
      )}
      {chipsFor(brief).map((chip) => (
        <span key={chip.key} className="inline-flex items-center gap-1 rounded-full border border-line bg-white/70 py-1.5 pl-3 pr-2 text-[13px]">
          {chip.label}
          {chip.remove ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(chip.remove!(), `Removed “${chip.label}”`)}
              aria-label={`Remove ${chip.label}`}
              className="-my-2 -mr-2 flex h-8 w-8 items-center justify-center rounded-full text-stone transition hover:bg-sand hover:text-ink disabled:opacity-50"
            >
              <CloseIcon size={14} />
            </button>
          ) : (
            <span className="w-1" />
          )}
        </span>
      ))}
    </div>
  );
}
