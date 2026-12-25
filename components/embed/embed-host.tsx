"use client";
// Muse inside somebody else's page. This side lives in the frame; public/muse.js is the other side.
import { useEffect, useEffectEvent, useRef, type MouseEvent } from "react";
import { ShopDrawer } from "@/components/shop/shop-drawer";
import { ShopToast, TryOnHost } from "@/components/shop/shop-overlays";
import { ShopProvider, useShop } from "@/components/shop/shop-provider";
import { buttonLabelFor } from "@/lib/merchants/settings";
import { StoreProvider, useStore } from "@/components/shop/store-context";

// The page's address isn't known here, so nothing private is ever sent: only state, colour and the SKUs being added.
// A production version would check the page against the merchant's registered websites.
const tell = (message: Record<string, unknown>) => {
  if (window.parent !== window) window.parent.postMessage(message, "*");
};

export function EmbedHost({ merchantId }: { merchantId: string }) {
  // Links would open the store inside this narrow frame, so they get their own tab.
  const openOutside = (e: MouseEvent) => {
    const link = (e.target as Element).closest?.("a[href]");
    if (!link) return;
    e.preventDefault();
    e.stopPropagation();
    window.open((link as HTMLAnchorElement).href, "_blank", "noopener");
  };
  return (
    <StoreProvider id={merchantId}>
      <ShopProvider>
        <div onClickCapture={openOutside}>
          <Bridge />
          <ShopToast />
          <ShopDrawer />
          <TryOnHost />
        </div>
      </ShopProvider>
    </StoreProvider>
  );
}

function Bridge() {
  const { settings, log } = useStore();
  const { view, openMuse, lines, close } = useShop();
  const accent = settings.accent ?? "#0a1433"; // Muse's own navy unless the merchant chose a colour
  const wasOpen = useRef(false);

  const loaded = useEffectEvent(() => {
    const site = new URLSearchParams(window.location.search).get("site");
    if (window.parent !== window && site) log("widget_loaded", { site: site.slice(0, 120) });
    if (window.parent === window) openMuse();
  });
  useEffect(() => loaded(), []);

  const { side, width, logo } = settings.widget;
  const label = buttonLabelFor(settings.widget);
  useEffect(() => tell({ muse: "ready", paused: settings.paused, accent, side, width, logo, label }), [settings.paused, accent, side, width, logo, label]);
  useEffect(() => tell({ muse: "bag", items: lines.map((l) => ({ sku: l.sku, qty: l.qty })) }), [lines]);
  useEffect(() => {
    if (settings.paused && view !== "closed") close();
  }, [settings.paused, view, close]);
  useEffect(() => {
    if (wasOpen.current && view === "closed") tell({ muse: "close" });
    wasOpen.current = view !== "closed";
  }, [view]);

  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source === window.parent && (e.data as { muse?: string } | null)?.muse === "open") openMuse();
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [openMuse]);
  return null;
}
