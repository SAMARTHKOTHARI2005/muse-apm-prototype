"use client";
// A panel from the right for editing one thing. Holds focus while it's open and gives it back afterwards.
import { useEffect, useRef, type ReactNode } from "react";

/** `onClose` is asked whenever the merchant tries to leave, so a form can check for unsaved work first. */
export function Drawer({ titleId, onClose, children }: { titleId: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key !== "Tab" || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input:not(:disabled),select,textarea")];
      const [first, last] = [all[0], all.at(-1)];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = "";
      before?.focus();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0f172a]/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="flex h-dvh w-full max-w-[640px] flex-col bg-white outline-none">
        {children}
      </div>
    </div>
  );
}

export const Problem = ({ children }: { children: ReactNode }) => (
  <span role="alert" className="mt-1 block text-[13px] text-[#a11c1c]">
    {children}
  </span>
);
