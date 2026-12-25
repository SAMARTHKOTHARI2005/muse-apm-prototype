"use client";
// Shopper session state shared by the storefront, Muse and the bag.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { addSkus as addToLines, priceCart, setQty as setLineQty, type CartLine } from "@/lib/cart";
import { useLocal } from "@/lib/client/local-store";
import { basketEditSavings, runningEdits } from "@/lib/edits";
import type { StyleProfile } from "@/lib/profile";
import type { Edit, LookView } from "@/lib/types";
import { useStore } from "./store-context";

const NO_LINES: CartLine[] = [];
const NO_EDITS: Edit[] = [];
const NO_PROFILE: StyleProfile | null = null;
const NO_IDS: string[] = [];

export interface Toast {
  id: number;
  text: string;
  wear?: string[];
}

type View = "closed" | "muse" | "bag" | "checkout";

interface Shop {
  view: View;
  /** `anchor` is a product ID the look must be built around. */
  openMuse: (prompt?: string, anchor?: string) => void;
  openBag: () => void;
  openCheckout: () => void;
  close: () => void;
  /** A message to send as soon as Muse opens, e.g. from "Style this" on a product card. */
  pendingPrompt: { text: string; anchor?: string } | null;
  takePendingPrompt: () => { text: string; anchor?: string } | null;
  lines: CartLine[];
  add: (skus: string[]) => string[];
  setQty: (sku: string, qty: number) => void;
  clearBag: () => void;
  edits: Edit[];
  /** The merchant paused Muse in Studio. */
  paused: boolean;
  priced: ReturnType<typeof priceCart> & { savings: ReturnType<typeof basketEditSavings>; payable: number };
  /** Who Muse is dressing. Null until the shopper builds a profile. */
  profile: StyleProfile | null;
  saveProfile: (p: StyleProfile | null) => void;
  /** Muse opens on the profile form, e.g. from "Edit profile". */
  editingProfile: boolean;
  editProfile: () => void;
  doneEditingProfile: () => void;
  toast: Toast | null;
  /** `wear` names pieces just added, so the message can offer to show them on the figure. */
  notify: (text: string, wear?: string[]) => void;
  /** The bag on the figure, leading with these pieces. */
  fitting: string[] | null;
  showBagOnFigure: (first?: string[]) => void;
  closeFitting: () => void;
  tryOn: LookView | null;
  openTryOn: (look: LookView | null) => void;
  /** The look being discussed with Muse, for the figure beside the conversation. */
  wearing: string[];
  setWearing: (ids: string[]) => void;
  /** Muse is working on an answer. */
  thinking: boolean;
  setThinking: (on: boolean) => void;
  /** Product IDs the shopper hearted. */
  wishlist: string[];
  toggleWish: (id: string) => void;
}

const ShopContext = createContext<Shop | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const { merchant, keys, log, settings } = useStore();
  const [view, setView] = useState<View>("closed");
  const [pendingPrompt, setPending] = useState<{ text: string; anchor?: string } | null>(null);
  const [lines, setLines] = useLocal<CartLine[]>(keys.bag, NO_LINES);
  const [allEdits] = useLocal<Edit[]>(keys.edits, NO_EDITS);
  const edits = useMemo(() => runningEdits(allEdits, merchant), [allEdits, merchant]);
  const paused = settings.paused;
  const [profile, setProfile] = useLocal<StyleProfile | null>(keys.profile, NO_PROFILE);
  const [editingProfile, setEditingProfile] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [fitting, setFitting] = useState<string[] | null>(null);
  const showBagOnFigure = useCallback((first: string[] = NO_IDS) => setFitting(first), []);
  const closeFitting = useCallback(() => setFitting(null), []);
  const [tryOn, openTryOn] = useState<LookView | null>(null);
  const [wearing, setWearing] = useState<string[]>(NO_IDS);
  const [thinking, setThinking] = useState(false);
  const notify = useCallback((text: string, wear?: string[]) => setToast({ id: Date.now(), text, wear }), []);
  const [wishlist, setWishlist] = useLocal<string[]>(keys.wishlist, NO_IDS);

  const add = useCallback(
    (skus: string[]) => {
      const { lines: next, refused } = addToLines(lines, skus);
      setLines(next);
      return refused;
    },
    [lines, setLines],
  );

  const openMuse = useCallback((prompt?: string, anchor?: string) => {
    if (prompt) setPending({ text: prompt, anchor });
    setView("muse");
  }, []);
  const openBag = useCallback(() => setView("bag"), []);
  const close = useCallback(() => setView("closed"), []);

  const priced = useMemo(() => {
    const p = priceCart(lines);
    const savings = basketEditSavings(p.rows.map((r) => r.product.id), edits);
    return { ...p, savings, payable: p.total - savings.reduce((n, s) => n + s.saving, 0) };
  }, [lines, edits]);

  const value = useMemo<Shop>(
    () => ({
      view,
      openMuse,
      openBag,
      openCheckout: () => {
        log("checkout_started", { total: priced.payable });
        setView("checkout");
      },
      close,
      pendingPrompt,
      takePendingPrompt: () => {
        const p = pendingPrompt;
        setPending(null);
        return p;
      },
      lines,
      add,
      setQty: (sku, qty) => setLines(setLineQty(lines, sku, qty)),
      clearBag: () => setLines([]),
      edits,
      paused,
      priced,
      profile,
      saveProfile: (p) => {
        setProfile(p);
        if (p) log("profile_saved", { fit: p.fit, styles: p.styles });
      },
      editingProfile,
      editProfile: () => {
        setEditingProfile(true);
        setView("muse");
      },
      doneEditingProfile: () => setEditingProfile(false),
      toast,
      notify,
      fitting,
      showBagOnFigure,
      closeFitting,
      tryOn,
      openTryOn,
      wearing,
      setWearing,
      thinking,
      setThinking,
      wishlist,
      toggleWish: (id) => setWishlist(wishlist.includes(id) ? wishlist.filter((x) => x !== id) : [id, ...wishlist].slice(0, 100)),
    }),
    [view, pendingPrompt, lines, add, setLines, edits, paused, priced, openMuse, openBag, close, profile, setProfile, editingProfile, toast, notify, fitting, showBagOnFigure, closeFitting, tryOn, wearing, thinking, wishlist, setWishlist, log],
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): Shop {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used inside ShopProvider");
  return ctx;
}
