"use client";
// Things that float over every store page: the "added to bag" toast and the try-on sheet.
import { useEffect, useState } from "react";
import { FigureSheet } from "@/components/avatar/figure-sheet";
import { TryOnSheet } from "@/components/muse/try-on-sheet";
import { useShop } from "./shop-provider";

export function ShopToast() {
  const { toast, openBag, view } = useShop();
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    if (!toast) return;
    const show = window.setTimeout(() => setShown(toast.id), 0);
    const hide = window.setTimeout(() => setShown((id) => (id === toast.id ? null : id)), 3600);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [toast]);

  if (!toast || shown !== toast.id || view !== "closed") return null;
  return (
    <div role="status" aria-live="polite" className="on-dark animate-rise fixed inset-x-4 bottom-24 z-[90] mx-auto flex max-w-md items-center justify-between gap-4 bg-ink px-5 py-3.5 text-[14px] text-paper shadow-2xl sm:bottom-8">
      <span>{toast.text}</span>
      <button type="button" onClick={openBag} className="shrink-0 text-[12px] tracking-[0.1em] uppercase underline underline-offset-4">
        View bag
      </button>
    </div>
  );
}

export function TryOnHost() {
  const { tryOn, openTryOn } = useShop();
  const [photo, setPhoto] = useState(false);
  if (!tryOn) return null;
  const close = () => {
    setPhoto(false);
    openTryOn(null);
  };
  return photo ? <TryOnSheet look={tryOn} onClose={close} /> : <FigureSheet look={tryOn} onClose={close} onPhoto={() => setPhoto(true)} />;
}
