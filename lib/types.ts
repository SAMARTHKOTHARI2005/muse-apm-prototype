// Shared types. Money is always whole rupees.

export type Slot = "top" | "bottom" | "footwear" | "layer" | "accessory";
export type Occasion = "engagement" | "festive" | "office" | "date" | "casual";
export type Style = "classic" | "minimal" | "streetwear" | "smart-casual" | "festive";

/** How a look should sit between Indian and Western dress. A hard rule once the shopper says it. */
export type Direction = "traditional" | "contemporary" | "fusion";

export interface Variant {
  sku: string;
  size: string;
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  slot: Slot;
  category: string;
  price: number;
  colour: string;
  neutral: boolean; // neutral colours pair with anything
  formality: 1 | 2 | 3 | 4 | 5; // 1 = lounge, 5 = black tie
  occasions: Occasion[];
  styles: Style[];
  variants: Variant[];
  active: boolean;
  /** Catalogue photo under /public. Missing means a drawn placeholder is shown. */
  image?: string;
  description?: string;
  fit?: string;
  fabric?: string;
}

/** A merchant-approved set of pieces sold together, created in Muse Studio. */
export interface Edit {
  id: string;
  name: string;
  occasion: Occasion;
  productIds: string[];
  /** Whole percent off the set price. Capped by the merchant's guardrail. */
  discountPct: number;
  active: boolean;
}

/** One look as the shopper sees it. Words may come from AI; ids, prices and totals never do. */
export interface LookView {
  ids: string[];
  title: string;
  note: string;
  edit?: { id: string; name: string; discountPct: number; price: number };
}

/** What the shopper asked for. A StylistProvider produces this; code does the rest. */
export interface Brief {
  occasion: Occasion | null;
  budget: number | null;
  styles: Style[];
  avoidColours: string[];
  formality: number;
  /** Which pieces the look should have. Missing means top + bottom + footwear. */
  slots?: Slot[];
  /** A garment the shopper named, e.g. { top: "kurta" }. Keys into GARMENTS. */
  kinds?: Partial<Record<Slot, string>>;
  /** A colour attached to a named garment, e.g. "black shirt" -> { top: ["black"] }. */
  kindColours?: Partial<Record<Slot, string[]>>;
  /** Something they already own and want to build around. */
  owned?: { slot: Slot; garment: string; colour: string | null };
  likeColours?: string[];
  notFormal?: boolean; // only set when the formality number alone does not show it
  /** Product IDs already shown, when they ask for something different. */
  exclude?: string[];
  /** From the shopper's profile: the size each piece must be in stock in. */
  sizes?: Partial<Record<Slot, string>>;
  /** From the profile's skin tone: colours that get a small ranking nudge. */
  palette?: string[];
  fit?: "slim" | "regular" | "relaxed";
  direction?: Direction;
  /** Cloth they asked for, e.g. "velvet". Ranks strongly; not every store has it in every piece. */
  fabrics?: string[];
  /** Product IDs the shopper asked to keep. Every look must contain them. */
  pinned?: string[];
  /** A visual effect they asked for. "taller" favours tonal looks and vertical lines. */
  goal?: "taller";
  /** The general feel they described or an inspiration, in a few words. Shown back, never used to pick products. */
  vibe?: string;
}

export interface Outfit {
  items: Product[];
  total: number;
  reasons: string[];
}

export type OutfitResult =
  | ({ status: "ok"; outfits: Outfit[] } & Considered)
  // Fewer than three (possibly zero) looks fit. We say so instead of padding.
  // limit says why: the budget, or simply what the catalogue has in stock.
  | ({ status: "limited"; outfits: Outfit[]; cheapestTotal: number | null; limit: "budget" | "catalogue" } & Considered);

/** How much work a result took, so Muse can say it truthfully. */
export interface Considered {
  /** Pieces that passed every rule. */
  pieces: number;
  /** Outfits compared. */
  compared: number;
}

/** What POST /api/muse/style returns. Looks are product IDs only; the page reads details from the catalogue. */
export type StyleReply =
  | { kind: "ask"; reply: string; brief: Brief; options: string[] }
  | { kind: "unclear"; reply: string; options: string[] }
  | { kind: "answer"; reply: string; brief: Brief; options: string[] }
  | { kind: "looks"; reply: string; brief: Brief; looks: LookView[]; options: string[]; opener?: string };

/** Which engine read the brief and wrote the words, so the UI can say so honestly. */
export interface AiMeta {
  provider: "gemini" | "rules";
  notes: "gemini" | "rules";
  /** Which Gemini model answered, e.g. the backup. */
  model?: string;
  ms: number;
  fallbackReason?: string;
  /** What Muse did this turn, in order. Each is sent as it happens. */
  steps?: MuseStep[];
}

export interface MuseStep {
  id: "read" | "match" | "build" | "write";
  text: string;
  done: boolean;
}
