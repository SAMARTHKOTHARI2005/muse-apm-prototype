"use client";
// One look on the shopper's figure, over whatever page they are on.
import Link from "next/link";
import { useRef } from "react";
import { useShop } from "@/components/shop/shop-provider";
import { CloseIcon } from "@/components/ui/icons";
import { getProduct, merchantOf, totalFor } from "@/lib/catalogue";
import { useDialog } from "@/lib/client/use-dialog";
import { inr } from "@/lib/explain";
import { BLANK_PROFILE } from "@/lib/profile";
import type { LookView } from "@/lib/types";
import { Figure } from "./figure";

export const roomHref = (ids: string[]) => `${merchantOf(ids[0])?.base ?? ""}/dressing-room?wear=${ids.map((id) => id.toLowerCase()).join(",")}`;

export function FigureSheet({ look, onClose, onPhoto }: { look: LookView; onClose: () => void; onPhoto: () => void }) {
  const shop = useShop();
  const panel = useRef<HTMLDivElement>(null);
  useDialog(true, onClose, panel);
  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-6">
      <button type="button" tabIndex={-1} aria-label="Close" onClick={onClose} className="animate-fade absolute inset-0 bg-ink/55" />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="figure-title" className="animate-rise relative flex max-h-[94dvh] w-full flex-col overflow-y-auto bg-paper outline-none sm:max-w-[760px] sm:flex-row">
        <Figure ids={look.ids} profile={shop.profile ?? BLANK_PROFILE} className="h-[56dvh] shrink-0 sm:h-[620px] sm:max-h-[84dvh] sm:w-[400px]" />
        <div className="flex flex-1 flex-col p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow text-stone">On {shop.profile ? "your" : "an average"} figure</p>
              <h3 id="figure-title" className="mt-1 font-display text-[30px] leading-tight">
                {look.title}
              </h3>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center border border-edge hover:border-ink">
              <CloseIcon size={18} />
            </button>
          </div>
          <ul className="mt-4 space-y-1.5 text-[14px] text-graphite">
            {look.ids.map((id) => (
              <li key={id}>{getProduct(id)?.name}</li>
            ))}
          </ul>
          <p className="mt-3 text-[18px] tabular-nums">{inr(look.edit?.price ?? totalFor(look.ids))}</p>
          <p className="mt-4 text-[13px] leading-relaxed text-stone">A style preview drawn from your measurements. It shows how the pieces look together, not exactly how they will fit.</p>
          <div className="mt-auto grid gap-2 pt-5">
            <Link
              href={roomHref(look.ids)}
              onClick={() => {
                onClose();
                shop.close();
              }}
              className="flex min-h-12 items-center justify-center bg-ink px-4 text-[13px] tracking-[0.08em] text-paper uppercase hover:bg-graphite"
            >
              Mix and change it
            </Link>
            {!shop.profile && (
              <button type="button" onClick={() => { onClose(); shop.editProfile(); }} className="min-h-12 border border-ink px-4 text-[13px] hover:bg-ink hover:text-paper">
                Make this figure mine
              </button>
            )}
            <button type="button" onClick={onPhoto} className="min-h-11 text-[13px] text-clay underline underline-offset-4">
              Try the AI photo version (experimental)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
