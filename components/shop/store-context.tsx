"use client";
// Which merchant's store this is. Everything a shopper sees or saves is looked up through here, so stores never mix.
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { KEYS, logEvent, type MuseEvent } from "@/lib/client/local-store";
import { defaultMerchant, merchantById, type Merchant } from "@/lib/merchants";

type Keys = Record<keyof typeof KEYS, string>;

export interface Store {
  merchant: Merchant;
  /** Browser storage names for this merchant only. */
  keys: Keys;
  /** A path inside this store, e.g. at("/saved"). */
  at: (path: string) => string;
  log: (type: MuseEvent["type"], data?: MuseEvent["data"]) => void;
}

export function keysFor(merchantId: string): Keys {
  // The first store keeps its original names, so nobody loses a bag or a profile.
  const prefix = merchantId === defaultMerchant.id ? "" : `${merchantId}/`;
  return Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [k, prefix + v])) as Keys;
}

export function storeFor(merchant: Merchant): Store {
  const keys = keysFor(merchant.id);
  return {
    merchant,
    keys,
    at: (path) => (path === "/" ? merchant.base || "/" : `${merchant.base}${path}`),
    log: (type, data) => logEvent(keys.events, type, data),
  };
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ id, children }: { id: string; children: ReactNode }) {
  const store = useMemo(() => storeFor(merchantById(id) ?? defaultMerchant), [id]);
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
