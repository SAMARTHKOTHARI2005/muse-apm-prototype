"use client";
// Shared behaviour for every panel over the page: menu, search, and the Muse/bag drawer.
import { useEffect, useEffectEvent, type RefObject } from "react";

// Panels can hand over to each other (menu -> bag), so count the locks instead of toggling one flag.
let locks = 0;

function lockPage() {
  locks += 1;
  if (locks > 1) return;
  // Hold the scrollbar's space so the page behind doesn't jump sideways.
  const bar = window.innerWidth - document.documentElement.clientWidth;
  if (bar > 0) document.body.style.paddingRight = `${bar}px`;
  document.body.style.overflow = "hidden";
}

function unlockPage() {
  locks = Math.max(0, locks - 1);
  if (locks > 0) return;
  document.body.style.overflow = "";
  document.body.style.paddingRight = "";
}

/** Locks the page, moves focus in and back out, and closes on Escape. Runs only when `open` changes. */
export function useDialog(open: boolean, onEscape: () => void, focusRef: RefObject<HTMLElement | null>) {
  const escape = useEffectEvent(onEscape);
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    focusRef.current?.focus({ preventScroll: true });
    lockPage();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") escape();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlockPage();
      back?.focus({ preventScroll: true });
    };
  }, [open, focusRef]);
}

/** Runs after a panel has closed and the page can scroll again. Scrolling sooner gets cancelled by the unlock. */
export function afterPanelCloses(run: () => void) {
  window.setTimeout(() => requestAnimationFrame(run), 60);
}
