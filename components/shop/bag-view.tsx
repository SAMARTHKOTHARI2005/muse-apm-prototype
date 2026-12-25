"use client";
import { ProductImage } from "@/components/product/product-image";
import { inr } from "@/lib/explain";
import { useShop } from "./shop-provider";

export function BagView() {
  const shop = useShop();
  const { rows, savings, total, payable, errors } = shop.priced;

  if (!rows.length)
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <p className="font-display text-[32px]">Your bag is empty.</p>
        <p className="mt-2 max-w-xs text-[14px] text-graphite">Tell Muse what you&apos;re dressing for and it will put a look together.</p>
        <button type="button" onClick={() => shop.openMuse()} className="mt-6 bg-ink px-6 py-3 text-[13px] tracking-[0.06em] text-paper">
          Style with Muse
        </button>
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto px-5 sm:px-7">
        {rows.map((r) => (
          <li key={r.sku} className="flex gap-4 py-4">
            <div className="relative h-[110px] w-[88px] shrink-0 overflow-hidden bg-studio">
              <ProductImage product={r.product} sizes="88px" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex justify-between gap-3">
                <p className="text-[15px]">{r.product.name}</p>
                <p className="text-[15px] tabular-nums">{inr(r.lineTotal)}</p>
              </div>
              <p className="text-[13px] capitalize text-stone">
                {r.product.colour} · Size {r.variant.size}
              </p>
              <div className="mt-auto flex items-center gap-3">
                <div className="flex items-center border border-line">
                  <button type="button" aria-label="One fewer" onClick={() => shop.setQty(r.sku, r.qty - 1)} className="h-8 w-8 hover:bg-sand">
                    −
                  </button>
                  <span className="w-6 text-center text-[13px] tabular-nums">{r.qty}</span>
                  <button
                    type="button"
                    aria-label="One more"
                    disabled={r.qty >= r.variant.stock}
                    onClick={() => shop.setQty(r.sku, r.qty + 1)}
                    className="h-8 w-8 hover:bg-sand disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
                <button type="button" onClick={() => shop.setQty(r.sku, 0)} className="text-[12px] text-stone underline-offset-4 hover:underline">
                  Remove
                </button>
                {r.qty >= r.variant.stock && <span className="text-[12px] text-clay">Last {r.variant.stock} in stock</span>}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="space-y-2 border-t border-line bg-paper px-5 py-5 sm:px-7">
        {errors.map((e) => (
          <p key={e} className="text-[13px] text-alert">
            {e}
          </p>
        ))}
        <div className="flex justify-between text-[14px] text-graphite">
          <span>Subtotal</span>
          <span className="tabular-nums">{inr(total)}</span>
        </div>
        {savings.map((s) => (
          <div key={s.edit.id} className="flex justify-between text-[14px] text-moss">
            <span>{s.edit.name} · set saving</span>
            <span className="tabular-nums">−{inr(s.saving)}</span>
          </div>
        ))}
        <div className="flex justify-between pt-1 text-[18px]">
          <span>Total</span>
          <span className="tabular-nums">{inr(payable)}</span>
        </div>
        <button
          type="button"
          onClick={shop.openCheckout}
          disabled={errors.length > 0}
          className="mt-2 w-full bg-ink py-4 text-[13px] tracking-[0.08em] text-paper uppercase transition hover:bg-graphite disabled:opacity-40"
        >
          Checkout · {inr(payable)}
        </button>
      </div>
    </div>
  );
}
