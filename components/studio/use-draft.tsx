"use client";
// Settings pages share one habit: change freely, then save once. Nothing reaches shoppers until it's saved.
import Link from "next/link";
import { useEffect, useState } from "react";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/merchants/settings";
import { useStudio } from "./context";
import { LINK, PRIMARY, SECONDARY } from "./ui";

export function useDraft(mine: (keyof Settings)[]) {
  const { settings, change } = useStudio();
  const [draft, setDraft] = useState<Partial<Settings> | null>(null);
  const [saved, setSaved] = useState(false);
  const d: Settings = { ...settings, ...draft };
  const picked = (s: Settings) => JSON.stringify(mine.map((k) => s[k]));
  const dirty = picked(d) !== picked(settings);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return {
    d,
    dirty,
    saved,
    custom: picked(settings) !== picked(DEFAULT_SETTINGS),
    set: (patch: Partial<Settings>) => {
      setDraft({ ...draft, ...patch });
      setSaved(false);
    },
    save: () => {
      change(draft ?? {});
      setDraft(null);
      setSaved(true);
    },
    undo: () => setDraft(null),
    reset: () => {
      change(Object.fromEntries(mine.map((k) => [k, DEFAULT_SETTINGS[k]])) as Partial<Settings>);
      setDraft(null);
      setSaved(false);
    },
  };
}
export type Draft = ReturnType<typeof useDraft>;

export function SaveBar({ draft: x, problem, onUndo }: { draft: Draft; problem?: string | null; onUndo?: () => void }) {
  const { at } = useStudio();
  return (
    <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-[#e3e6ec] bg-white px-4 py-3 sm:mx-0 sm:rounded-t-xl sm:border-x sm:px-6">
      <button type="button" onClick={x.save} disabled={!x.dirty || !!problem} className={PRIMARY}>
        Save and apply
      </button>
      {(x.dirty || problem) && (
        <button type="button" onClick={() => { x.undo(); onUndo?.(); }} className={SECONDARY}>
          Undo changes
        </button>
      )}
      {!x.dirty && !problem && x.custom && (
        <button type="button" onClick={() => { x.reset(); onUndo?.(); }} className={SECONDARY}>
          Back to starting settings
        </button>
      )}
      <p role="status" className="text-[13px] text-[#4b5563]">
        {problem ? problem : x.dirty ? "Not saved yet. Shoppers don't see this." : x.saved ? (
          <>
            Saved. Your store uses this now.{" "}
            <Link href={at("/")} className={LINK}>
              See it
            </Link>
          </>
        ) : x.custom ? "Running with your settings." : "Running with the starting settings."}
      </p>
    </div>
  );
}
