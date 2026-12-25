"use client";
// Simulated checkout. No payment is taken and nothing leaves the browser.
import { useStore } from "@/components/shop/store-context";
import { useState } from "react";

import { inr } from "@/lib/explain";
import { useShop } from "./shop-provider";

const METHODS = [
  { id: "upi", label: "UPI", note: "Pay with any UPI app" },
  { id: "card", label: "Card", note: "Credit or debit" },
  { id: "netbanking", label: "Netbanking", note: "All major banks" },
];

export function CheckoutView() {
  const { merchant, log } = useStore();
  const shop = useShop();
  const { rows, payable, savings } = shop.priced;
  const [method, setMethod] = useState("upi");
  const [state, setState] = useState<"review" | "paying" | "done">("review");
  const [order, setOrder] = useState<{ id: string; total: number; count: number } | null>(null);

  const pay = () => {
    setState("paying");
    window.setTimeout(() => {
      const id = `${merchant.orderPrefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      log("purchase", {
        orderId: id,
        total: payable,
        items: rows.map((r) => ({ id: r.product.id, qty: r.qty, price: r.product.price })),
        styled: shop.styledInBag,
        editIds: savings.map((s) => s.edit.id),
      });
      setOrder({ id, total: payable, count: rows.reduce((n, r) => n + r.qty, 0) });
      shop.clearBag();
      setState("done");
    }, 1400);
  };

  if (state === "done" && order)
    return (
      <div className="animate-fade flex flex-1 flex-col items-center justify-center px-8 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-moss text-2xl text-paper">✓</span>
        <p className="mt-5 font-display text-[36px] leading-tight">Order placed.</p>
        <p className="mt-2 text-[15px] text-graphite">
          {order.count} pieces · {inr(order.total)} · Order {order.id}
        </p>
        <p className="mt-6 max-w-xs border-t border-line pt-4 text-[12px] leading-relaxed text-stone">
          Simulated checkout for this prototype. No payment was taken. In production this step hands the validated basket to the
          merchant&apos;s Razorpay checkout.
        </p>
        <button type="button" onClick={shop.close} className="mt-6 border border-ink px-6 py-3 text-[13px]">
          Continue shopping
        </button>
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-6 sm:px-7">
      <p className="eyebrow text-stone">Checkout</p>
      <p className="mt-2 font-display text-[34px] leading-tight">{inr(payable)}</p>
      <p className="text-[13px] text-stone">{rows.reduce((n, r) => n + r.qty, 0)} pieces{payable >= merchant.delivery.freeOver ? " · free delivery" : ""}</p>

      <section className="mt-6 border border-line bg-white p-4">
        <p className="text-[12px] text-stone">Deliver to (demo details)</p>
        <p className="mt-1 text-[14px]">Aarav Mehta · +91 98xxx xxx10</p>
        <p className="text-[14px] text-graphite">12, 3rd Cross, Indiranagar, Bengaluru 560038</p>
      </section>

      <section className="mt-4 border border-line bg-white">
        <p className="border-b border-line px-4 py-3 text-[12px] text-stone">Payment · Razorpay checkout (simulated)</p>
        {METHODS.map((m) => (
          <label key={m.id} className="flex cursor-pointer items-center gap-3 border-b border-line px-4 py-3.5 last:border-0">
            <input type="radio" name="method" checked={method === m.id} onChange={() => setMethod(m.id)} className="accent-ink" />
            <span className="flex-1 text-[14px]">{m.label}</span>
            <span className="text-[12px] text-stone">{m.note}</span>
          </label>
        ))}
      </section>

      <div className="mt-auto pt-6">
        <button
          type="button"
          onClick={pay}
          disabled={state === "paying" || !rows.length}
          className="w-full bg-ink py-4 text-[13px] tracking-[0.08em] text-paper uppercase transition hover:bg-graphite disabled:opacity-60"
        >
          {state === "paying" ? "Processing…" : `Pay ${inr(payable)}`}
        </button>
        <button type="button" onClick={shop.openBag} className="mt-3 w-full text-[13px] text-stone hover:text-ink">
          Back to bag
        </button>
        <p className="mt-3 text-center text-[12px] text-stone">Prototype: no real payment is taken.</p>
      </div>
    </div>
  );
}
