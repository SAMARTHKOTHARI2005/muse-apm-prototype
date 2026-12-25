// The swap point for AI. Today: keyword rules. Later: an LLM that returns the same Brief.
import { getProduct, products as catalogue, totalFor } from "./catalogue";
import { CORE_SLOTS, readGarments, SLOT_ORDER } from "./garments";
import { OCCASIONS, wantsRelaxed } from "./occasions";
import type { Brief, Occasion, Slot, Style } from "./types";

export interface StylistProvider {
  name: string;
  readBrief(message: string): Promise<Brief>;
  /** Applies a follow-up like "cheaper" or "no black". Returns null if it didn't understand a change. */
  refineBrief(previous: Brief, message: string, shown: string[][]): Promise<Brief | null>;
}

const OCCASION_WORDS: [Occasion, RegExp][] = [
  ["engagement", /\b(engagement|roka|wedding|reception|cocktail)\b/],
  ["festive", /\b(diwali|festive|puja|sangeet|mehendi|haldi|eid|navratri)\b/],
  ["office", /\b(office|interview|meeting|presentation|pitch|client|workwear|(?:for|to|at) work)\b/],
  ["date", /\b(date|dinner|party|birthday)\b/],
  ["casual", /\b(casual|college|weekend|travel|trip|everyday|brunch)\b/],
];

const STYLES: [Style, RegExp][] = [
  ["classic", /\b(classic|classy|elegant|timeless)\b/],
  ["minimal", /\b(minimal|minimalist|clean|simple|understated)\b/],
  ["streetwear", /\b(streetwear|street|oversized|baggy)\b/],
  ["smart-casual", /\b(smart[- ]casual)\b/],
  ["festive", /\b(ethnic|traditional|kurtas?|festive|bandhgala|desi)\b/],
];

// Every colour the catalogue actually sells.
const COLOURS = [...new Set(catalogue.map((p) => p.colour))];

// Everyday colour words that cover several catalogue colours.
const COLOUR_FAMILIES: Record<string, string[]> = {
  blue: ["powder blue", "navy", "indigo", "teal"],
  "light blue": ["powder blue"],
  "sky blue": ["powder blue"],
  green: ["sage", "olive", "green", "teal"],
  red: ["wine", "maroon", "rust"],
  burgundy: ["wine", "maroon"],
  gray: ["grey", "charcoal"],
  cream: ["ivory", "beige"],
  "off-white": ["ivory"],
  khaki: ["beige"],
  camel: ["tan"],
  purple: ["lavender"],
  lilac: ["lavender"],
  yellow: ["mustard"],
  orange: ["rust"],
  earthy: ["brown", "tan", "rust", "olive", "beige"],
  pastel: ["powder blue", "lavender", "sage", "pink"],
};
const COLOUR_WORDS = [...COLOURS, ...Object.keys(COLOUR_FAMILIES)].sort((a, b) => b.length - a.length);
const ANY_COLOUR = COLOUR_WORDS.join("|");
const expandColour = (c: string) => COLOUR_FAMILIES[c] ?? [c];

function findColours(text: string): string[] {
  return [...new Set([...text.matchAll(new RegExp(`\\b(?:${ANY_COLOUR})\\b`, "g"))].flatMap((m) => expandColour(m[0])))];
}

/** Splits "no black or navy, maybe sage" into colours to avoid and colours to favour. */
function readColours(text: string) {
  const list = `(?:${ANY_COLOUR})(?:\\s*(?:,|/|\\bor\\b|\\band\\b)\\s*(?:${ANY_COLOUR}))*`;
  const avoid = new RegExp(`\\b(?:no|not|avoid|without|except|hate|don't like)\\s+(?:any\\s+)?(${list})\\b`, "g");
  const avoided = [...new Set([...text.matchAll(avoid)].flatMap((m) => findColours(m[1])))];
  const liked = findColours(text.replace(avoid, " ")).filter((c) => !avoided.includes(c));
  return { avoided, liked };
}

const NOT_FORMAL = /\b(?:(?:not|nothing|isn't|without being)\s+(?:too|very|overly|so)?\s*(?:formal|stiff|stuffy)|less formal)\b/;

/** Which pieces to include. Only what they asked for if they already own the rest. */
function readPieces(text: string): Pick<Brief, "slots" | "kinds" | "kindColours" | "owned"> {
  const { owned, wanted, unowned: rest } = readGarments(text);
  const named = wanted.map((g) => g.slot);
  let slots: Slot[] = CORE_SLOTS;
  if (owned) slots = named.length ? named : CORE_SLOTS.filter((s) => s !== owned.garment.slot);
  else if (named.length && /\b(just|only)\b/.test(text)) slots = named;
  else if (named.length > 1 && !/\b(look|outfit)\b/.test(text)) slots = named;
  else slots = [...CORE_SLOTS, ...named];

  const ordered = SLOT_ORDER.filter((s) => slots.includes(s));
  const isDefault = ordered.length === CORE_SLOTS.length && CORE_SLOTS.every((s) => ordered.includes(s));
  const kinds = Object.fromEntries(wanted.filter((g) => g.match).map((g) => [g.slot, g.key]));
  const kindColours = Object.fromEntries(
    wanted.flatMap((g) => {
      const m = rest.match(new RegExp(`(?<!\\b(?:no|not|avoid|without|any) )\\b(${ANY_COLOUR})\\s+(?:[\\w-]+\\s+)?(?:${g.words})\\b`));
      return m ? [[g.slot, expandColour(m[1])]] : [];
    }),
  );
  return {
    ...(isDefault ? {} : { slots: ordered }),
    ...(Object.keys(kinds).length ? { kinds } : {}),
    ...(Object.keys(kindColours).length ? { kindColours } : {}),
    ...(owned
      ? { owned: { slot: owned.garment.slot, garment: owned.garment.key, colour: findColours(owned.describedAs)[0] ?? null } }
      : {}),
  };
}

export function parseBudget(text: string): number | null {
  // Needs a currency sign or a budget word, so "2 weeks" or "size 42" is never read as money.
  const m =
    text.match(
    /(?:₹|\brs\.?|\binr\b|\bunder\b|\bbelow\b|\bwithin\b|\bupto\b|\bup to\b|\bbudget(?:\s+(?:is|of|around|about))*)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/,
    ) ?? text.match(/\b(\d[\d,]*(?:\.\d+)?)\s*(k\b)?\s*(?:rs\b|inr\b|rupees|budget|max\b)/) ?? text.match(/\b(\d+(?:\.\d+)?)(k)\b/);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

export const ruleBasedStylist: StylistProvider = {
  name: "rule-based (no AI)",

  async readBrief(message) {
    const text = message.toLowerCase().replace(/’/g, "'");
    const occasion = OCCASION_WORDS.find(([, re]) => re.test(text))?.[0] ?? null;
    const styles = STYLES.filter(([, re]) => re.test(text)).map(([s]) => s);
    const pieces = readPieces(text);
    // The colour of something they own describes that item, not what they want to buy.
    const colours = readColours(pieces.owned ? text.replace(pieces.owned.colour ?? "", " ") : text);
    const notFormal = NOT_FORMAL.test(text);

    let formality = occasion ? OCCASIONS[occasion].formality : styles.includes("streetwear") ? 1 : 2;
    if (notFormal) formality = Math.min(formality, 3);
    else if (/\bformal\b/.test(text)) formality = Math.max(formality, 4);

    // A colour tied to a garment is already handled, so don't also favour it everywhere else.
    const tied = Object.values(pieces.kindColours ?? {}).flat();
    const liked = colours.liked.filter((c) => !tied.includes(c));
    const implied = !!occasion && formality < OCCASIONS[occasion].formality;

    return {
      occasion,
      budget: parseBudget(text),
      styles,
      avoidColours: colours.avoided,
      formality,
      ...pieces,
      ...(liked.length ? { likeColours: liked } : {}),
      ...(notFormal && !implied ? { notFormal } : {}),
    };
  },

  async refineBrief(previous, message, shown) {
    let text = message.toLowerCase().replace(/’/g, "'");
    const next: Brief = { ...previous };
    const take = (re: RegExp) => {
      const hit = re.test(text);
      text = text.replace(re, " "); // so "more casual" isn't also read as a casual occasion
      return hit;
    };

    const relax = take(/\b(?:more (?:relaxed|casual|laid[- ]back)|less formal|too formal|dress(?:ed)? down)\b/);
    const dressUp = take(/\b(?:dressier|more formal|smarter|less casual|too casual|dress(?:ed)? up)\b/);
    const cheaper = take(/\b(?:cheap(?:er)?|less expensive|too expensive|lower (?:the )?(?:price|budget)|more affordable)\b/);
    const different = take(/\b(?:different|other|others|something else|another|more options|new looks)\b/);

    const fresh = await this.readBrief(text);
    // A whole new request replaces the old one.
    if (fresh.occasion && fresh.budget !== null) return fresh;

    if (fresh.occasion && fresh.occasion !== previous.occasion) {
      next.occasion = fresh.occasion;
      next.formality = fresh.formality;
    }
    if (fresh.styles.length) next.styles = fresh.styles;
    if (fresh.avoidColours.length) next.avoidColours = [...new Set([...previous.avoidColours, ...fresh.avoidColours])];
    if (fresh.likeColours) {
      next.likeColours = fresh.likeColours;
      next.avoidColours = next.avoidColours.filter((c) => !fresh.likeColours!.includes(c));
    }
    if (relax || wantsRelaxed(fresh) || NOT_FORMAL.test(text)) {
      next.formality = Math.max(1, Math.min(previous.formality, next.formality) - (relax ? 1 : 0));
      next.notFormal = true;
    }
    if (dressUp) {
      next.formality = Math.min(5, Math.max(next.formality + 1, next.occasion ? OCCASIONS[next.occasion].formality : 0));
      delete next.notFormal;
    }

    const { wanted } = readGarments(text);
    if (fresh.owned) {
      next.owned = fresh.owned;
      next.slots = fresh.slots;
      next.kinds = fresh.kinds;
      next.kindColours = fresh.kindColours;
    } else if (wanted.length && !different) {
      const only = /\b(just|only)\b/.test(text);
      const keep = only ? [] : previous.slots ?? CORE_SLOTS;
      next.slots = SLOT_ORDER.filter((s) => keep.includes(s) || wanted.some((w) => w.slot === s));
      next.kinds = { ...(only ? {} : previous.kinds), ...fresh.kinds };
      next.kindColours = { ...(only ? {} : previous.kindColours), ...fresh.kindColours };
    }

    if (fresh.budget !== null) next.budget = fresh.budget;
    else if (cheaper) {
      const dearest = Math.max(0, ...shown.map((ids) => totalFor(ids)));
      const from = previous.budget ?? dearest;
      if (from > 0) next.budget = Math.floor((from * 0.9) / 100) * 100;
    }

    delete next.exclude; // any other change makes earlier pieces fair game again
    if (different) {
      // "different shoes" hides the shoes they saw; "something different" hides the lead pieces.
      const slot = wanted[0]?.slot ?? (previous.slots ?? CORE_SLOTS)[0];
      const seen = shown.flat().filter((id) => getProduct(id)?.slot === slot);
      next.exclude = [...new Set([...(previous.exclude ?? []), ...seen])];
    }

    const withoutSeen = (b: Brief) => JSON.stringify({ ...b, exclude: undefined });
    return different || withoutSeen(next) !== withoutSeen(previous) ? next : null;
  },
};
