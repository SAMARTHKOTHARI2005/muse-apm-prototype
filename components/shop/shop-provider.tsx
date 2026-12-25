"use client";
// Shopper session state shared by the storefront, Muse and the bag.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { addSkus as addToLines, priceCart, repairCart, replaceSku, setQty as setLineQty, type CartLine } from "@/lib/cart";
import { useLocal, type MuseEvent } from "@/lib/client/local-store";
import { basketEditSavings, runningEdits } from "@/lib/edits";
import { BLANK_PROFILE, parseProfile, type StyleProfile } from "@/lib/profile";
import { acceptNoticed, learnedFrom, NO_TASTE, noticed, type Noticed, type TasteSettings } from "@/lib/taste";
import type { Edit, LookView } from "@/lib/types";
import type { Photo } from "@/components/avatar/photo-stage";
import { useStore } from "./store-context";

const NO_LINES: CartLine[] = [];
const NO_EDITS: Edit[] = [];
const NO_EVENTS: MuseEvent[] = [];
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
  /** Swaps one line for another SKU. False if that one has just sold out. */
  replace: (from: string, to: string) => boolean;
  /** Takes out what is no longer sold or in stock. */
  fixBag: () => void;
  clearBag: () => void;
  edits: Edit[];
  /** The merchant paused Muse in Studio. */
  paused: boolean;
  /** Pieces in the bag that Muse suggested to this shopper. */
  styledInBag: string[];
  priced: ReturnType<typeof priceCart> & { savings: ReturnType<typeof basketEditSavings>; payable: number };
  /** What the shopper told us about who Muse is dressing. Null until they answer something. */
  profile: StyleProfile | null;
  /** The profile Muse styles with: the same, plus what it noticed if they allow that. */
  styling: StyleProfile | null;
  /** `quietly` saves an answer as it is given, without counting it as a finished profile. */
  saveProfile: (p: StyleProfile | null, quietly?: boolean) => void;
  /** How long this store keeps styling history. */
  retentionDays: number;
  taste: { use: boolean; found: Noticed[]; allow: (on: boolean) => void; accept: (f: Noticed) => void; dismiss: (f: Noticed) => void };
  /** Muse opens on the profile form, e.g. from "Edit profile". */
  editingProfile: boolean;
  profileStep: string | null;
  editProfile: (step?: string) => void;
  doneEditingProfile: () => void;
  toast: Toast | null;
  /** `wear` names pieces just added, so the message can offer to show them on the figure. */
  notify: (text: string, wear?: string[]) => void;
  /** The bag on the figure, leading with these pieces. */
  fitting: string[] | null;
  showBagOnFigure: (first?: string[]) => void;
  closeFitting: () => void;
  /** The shopper's own photo, for try-on. Held in this page only, unless they choose to keep it on their device. */
  photo: Photo | null;
  setPhoto: (p: Photo | null) => void;
  photoKept: boolean;
  keepPhoto: (keep: boolean) => void;
  onPhoto: boolean;
  setOnPhoto: (on: boolean) => void;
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
  const [savedProfile, setProfile] = useLocal<unknown>(keys.profile, null);
  const profile = useMemo(() => parseProfile(savedProfile), [savedProfile]);
  const [tasteSettings, setTaste] = useLocal<TasteSettings>(keys.taste, NO_TASTE);
  const [events] = useLocal<MuseEvent[]>(keys.events, NO_EVENTS);
  const found = useMemo(() => noticed(events, profile ?? BLANK_PROFILE, tasteSettings.dismissed), [events, profile, tasteSettings.dismissed]);
  const styling = useMemo(() => (tasteSettings.use && found.length ? { ...(profile ?? BLANK_PROFILE), learned: learnedFrom(found) } : profile), [profile, found, tasteSettings.use]);
  const [profileStep, setProfileStep] = useState<string | null>(null);
  const editingProfile = profileStep !== null;
  const [toast, setToast] = useState<Toast | null>(null);
  const [fitting, setFitting] = useState<string[] | null>(null);
  const showBagOnFigure = useCallback((first: string[] = NO_IDS) => setFitting(first), []);
  const closeFitting = useCallback(() => setFitting(null), []);
  const [heldPhoto, holdPhoto] = useState<Photo | null>(null);
  const [keptPhoto, storePhoto] = useLocal<Photo | null>(keys.photo, null);
  const photo = keptPhoto ?? heldPhoto;
  const [onPhoto, setOnPhoto] = useState(false);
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

  const wasOpen = useRef(false);
  useEffect(() => {
    if (view === "muse" && !wasOpen.current) log("muse_opened");
    wasOpen.current = view !== "closed";
  }, [view, log]);

  const openMuse = useCallback((prompt?: string, anchor?: string) => {
    if (prompt) {
      setPending({ text: prompt, anchor });
      setProfileStep(null);
    }
    setView("muse");
  }, []);
  const openBag = useCallback(() => setView("bag"), []);
  const close = useCallback(() => setView("closed"), []);

  const priced = useMemo(() => {
    const p = priceCart(lines);
    const savings = basketEditSavings(p.rows.map((r) => r.product.id), edits);
    return { ...p, savings, payable: p.total - savings.reduce((n, s) => n + s.saving, 0) };
  }, [lines, edits]);

  const styledInBag = useMemo(() => {
    const shown = new Set(events.flatMap((e) => (e.type === "looks_shown" ? ((e.data?.looks as string[][] | undefined) ?? []).flat() : e.type === "add_look" ? ((e.data?.ids as string[] | undefined) ?? []) : [])));
    return [...new Set(priced.rows.map((r) => r.product.id))].filter((id) => shown.has(id));
  }, [events, priced.rows]);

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
      replace: (from, to) => {
        const next = replaceSku(lines, from, to);
        if (next) setLines(next);
        return !!next;
      },
      fixBag: () => setLines(repairCart(lines)),
      clearBag: () => setLines([]),
      edits,
      paused,
      priced,
      styledInBag,
      profile,
      styling,
      saveProfile: (p, quietly) => {
        setProfile(p);
        if (p && !quietly) log("profile_saved", { fit: p.fit, styles: p.styles, colours: p.likeColours, avoid: p.avoidColours });
      },
      retentionDays: settings.retentionDays,
      taste: {
        use: tasteSettings.use,
        found,
        allow: (use) => setTaste((t) => ({ ...t, use })),
        accept: (f) => setProfile(acceptNoticed(profile ?? BLANK_PROFILE, f)),
        dismiss: (f) => setTaste((t) => ({ ...t, dismissed: [...t.dismissed, f.key].slice(-60) })),
      },
      editingProfile,
      profileStep,
      editProfile: (step = "about") => {
        setProfileStep(step);
        setView("muse");
      },
      doneEditingProfile: () => setProfileStep(null),
      toast,
      notify,
      fitting,
      showBagOnFigure,
      closeFitting,
      photo,
      setPhoto: (p) => {
        holdPhoto(p);
        if (keptPhoto) storePhoto(p);
      },
      photoKept: !!keptPhoto,
      keepPhoto: (keep) => {
        holdPhoto(photo);
        storePhoto(keep ? photo : null);
      },
      onPhoto,
      setOnPhoto,
      tryOn,
      openTryOn,
      wearing,
      setWearing,
      thinking,
      setThinking,
      wishlist,
      toggleWish: (id) => setWishlist(wishlist.includes(id) ? wishlist.filter((x) => x !== id) : [id, ...wishlist].slice(0, 100)),
    }),
    [view, pendingPrompt, lines, add, setLines, edits, paused, priced, styledInBag, openMuse, openBag, close, profile, styling, settings.retentionDays, setProfile, found, tasteSettings, setTaste, editingProfile, profileStep, toast, notify, fitting, showBagOnFigure, closeFitting, tryOn, photo, keptPhoto, storePhoto, onPhoto, wearing, thinking, wishlist, setWishlist, log],
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): Shop {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used inside ShopProvider");
  return ctx;
}
