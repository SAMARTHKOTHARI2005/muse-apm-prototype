"use client";
import { useStore } from "./store-context";
import { useLocal } from "@/lib/client/local-store";
import { lookKey } from "@/lib/feed";
import type { LookView, Occasion } from "@/lib/types";

export interface SavedLook {
  key: string;
  occasion: Occasion;
  heading: string;
  look: LookView;
}
const NONE: SavedLook[] = [];

/** Looks the shopper hearted, wherever they saw them. */
export function useSavedLooks() {
  const { keys, log } = useStore();
  const [saved, setSaved] = useLocal<SavedLook[]>(keys.saved, NONE);
  const find = (ids: string[]) => saved.find((s) => lookKey(s.look.ids) === lookKey(ids));
  return {
    saved,
    isSaved: (ids: string[]) => !!find(ids),
    toggle: (look: LookView, occasion: Occasion, heading: string) => {
      const now = find(look.ids);
      if (now) return setSaved(saved.filter((s) => s !== now));
      setSaved([{ key: `look:${lookKey(look.ids)}`, occasion, heading, look: { ids: look.ids, title: look.title, note: look.note } }, ...saved].slice(0, 40));
      log("look_saved", { ids: look.ids, occasion });
    },
  };
}
