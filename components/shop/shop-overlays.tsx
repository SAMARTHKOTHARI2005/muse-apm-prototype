"use client";
// Things that float over every store page: the "added to bag" toast and the try-on sheet.
import { AssistantMark } from "@/components/muse/assistant-mark";
import { useEffect, useState } from "react";
import { BagSheet } from "@/components/avatar/bag-figure";
import { FigureSheet } from "@/components/avatar/figure-sheet";
import { useShop } from "./shop-provider";
import { useStore } from "./store-context";

export function ShopToast() {
  const { toast, openBag, view, showBagOnFigure } = useShop();
  const { settings } = useStore();
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    if (!toast) return;
    const show = window.setTimeout(() => setShown(toast.id), 0);
    const hide = window.setTimeout(() => setShown((id) => (id === toast.id ? null : id)), toast.wear ? 8000 : 3600);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [toast]);

  if (!toast || shown !== toast.id || view !== "closed") return null;
  return (
    <div role="status" aria-live="polite" className="on-dark animate-rise fixed inset-x-4 bottom-24 z-[90] mx-auto flex max-w-md flex-wrap items-center justify-between gap-x-5 gap-y-2 bg-ink px-5 py-3.5 text-[14px] text-paper shadow-2xl sm:bottom-8">
      <span>{toast.text}</span>
      <span className="flex shrink-0 items-center gap-4">
        {toast.wear && settings.tryOn && (
          <button type="button" onClick={() => { setShown(null); showBagOnFigure(toast.wear); }} className="flex min-h-10 items-center gap-2 rounded-full bg-paper px-4 text-[13px] font-medium text-ink hover:bg-sand">
            <AssistantMark size={18} /> See it on my figure
          </button>
        )}
        <button type="button" onClick={openBag} className="min-h-10 text-[13px] underline underline-offset-4">
          View bag
        </button>
      </span>
    </div>
  );
}

export function TryOnHost() {
  const { tryOn, openTryOn, fitting, closeFitting } = useShop();
  const { settings } = useStore();
  if (!settings.tryOn) return null;
  if (fitting) return <BagSheet first={fitting} onClose={closeFitting} />;
  return tryOn && <FigureSheet look={tryOn} onClose={() => openTryOn(null)} />;
}
