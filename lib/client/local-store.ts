"use client";
// Tiny browser store. Values live in localStorage so the storefront and Muse Studio,
// open in two tabs, see each other's changes (the "storage" event syncs them).
import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = () => fn();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

function read<T>(key: string, fallback: T): T {
  const raw = window.localStorage.getItem(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value: T = fallback;
  try {
    if (raw !== null) value = JSON.parse(raw) as T;
  } catch {
    /* corrupt value: use the fallback */
  }
  cache.set(key, { raw, value });
  return value;
}

export function writeLocal<T>(key: string, value: T) {
  window.localStorage.setItem(key, JSON.stringify(value));
  listeners.forEach((fn) => fn());
}

export function readLocal<T>(key: string, fallback: T): T {
  return typeof window === "undefined" ? fallback : read(key, fallback);
}

export function useLocal<T>(key: string, fallback: T): [T, (next: T | ((prev: T) => T)) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, fallback),
    () => fallback,
  );
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = read(key, fallback);
      writeLocal(key, typeof next === "function" ? (next as (p: T) => T)(prev) : next);
    },
    [key, fallback],
  );
  return [value, set];
}

export const KEYS = {
  bag: "ut.bag.v1",
  edits: "ut.edits.v1",
  events: "ut.events.v1",
  guardrails: "ut.guardrails.v1",
  studio: "ut.studio.v1",
  profile: "ut.profile.v1",
  saved: "ut.saved.v1",
  skipped: "ut.skipped.v1",
  wishlist: "ut.wishlist.v1",
  recent: "ut.recent.v1",
  room: "ut.room.v1",
} as const;

export interface MuseEvent {
  t: number;
  type: "brief" | "looks_shown" | "swap" | "add_look" | "checkout_started" | "purchase" | "try_on" | "edit_shown" | "add_item" | "profile_saved" | "look_saved" | "look_skipped" | "widget_loaded";
  data?: Record<string, unknown>;
}

/** `key` is the merchant's own event log: see StoreProvider. */
export function logEvent(key: string, type: MuseEvent["type"], data?: MuseEvent["data"]) {
  const events = readLocal<MuseEvent[]>(key, []);
  writeLocal(key, [...events.slice(-499), { t: Date.now(), type, data }]);
}
