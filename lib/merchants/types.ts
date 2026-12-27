// Everything Muse needs to know about a merchant. A new store is one of these plus its products; Muse's own code never names one.
import type { Occasion, Product, Slot, Style } from "@/lib/types";

/** A size and the body measurement it is cut for, in inches: chest for tops and jackets, waist for trousers. */
export interface Band {
  size: string;
  inches: [number, number];
}

export interface Sizing {
  top: Band[];
  layer: Band[];
  bottom: Band[];
  /** Smallest and largest UK size stocked. */
  shoes: [number, number];
  /** How this merchant names its sizes, e.g. "Size M · waist 32" or "Chest 40 · trousers M". */
  words: { top: string; bottom: string };
}

/** A shelf in the store: products that match every condition given. */
export interface Shelf {
  label: string;
  categories?: string[];
  slot?: Slot;
  style?: Style;
}

export interface Merchant {
  id: string;
  /** Where the store lives: "" for the site root, or a path. */
  base: string;
  name: string;
  tagline: string;
  /** Completes "You are the stylist for <name>, …". */
  describes: string;
  /** How Muse should sound here. */
  voice: string;
  sells: "menswear" | "womenswear" | "everyone";
  orderPrefix: string;
  sizing: Sizing;
  delivery: { freeOver: number; returnsDays: number };
  /** The most Muse may ever take off a set, in percent. */
  discountCap: number;
  /** Overrides for the design tokens in globals.css. Empty means the defaults. */
  theme: Record<string, string>;
  products: Product[];
  /** Product IDs the merchant told Muse not to recommend. Set in Muse Studio. */
  excluded?: string[];
  /** Everything else the merchant decided in Muse Studio about what Muse may suggest and how it speaks. */
  rules?: MerchantRules;

  /** What Muse shows before the first message. */
  muse: {
    /** A line from the merchant above Muse's first question. */
    greeting?: string;
    occasions: { id: Occasion; label: string; phrase: string; pic: string }[];
    wear: { label: string; phrase: string }[];
    /** A small outfit that shows what each style means here. */
    stylePics: Partial<Record<Style, string[]>>;
    /** The outfit on the figure while a profile is being made, and in an empty dressing room. */
    starter: string[];
    budgets: number[];
  };

  store: {
    season: string;
    headline: [string, string];
    intro: string;
    hero: { mood: "light" | "dark"; look: string[]; caption: string; prompt: string };
    prompts: string[];
    facts: string[];
    nav: string[];
    shelves: Shelf[];
    tiles: { shelf: string; pic: string }[];
    collectionTitle: string;
    feature: { eyebrow: string; title: [string, string]; text: string; look: string[]; prompt: string; shelf: string; button: string };
    searches: string[];
    searchHint: string;
  };

  /** Shapes the synthetic sessions in Muse Studio. */
  demo: {
    budgetScale: number;
    weights?: Partial<Record<Occasion, number>>;
    /** Inputs for the simulated A/B test: daily visitors per side, and what each side truly does. */
    test: { visitors: number; rate: [number, number]; order: [number, number]; returns: [number, number] };
    /** One request told from both sides on the welcome screen. tests/demo-story.test.ts holds its figures to the real engine. */
    story?: DemoStory;
  };
}

export interface DemoStory {
  ask: string;
  occasion: Occasion;
  budget: number;
  /** The lowest-priced look the store can build for it. */
  closest: number;
  /** What Studio suggests instead, once the merchant approves. */
  set: string[];
  discountPct: number;
}

export interface MerchantRules {
  /** Categories Muse must not suggest. */
  blocked: string[];
  /** Categories and styles to favour when several pieces suit equally well. */
  priority: string[];
  aesthetics: Style[];
  priceMin: number | null;
  priceMax: number | null;
  audience: string | null;
  personality: string | null;
  guidelines: string | null;
}

export const onShelf = (p: Product, s: Shelf): boolean =>
  (!s.categories || s.categories.includes(p.category)) && (!s.slot || p.slot === s.slot) && (!s.style || p.styles.includes(s.style));
