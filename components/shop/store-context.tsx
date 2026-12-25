"use client";
// Which merchant's store this is. Everything a shopper sees or saves is looked up through here, so stores never mix.
import { createContext, useCallback, useContext, useMemo, type CSSProperties, type ReactNode } from "react";
import { KEYS, logEvent, useLocal, type MuseEvent } from "@/lib/client/local-store";
import { defaultMerchant, merchantById, type Merchant } from "@/lib/merchants";
import { DEFAULT_SETTINGS, parseSettings, withSettings, type Settings } from "@/lib/merchants/settings";

type Keys = Record<keyof typeof KEYS, string>;

export interface Store {
  merchant: Merchant;
  /** Browser storage names for this merchant only. */
  keys: Keys;
  /** A path inside this store, e.g. at("/saved"). */
  at: (path: string) => string;
  log: (type: MuseEvent["type"], data?: MuseEvent["data"]) => void;
  settings: Settings;
}

export function keysFor(merchantId: string): Keys {
  // The first store keeps its original names, so nobody loses a bag or a profile.
  const prefix = merchantId === defaultMerchant.id ? "" : `${merchantId}/`;
  return Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [k, prefix + v])) as Keys;
}

export function storeFor(merchant: Merchant, settings: Settings = DEFAULT_SETTINGS): Store {
  const keys = keysFor(merchant.id);
  return {
    merchant: withSettings(merchant, settings),
    keys,
    settings,
    at: (path) => (path === "/" ? merchant.base || "/" : `${merchant.base}${path}`),
    log: (type, data) => logEvent(keys.events, type, data),
  };
}

const StoreContext = createContext<Store | null>(null);

/** A merchant with whatever they've set in Muse Studio. Studio and the storefront both read it from here. */
export function useMerchantStore(id: string): [Store, (patch: Partial<Settings>) => void] {
  const base = merchantById(id) ?? defaultMerchant;
  const [saved, save] = useLocal<unknown>(keysFor(base.id).guardrails, null);
  const store = useMemo(() => storeFor(base, parseSettings(saved, base)), [base, saved]);
  const change = useCallback((patch: Partial<Settings>) => save((prev: unknown) => ({ ...parseSettings(prev, base), ...patch })), [save, base]);
  return [store, change];
}

export function StoreProvider({ id, children }: { id: string; children: ReactNode }) {
  const [store] = useMerchantStore(id);
  return (
    <StoreContext.Provider value={store}>
      <div data-store={store.merchant.id} style={store.merchant.theme as CSSProperties} className="min-h-dvh bg-paper text-ink">
        {children}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
