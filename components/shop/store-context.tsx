"use client";
// Which merchant's store this is. Everything a shopper sees or saves is looked up through here, so stores never mix.
import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { forgetOlderThan, KEYS, logEvent, useLocal, type MuseEvent } from "@/lib/client/local-store";
import { showCatalogue } from "@/lib/catalogue";
import { defaultMerchant, merchantById, type Merchant } from "@/lib/merchants";
import { NO_OVERLAY, parseOverlay, withOverlay, type Overlay } from "@/lib/merchants/overlay";
import { ASSISTANT, DEFAULT_SETTINGS, parseSettings, withSettings, type Settings } from "@/lib/merchants/settings";

type Keys = Record<keyof typeof KEYS, string>;

export interface Store {
  merchant: Merchant;
  /** Browser storage names for this merchant only. */
  keys: Keys;
  /** A path inside this store, e.g. at("/saved"). */
  at: (path: string) => string;
  log: (type: MuseEvent["type"], data?: MuseEvent["data"]) => void;
  settings: Settings;
  /** What the merchant changed in their catalogue. Sent with each request, since this browser holds it. */
  catalogue: Overlay;
  /** What the assistant is called in this store. */
  assistant: string;
}

export function keysFor(merchantId: string): Keys {
  // The first store keeps its original names, so nobody loses a bag or a profile.
  const prefix = merchantId === defaultMerchant.id ? "" : `${merchantId}/`;
  return Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [k, prefix + v])) as Keys;
}

export function storeFor(merchant: Merchant, settings: Settings = DEFAULT_SETTINGS, catalogue: Overlay = NO_OVERLAY): Store {
  const keys = keysFor(merchant.id);
  return {
    merchant: withSettings(merchant, settings),
    keys,
    settings,
    catalogue,
    assistant: settings.widget.name ?? ASSISTANT,
    at: (path) => (path === "/" ? merchant.base || "/" : `${merchant.base}${path}`),
    log: (type, data) => logEvent(keys.events, type, data),
  };
}

const StoreContext = createContext<Store | null>(null);

const never = () => () => {};
const began = new Map<string, boolean>();
const hadEdits = (key: string) => {
  if (!began.has(key)) began.set(key, window.localStorage.getItem(key) !== null);
  return began.get(key)!;
};
/** The server sends pages with the catalogue as shipped. When this browser holds edits, the page's contents are drawn again
    with them instead of being matched to the server's copy, which has the old prices. Decided once per page load. */
function useStartOver(key: string): string {
  return useSyncExternalStore(never, () => hadEdits(key), () => false) ? "edited" : "shipped";
}

export interface Merchandising {
  store: Store;
  changeSettings: (patch: Partial<Settings>) => void;
  changeCatalogue: (next: (now: Overlay) => Overlay) => void;
  /** Put this as the key of whatever shows products: see useStartOver. */
  startOver: string;
}

/** A merchant with whatever they've set and edited in Muse Studio. Studio and the storefront both read it from here. */
export function useMerchantStore(id: string): Merchandising {
  const base = merchantById(id) ?? defaultMerchant;
  const keys = keysFor(base.id);
  const [saved, save] = useLocal<unknown>(keys.guardrails, null);
  const [savedCatalogue, saveCatalogue] = useLocal<unknown>(keys.catalogue, null);
  const overlay = useMemo(() => parseOverlay(savedCatalogue, base), [savedCatalogue, base]);
  const stocked = useMemo(() => withOverlay(base, overlay), [base, overlay]);
  const store = useMemo(() => {
    const s = storeFor(stocked, parseSettings(saved, stocked), overlay);
    showCatalogue(s.merchant);
    return s;
  }, [stocked, saved, overlay]);
  const changeSettings = useCallback((patch: Partial<Settings>) => save((prev: unknown) => ({ ...parseSettings(prev, stocked), ...patch })), [save, stocked]);
  const changeCatalogue = useCallback((next: (now: Overlay) => Overlay) => saveCatalogue((prev: unknown) => next(parseOverlay(prev, base))), [saveCatalogue, base]);
  const startOver = useStartOver(keys.catalogue);
  return { store, changeSettings, changeCatalogue, startOver };
}

export function StoreProvider({ id, children }: { id: string; children: ReactNode }) {
  const { store, startOver } = useMerchantStore(id);
  const { events } = store.keys;
  const { retentionDays } = store.settings;
  useEffect(() => forgetOlderThan(events, retentionDays), [events, retentionDays]);
  return (
    <StoreContext.Provider value={store}>
      <div key={startOver} data-store={store.merchant.id} style={store.merchant.theme as CSSProperties} className="min-h-dvh bg-paper text-ink">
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
