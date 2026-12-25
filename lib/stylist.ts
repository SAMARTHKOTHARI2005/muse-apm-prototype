// The backup reader: turns a message into a Move with keyword rules, for when Gemini is busy or there is no key.
import { COLOURS } from "./colours";
import { readEvent } from "./events";
import { CORE_SLOTS, GARMENTS, readGarments } from "./garments";
import { NO_MOVE, planTurn, type Move, type Topic, type TurnContext } from "./turn";
import type { Brief, Direction, Occasion, Slot, Style } from "./types";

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
  ["old-money", /\b(old[- ]money|quiet luxury|preppy|heritage)\b/],
  ["contemporary-indian", /\b(contemporary indian|modern indian|modern ethnic)\b/],
  ["athleisure", /\b(athleisure|sporty|gym|activewear)\b/],
  ["business-formal", /\b(business formal|corporate|boardroom)\b/],
  ["bohemian", /\b(bohemian|boho|earthy vibe)\b/],
  ["experimental", /\b(experimental|quirky|statement|bold look|something different to wear)\b/],
  ["streetwear", /\b(streetwear|street|oversized|baggy)\b/],
  ["smart-casual", /\b(smart[- ]casual)\b/],
  ["festive", /\b(ethnic|traditional|kurtas?|festive|bandhgala|desi)\b/],
];

const DIRECTIONS: [Direction, RegExp][] = [
  ["fusion", /\b(fusion|indo[- ]western|mix of both|a mix|bit of both)\b/],
  ["traditional", /\b(traditional|ethnic|desi|indian wear)\b/],
  ["contemporary", /\b(contemporary|modern|western|not traditional)\b/],
];

// Everyday colour words that cover several catalogue colours.
const COLOUR_FAMILIES: Record<string, string[]> = {
  blue: ["powder blue", "navy", "indigo", "teal"],
  "light blue": ["powder blue"],
  "sky blue": ["powder blue"],
  green: ["sage", "olive", "green", "teal"],
  red: ["wine", "maroon", "rust"],
  golden: ["gold", "mustard"],
  burgundy: ["wine", "maroon"],
  gray: ["grey", "charcoal"],
  cream: ["ivory", "beige"],
  "off-white": ["ivory"],
  khaki: ["beige"],
  camel: ["tan"],
  purple: ["lavender", "plum"],
  lilac: ["lavender"],
  yellow: ["mustard"],
  orange: ["rust"],
  earthy: ["brown", "tan", "rust", "olive", "beige"],
  pastel: ["powder blue", "lavender", "sage", "pink"],
  bright: ["mustard", "rust", "pink"],
  loud: ["mustard", "rust", "pink"],
  "dark colours": ["black", "navy", "charcoal", "brown", "indigo"],
  "dark colors": ["black", "navy", "charcoal", "brown", "indigo"],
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
  const avoid = new RegExp(`\\b(?:no|not|nothing|avoid|without|except|hate|don't like|do not like|dislike)\\s+(?:any\\s+|too\\s+|very\\s+)?(${list})\\b`, "g");
  const avoided = [...new Set([...text.matchAll(avoid)].flatMap((m) => findColours(m[1])))];
  const liked = findColours(text.replace(avoid, " ")).filter((c) => !avoided.includes(c));
  return { avoided, liked };
}

const FABRICS = /\b(velvet|linen|silk|cotton|wool|denim|brocade|jacquard|corduroy|leather|suede|handloom|mulmul)\b/g;

const NOT_FORMAL = /\b(?:(?:not|nothing|isn't|without being)\s+(?:too|very|overly|so)?\s*(?:formal|stiff|stuffy)|less formal)\b/;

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

/** "this shirt", "that navy blazer", but not "this weekend". */
const ANY_THIS = new RegExp(`\\b(?:this|that)\\s+(?:(?:${ANY_COLOUR})\\s+)?(?:${GARMENTS.map((g) => g.words).join("|")})\\b`);

const LOOK_NUMBER: Record<string, number> = { "1": 1, one: 1, first: 1, "2": 2, two: 2, second: 2, "3": 3, three: 3, third: 3 };

const slotsOf = (text: string): Slot[] => readGarments(text).wanted.map((g) => g.slot);

/** Garments the text names, each with any colour attached to it ("black shirt"). */
function namedGarments(text: string): Move["garments"] {
  const { wanted, unowned } = readGarments(text);
  return wanted.map((g) => {
    const m = unowned.match(new RegExp(`(?<!\\b(?:no|not|avoid|without|any) )\\b(${ANY_COLOUR})\\s+(?:[\\w-]+\\s+)?(?:${g.words})\\b`));
    return { garment: g.key, colours: m ? expandColour(m[1]) : [] };
  });
}

function readTopic(text: string): Topic | null {
  if (/\b(?:what|which) size\b|\bsize (?:should|do|would|will)\b|\bwill (?:it|this|these|they) fit\b/.test(text)) return "size";
  if (/\bhow much\b|\bwhat(?:'s| is| does).*\b(?:price|total|cost)\b/.test(text)) return "price";
  if (/\bin stock\b|\bavailable\b/.test(text)) return "stock";
  if (/\bcompare\b|\bwhich (?:one|look|outfit|of (?:these|them))\b|\b(?:best|better) (?:one|look|option)\b|\bwhat would you (?:pick|choose)\b/.test(text)) return "compare";
  if (/^\s*why\b|\bwhy (?:did|this|these|that|does|do)\b/.test(text)) return "why";
  return null;
}

export function readMove(message: string, ctx: TurnContext): Move {
  let text = message.toLowerCase().replace(/’/g, "'");
  const has = ctx.looks.length > 0;
  const take = (re: RegExp) => {
    const hit = re.test(text);
    text = text.replace(re, " "); // so "more casual" isn't also read as a casual occasion
    return hit;
  };

  const lookWord = text.match(/\b(?:look|option|outfit)\s*(?:number\s*)?(1|2|3|one|two|three)\b/) ?? text.match(/\b(first|second|third)\s+(?:look|option|outfit|one)\b/);
  const move: Move = { ...NO_MOVE, look: lookWord ? LOOK_NUMBER[lookWord[1]] : null, budget: parseBudget(text) };

  const topic = has ? readTopic(text) : null;
  if (topic) return { ...move, budget: null, act: "question", topic };

  const relaxed = take(/\b(?:more (?:relaxed|casual|laid[- ]back|comfortable)|less formal|(?<!not |n't )too formal|dress(?:ed)? down)\b/);
  const dressier = take(/\b(?:dressier|more formal|smarter|less casual|(?<!not |n't )too casual|dress(?:ed)? up)\b/);
  move.mood = relaxed ? "relaxed" : dressier ? "dressier" : null;
  const premium = take(/\b(?:(?:more |something )?(?:premium|luxurious|luxury|expensive looking|richer|upscale|high[- ]end)|(?:stretch|raise|increase)(?: (?:the|my))?(?: budget)?|better quality)\b/);
  const cheaper = take(/\b(?:cheap(?:er)?|less expensive|too expensive|lower (?:the )?(?:price|budget)|more affordable|lighter on the pocket)\b/);
  move.price = premium ? "premium" : cheaper ? "cheaper" : null;
  const lessTraditional = take(/\bless traditional\b/);
  move.avoidThisColour = has && take(/\b(?:don't|do not|didn't) (?:really )?(?:like|love|want) (?:this|that|the) colou?r\b|\b(?:not|hate) (?:this|that|the) colou?r\b|\b(?:different|another|other) colou?r\b/);
  move.direction = lessTraditional ? "contemporary" : (DIRECTIONS.find(([, re]) => re.test(text))?.[0] ?? null);
  if (/\blook(?:s)? (?:a bit |a little )?taller\b|\bappear taller\b/.test(text)) move.goal = "taller";

  const pending = ctx.previous?.event && !ctx.previous.occasion ? ctx.previous.event : null;
  const plan = readEvent(message, pending);
  // A wedding or a festival says more than the plans around it.
  const named = OCCASION_WORDS.find(([, re]) => re.test(text))?.[0] ?? null;
  if (plan && named !== "engagement" && named !== "festive") Object.assign(move, plan, { occasion: null });
  else move.occasion = named;
  move.styles = STYLES.filter(([, re]) => re.test(text)).map(([s]) => s);
  move.fabrics = [...new Set([...text.matchAll(FABRICS)].map((m) => m[1]))];
  move.notFormal = NOT_FORMAL.test(text);
  if (!move.notFormal && /\bformal\b/.test(text)) move.formality = 4;

  // What to keep: "keep the shirt", "I like the shoes", "same trousers".
  // "Keep everything else but replace the shoes" names one thing: the shoes.
  text = text.replace(/\b(?:keep|i (?:like|love)|leave) (?:everything|all|the rest)(?: else)?(?: the same| as (?:it|they) (?:is|are))?/g, " ");
  const keepPart = text.match(/\b(?:keep|i (?:like|love)|same|hold on to)\b(.*?)(?=\bbut\b|\band (?:change|swap|replace)\b|\bchange\b|\bswap\b|\breplace\b|[.;?!]|$)/);
  if (has && keepPart) move.keep = slotsOf(keepPart[1]);
  const rest = keepPart && move.keep.length ? text.replace(keepPart[0], " ") : text;

  const pieces = readGarments(rest);
  const everythingElse = /\b(?:everything|anything) else\b|\bthe rest\b/.test(rest);
  const without = rest.match(/\b(?:without|remove|drop|skip|lose|no)\s+(?:the\s+|a\s+|any\s+)?((?:[\w-]+\s+){0,1}[\w-]+)/);
  if (has && without) move.removeSlots = slotsOf(without[1]);
  const changeWord = /\b(?:change|swap|replace|switch|instead|different|other|another|new|don't like|do not like|hate|not sure about)\b/.test(rest);
  const different = /\b(?:different|other|others|something else|another|more options|new looks|show me more)\b/.test(rest);
  const adding = has && /\b(?:add|with a|include|throw on)\b/.test(rest) && pieces.wanted.length > 0;

  if (has && !move.removeSlots.length && (move.keep.length || pieces.wanted.length) && (changeWord || everythingElse || move.price || adding || move.keep.length)) {
    move.act = "swap";
    if (adding) {
      move.addSlots = pieces.wanted.map((g) => g.slot);
      move.garments = namedGarments(rest);
    } else {
      // "Swap the trousers for jeans": the first half says what goes, the second what comes in.
      const [out, into] = rest.split(/\b(?:for|with|to|into)\b/);
      move.change = everythingElse ? [] : slotsOf(out).length ? slotsOf(out) : slotsOf(rest);
      const incoming = into ? namedGarments(into) : namedGarments(out).filter((g) => g.colours.length);
      if (incoming.length) move.garments = incoming;
    }
  } else if (has && different && !move.occasion) move.act = "different";
  else {
    move.garments = namedGarments(rest);
    if (pieces.owned) move.owned = { garment: pieces.owned.garment.key, colour: findColours(pieces.owned.describedAs)[0] ?? null };
    const named = pieces.wanted.map((g) => g.slot);
    if (!has && pieces.wanted.length && ANY_THIS.test(text)) {
      move.aboutViewing = true;
    } else if (!pieces.owned && named.length && (/\b(?:just|only)\b/.test(rest) || (named.length > 1 && !/\b(?:look|outfit)\b/.test(rest)))) move.onlySlots = named;
    else move.addSlots = named.filter((s) => !CORE_SLOTS.includes(s));
    if (!ctx.previous) move.act = "new";
  }

  // Colours. A colour tied to a garment, or describing something they own, isn't a general preference.
  const colours = readColours(move.owned?.colour ? text.replace(move.owned.colour, " ") : text);
  const tied = move.garments.flatMap((g) => g.colours);
  move.avoidColours = colours.avoided;
  move.likeColours = colours.liked.filter((c) => !tied.includes(c));

  const said = JSON.stringify({ ...move, act: "", look: null }) !== JSON.stringify({ ...NO_MOVE, act: "", look: null });
  return said || move.act === "different" || move.act === "swap" ? move : { ...move, act: "unclear" };
}

/** Reads one message on its own into a brief. Used by Studio, tests and anywhere without a conversation. */
export async function readBrief(message: string): Promise<Brief> {
  const plan = planTurn(readMove(message, { previous: null, looks: [], focus: 0, viewing: null }), { previous: null, looks: [], focus: 0, viewing: null });
  return "brief" in plan ? plan.brief : { occasion: null, budget: null, styles: [], avoidColours: [], formality: 2 };
}

export const ruleBasedStylist = { name: "rule-based (no AI)", readBrief };
