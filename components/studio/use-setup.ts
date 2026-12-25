"use client";
import { useMemo } from "react";
import { useLocal } from "@/lib/client/local-store";
import { DEFAULT_WIDGET } from "@/lib/merchants/settings";
import { checkHealth } from "@/lib/studio/catalogue-check";
import { useStudio } from "./context";
import { plural } from "./ui";

export type Platform = "demo" | "shopify" | "woocommerce" | "magento" | "custom" | "app";
export interface SetupState {
  site: string;
  sells: string;
  city: string;
  /** How the catalogue reaches Muse. The demo store is connected from the start. */
  platform: Platform;
}
export const NEW_SETUP: SetupState = { site: "", sells: "", city: "", platform: "demo" };

export const useSetupState = () => useLocal<SetupState>(useStudio().keys.setup, NEW_SETUP);

/** The seven steps from sign-up to live. Each one is read from what's really been done, not from a tick box. */
export function useSetup() {
  const { merchant, settings: s, catalogue, events } = useStudio();
  const [setup] = useSetupState();
  const health = useMemo(() => checkHealth(merchant), [merchant]);
  const used = events.some((e) => e.type === "muse_opened");
  const installed = events.some((e) => e.type === "widget_loaded");
  const spoken = !!(s.voice || s.personality || s.audience || s.guidelines || s.aesthetics.length || s.priority.length);
  const designed = JSON.stringify(s.widget) !== JSON.stringify(DEFAULT_WIDGET) || !!s.greeting || !!s.accent;
  return [
    { id: "business", done: !!setup.site && !!setup.sells, title: "Business details", note: setup.site ? `${merchant.name}, ${setup.site}` : "Your website and what you sell", view: "connect" },
    { id: "store", done: true, title: "Store connected", note: setup.platform === "demo" ? "The demo store" : "The demo store. Your own platform is a walk-through here", view: "connect" },
    { id: "catalogue", done: health.complete === health.total, title: "Catalogue imported", note: health.complete === health.total ? `${plural(health.total, "product")} ready${catalogue.added.length ? `, ${catalogue.added.length} from your files` : ""}` : `${plural(health.total - health.complete, "product")} missing details`, view: "catalogue" },
    { id: "brand", done: spoken, title: "Brand set", note: spoken ? "Muse speaks and picks your way" : "Using the starting voice", view: "brand" },
    { id: "widget", done: designed, title: "Widget designed", note: designed ? "Your own look is on" : "Using Muse's own look", view: "widget" },
    { id: "preview", done: used, title: "Tried in your store", note: used ? "You've used Muse as a shopper would" : "Open the store and ask Muse for something", view: "connect" },
    { id: "install", done: installed, title: "Installed on your website", note: installed ? "Muse has loaded on another page" : "One line of code, or try the test page", view: "connect" },
  ];
}
