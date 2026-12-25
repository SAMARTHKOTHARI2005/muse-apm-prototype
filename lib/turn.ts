// One shopper message = one Move. Gemini or the keyword rules read the words into a Move; this file carries it out.
// Everything here is plain code, so "keep the shirt" keeps the shirt whichever reader understood it.
import { getProduct, totalFor } from "./catalogue";
import { EVENTS, type Dress, type EventId } from "./events";
import { CORE_SLOTS, GARMENTS, isKind, SLOT_ORDER, tradition } from "./garments";
import { OCCASIONS } from "./occasions";
import type { BuildOptions } from "./outfits";
import { TAGGED } from "./styles";
import type { Brief, Direction, Occasion, Product, Slot, Style } from "./types";

export type Topic = "size" | "price" | "why" | "stock" | "compare" | "other";

export interface Move {
  /** new: a fresh request. update: adjust the whole look. swap: change some pieces, keep the rest. different: other options. */
  act: "new" | "update" | "swap" | "different" | "question" | "unclear";
  look: number | null; // which look they mean, 1-based
  occasion: Occasion | null;
  /** A plan they named, and the dress code it settles on. Null dress means we need to ask. */
  event: EventId | null;
  dress: Dress | null;
  budget: number | null;
  direction: Direction | null;
  styles: Style[];
  formality: number | null;
  notFormal: boolean;
  mood: "relaxed" | "dressier" | null;
  price: "cheaper" | "premium" | null;
  likeColours: string[];
  avoidColours: string[];
  /** "I don't like this colour" with no colour named. */
  avoidThisColour: boolean;
  garments: { garment: string; colours: string[] }[];
  /** They want just these pieces, not a full look. */
  onlySlots: Slot[];
  addSlots: Slot[];
  removeSlots: Slot[];
  /** For swap: pieces to change, and pieces they said to keep. */
  change: Slot[];
  keep: Slot[];
  owned: { garment: string; colour: string | null } | null;
  /** "this shirt" while looking at a product page. */
  aboutViewing: boolean;
  fabrics: string[];
  goal: "taller" | null;
  vibe: string | null;
  topic: Topic | null;
}

export const NO_MOVE: Move = {
  act: "update", look: null, occasion: null, event: null, dress: null, budget: null, direction: null, styles: [], formality: null, notFormal: false, mood: null, price: null,
  likeColours: [], avoidColours: [], avoidThisColour: false, garments: [], onlySlots: [], addSlots: [], removeSlots: [], change: [], keep: [],
  owned: null, aboutViewing: false, fabrics: [], goal: null, vibe: null, topic: null,
};

export interface TurnContext {
  previous: Brief | null;
  /** The looks on screen, as product IDs. */
  looks: string[][];
  /** Which look they last touched, 0-based. */
  focus: number;
  /** The product page they are on. */
  viewing: Product | null;
}

export type Plan =
  | { do: "ask"; brief: Brief; about: "occasion" | "direction" | "event" }
  | { do: "stretch"; brief: Brief; top: number }
  | { do: "answer"; brief: Brief; topic: Topic; look: string[] }
  | { do: "unclear" }
  /** Understood, but the looks on screen already are that. */
  | { do: "same"; brief: Brief }
  | { do: "looks"; brief: Brief; options: BuildOptions; note: LookNote };

/** What changed, so the reply can say it truthfully. */
export interface LookNote {
  kept: string[];
  changed: Slot[];
  price: "cheaper" | "premium" | null;
  droppedColour: string | null;
}

const slotOf = (key: string): Slot | undefined => GARMENTS.find((g) => g.key === key)?.slot;
const uniq = <T,>(xs: T[]) => [...new Set(xs)];
const ordered = (slots: Slot[]) => SLOT_ORDER.filter((s) => slots.includes(s));
const productsIn = (ids: string[]) => ids.map((id) => getProduct(id)).filter((p): p is Product => !!p);

function setSlots(b: Brief, slots: Slot[]) {
  const o = ordered(slots);
  if (o.length === CORE_SLOTS.length && CORE_SLOTS.every((s) => o.includes(s))) delete b.slots;
  else b.slots = o;
}

function setGarments(b: Brief, garments: Move["garments"]) {
  const kinds = { ...b.kinds };
  const kindColours = { ...b.kindColours };
  for (const g of garments) {
    const slot = slotOf(g.garment);
    if (!slot) continue;
    kinds[slot] = g.garment;
    if (g.colours.length) kindColours[slot] = g.colours;
    else delete kindColours[slot];
  }
  tidy(b, kinds, kindColours);
}

function tidy(b: Brief, kinds: Brief["kinds"], kindColours: Brief["kindColours"]) {
  if (kinds && Object.keys(kinds).length) b.kinds = kinds;
  else delete b.kinds;
  if (kindColours && Object.keys(kindColours).length) b.kindColours = kindColours;
  else delete b.kindColours;
}

const isDirectionTop = (key: string | undefined, d: Direction) => {
  const indian = key === "kurta";
  return d === "contemporary" ? !indian : indian || key === undefined;
};

/** The parts of a brief that describe one request. Budget and dislikes describe the shopper, so they survive a change of occasion. */
function startAgain(previous: Brief | null): Brief {
  return { occasion: null, budget: previous?.budget ?? null, styles: [], avoidColours: previous?.avoidColours ?? [], formality: 2 };
}

/** A starting brief for "build a look around this piece": the occasion whose dress code is closest to it. */
export function briefAround(p: Product): Brief {
  const festive = tradition(p) === 2 && p.occasions.includes("festive");
  const nearest = [...p.occasions].sort((a, b) => Math.abs(OCCASIONS[a].formality - p.formality) - Math.abs(OCCASIONS[b].formality - p.formality))[0];
  const slots = p.slot === "layer" ? ordered([...CORE_SLOTS, "layer"]) : undefined;
  return { occasion: festive ? "festive" : (nearest ?? null), budget: null, styles: p.styles.filter((s) => TAGGED.includes(s)), avoidColours: [], formality: p.formality, pinned: [p.id], ...(slots ? { slots } : {}) };
}

export function planTurn(move: Move, ctx: TurnContext): Plan {
  const prev = ctx.previous;
  // "This shirt" with no product open: treat it as something they already have in mind, and dress around it.
  if (move.aboutViewing && !ctx.viewing && !ctx.looks.length && !move.owned && move.garments.length) {
    const [mine, ...wanted] = move.garments;
    move = { ...move, garments: wanted, owned: { garment: mine.garment, colour: mine.colours[0] ?? null }, aboutViewing: false };
  }
  const focusIds = ctx.looks[(move.look ?? ctx.focus + 1) - 1] ?? ctx.looks[0] ?? [];
  const focusItems = productsIn(focusIds);
  const has = focusItems.length > 0;

  if (move.act === "question" && move.topic && has && prev) return { do: "answer", brief: prev, topic: move.topic, look: focusIds };

  // A different occasion is a new request: a shirt they wanted for the office says nothing about a wedding.
  const newOccasion = (!!move.occasion && !!prev?.occasion && move.occasion !== prev.occasion) || (!!move.event && !!prev && prev.event !== move.event && ctx.looks.length > 0);
  const fresh = !prev || move.act === "new" || newOccasion;
  const b: Brief = fresh ? startAgain(prev) : structuredClone(prev);
  delete b.exclude;

  if (move.budget !== null) b.budget = move.budget;
  if (move.occasion && (fresh || move.occasion !== b.occasion)) {
    b.occasion = move.occasion;
    b.formality = OCCASIONS[move.occasion].formality;
  } else if (fresh) b.formality = move.styles.includes("streetwear") ? 1 : 2;
  if (move.event) {
    b.event = move.event;
    if (move.dress) {
      Object.assign(b, { occasion: move.dress.occasion, formality: move.formality ?? move.dress.formality });
      if (move.dress.notFormal) b.notFormal = true;
      if (move.dress.styles && !move.styles.length) b.styles = move.dress.styles;
    }
  } else if (move.occasion) delete b.event;
  if (move.styles.length) b.styles = move.styles;
  if (move.formality !== null && (fresh || !b.occasion)) b.formality = move.formality;
  if (move.fabrics.length) b.fabrics = move.fabrics;
  if (move.goal) b.goal = move.goal;
  if (move.vibe) b.vibe = move.vibe;

  // "A bit of both" answers the question about their plans, not modern against traditional.
  if (move.direction && !(prev?.event && !prev.occasion && move.dress)) {
    b.direction = move.direction;
    // "More traditional" beats an earlier "shirt", unless they said both together.
    if (!move.garments.some((g) => slotOf(g.garment) === "top") && !isDirectionTop(b.kinds?.top, move.direction)) {
      const kinds = { ...b.kinds };
      const kindColours = { ...b.kindColours };
      delete kinds.top;
      delete kindColours.top;
      tidy(b, kinds, kindColours);
    }
    b.pinned = b.pinned?.filter((id) => { const p = getProduct(id); return p && (p.slot !== "top" || (move.direction === "contemporary" ? tradition(p) < 2 : tradition(p) > 0)); });
  }

  if (move.notFormal || move.mood === "relaxed") {
    const implied = !!b.occasion && !prev && move.mood !== "relaxed";
    b.formality = Math.max(1, Math.min(b.formality, move.mood === "relaxed" ? b.formality - 1 : 3));
    // Only worth remembering when the lower number doesn't already show it.
    if (!(implied && b.formality < OCCASIONS[b.occasion!].formality)) b.notFormal = true;
  }
  if (move.mood === "dressier") {
    b.formality = Math.min(5, Math.max(b.formality + 1, b.occasion ? OCCASIONS[b.occasion].formality : 0));
    delete b.notFormal;
  }

  // Colours. "This colour" means the piece that carries the look: its accent, or the lead piece if everything is neutral.
  let offender: Product | undefined;
  if (move.avoidThisColour && has) offender = focusItems.find((p) => !p.neutral) ?? focusItems[0];
  const avoid = offender ? [...move.avoidColours, offender.colour] : move.avoidColours;
  if (avoid.length) {
    b.avoidColours = uniq([...b.avoidColours, ...avoid]);
    b.likeColours = b.likeColours?.filter((c) => !avoid.includes(c));
  }
  if (move.likeColours.length) {
    b.likeColours = move.likeColours;
    b.avoidColours = b.avoidColours.filter((c) => !move.likeColours.includes(c));
  }
  if (!b.likeColours?.length) delete b.likeColours;

  if (move.owned) {
    const slot = slotOf(move.owned.garment);
    if (slot) {
      b.owned = { slot, garment: move.owned.garment, colour: move.owned.colour };
      const named = move.garments.map((g) => slotOf(g.garment)).filter((s): s is Slot => !!s);
      setSlots(b, named.length ? named : CORE_SLOTS.filter((s) => s !== slot));
    }
  }

  // Which pieces change, and which stay exactly as they are.
  let change: Slot[] = [];
  if (has && !fresh) {
    const lookSlots = focusItems.map((p) => p.slot);
    if (move.act === "swap") change = move.change.length ? move.change : move.keep.length ? lookSlots.filter((s) => !move.keep.includes(s)) : move.garments.map((g) => slotOf(g.garment)!).filter(Boolean);
    if (move.addSlots.length) change = uniq([...change, ...move.addSlots]);
    if (offender && !change.length) change = [offender.slot];
    // A colour they've ruled out can't stay in the look just because they only mentioned another piece.
    if (change.length) change = uniq([...change, ...focusItems.filter((p) => b.avoidColours.includes(p.colour)).map((p) => p.slot)]);
    change = change.filter((s) => !move.keep.includes(s));
  }
  const swapping = change.length > 0;
  const kept = swapping ? focusItems.filter((p) => !change.includes(p.slot) && !move.removeSlots.includes(p.slot)) : [];

  if (move.garments.length) setGarments(b, move.garments);
  if (swapping) {
    setSlots(b, uniq([...kept.map((p) => p.slot), ...change]));
    // "Change the shoes" after "I want loafers" means they've moved on from loafers, unless they name them again.
    const named = move.garments.map((g) => slotOf(g.garment));
    const kinds = { ...b.kinds };
    const kindColours = { ...b.kindColours };
    for (const s of change) if (!named.includes(s) && b.kinds?.[s] && !move.addSlots.includes(s)) { delete kinds[s]; delete kindColours[s]; }
    tidy(b, kinds, kindColours);
  } else if (move.onlySlots.length) setSlots(b, move.onlySlots);
  else if (!move.owned && (move.garments.length || move.addSlots.length)) {
    setSlots(b, uniq([...(b.slots ?? CORE_SLOTS), ...move.garments.map((g) => slotOf(g.garment)!), ...move.addSlots]));
  }
  if (move.removeSlots.length) {
    const left = (b.slots ?? CORE_SLOTS).filter((s) => !move.removeSlots.includes(s));
    if (left.length) setSlots(b, left);
    const kinds = { ...b.kinds };
    for (const s of move.removeSlots) delete kinds[s];
    tidy(b, kinds, b.kindColours);
  }

  // Pieces they asked to keep stay kept until they let go. Pieces that merely weren't mentioned are held for this turn only.
  let pinned = b.pinned ?? [];
  if (move.keep.length && has) pinned = uniq([...pinned.filter((id) => !move.keep.includes(getProduct(id)!.slot)), ...focusItems.filter((p) => move.keep.includes(p.slot)).map((p) => p.id)]);
  if (move.aboutViewing && ctx.viewing && !has) {
    pinned = [ctx.viewing.id];
    const around = briefAround(ctx.viewing);
    if (!b.occasion) Object.assign(b, { occasion: around.occasion, formality: around.formality, styles: b.styles.length ? b.styles : around.styles });
    const kinds = { ...b.kinds };
    delete kinds[ctx.viewing.slot];
    tidy(b, kinds, b.kindColours);
    setSlots(b, uniq([...CORE_SLOTS, ctx.viewing.slot]));
  }
  pinned = pinned.filter((id) => {
    const p = getProduct(id);
    return p && !change.includes(p.slot) && !b.avoidColours.includes(p.colour) && !move.removeSlots.includes(p.slot) && (!b.kinds?.[p.slot] || isKind(p, b.kinds[p.slot]));
  });
  if (pinned.length) b.pinned = pinned;
  else delete b.pinned;

  // A plan that could go two ways, like an offsite: one question, unless they've since told us how dressy it is.
  if (b.event && !b.occasion && EVENTS[b.event].ask) {
    if (!prev?.event && move.formality === null && !move.mood) return { do: "ask", brief: b, about: "event" };
    Object.assign(b, EVENTS[b.event].ask!.answers[0].dress);
  }

  // Nothing to go on, or a big occasion with no steer: ask once, then get on with it.
  const askedBefore = !!prev && !ctx.looks.length;
  const steer = !!(b.kinds || b.slots || b.owned || b.pinned || b.likeColours || b.direction || b.styles.length || b.fabrics || b.goal || b.vibe);
  if (!b.occasion && !steer) return { do: "ask", brief: b, about: "occasion" };
  if ((b.occasion === "engagement" || b.occasion === "festive") && !steer && b.budget === null && !askedBefore && !has && !move.notFormal) return { do: "ask", brief: b, about: "direction" };

  const options: BuildOptions = {};
  if (kept.length) options.hold = kept.map((p) => p.id);
  if (has && !fresh && !swapping && move.act !== "different" && !move.direction) options.near = focusIds;

  if (swapping) {
    // Don't offer back the piece they just rejected, in this turn or the next.
    const rejected = focusItems.filter((p) => change.includes(p.slot)).map((p) => p.id);
    const earlier = (prev?.exclude ?? []).filter((id) => change.includes(getProduct(id)?.slot as Slot));
    if (rejected.length) b.exclude = uniq([...earlier, ...rejected]);
    if (move.price) options.priceAim = Object.fromEntries(focusItems.filter((p) => change.includes(p.slot)).map((p) => [p.slot, move.price === "cheaper" ? { below: p.price } : { above: p.price }]));
  } else if (move.act === "different") {
    const slot = (b.slots ?? CORE_SLOTS).find((s) => !pinned.some((id) => getProduct(id)?.slot === s)) ?? "top";
    b.exclude = uniq([...(prev?.exclude ?? []), ...ctx.looks.flat().filter((id) => getProduct(id)?.slot === slot)]).filter((id) => !pinned.includes(id));
  } else if (move.price === "cheaper" && move.budget === null && ctx.looks.length) {
    const dearest = Math.max(...ctx.looks.map((ids) => totalFor(ids)));
    b.budget = Math.floor((Math.min(b.budget ?? Infinity, dearest) * 0.9) / 100) * 100;
  } else if (move.price === "premium" && ctx.looks.length) {
    const dearest = Math.max(...ctx.looks.map((ids) => totalFor(ids)));
    options.rich = true;
    options.minTotal = dearest + 1;
    if (b.budget !== null && b.budget < dearest * 1.15) return { do: "stretch", brief: b, top: dearest };
  }
  if (move.price === "premium") options.rich = true;

  // They said something, but nothing we can act on.
  if (move.act === "unclear" && !askedBefore) return { do: "unclear" };
  if (prev && has && !fresh && !swapping && move.act !== "different" && !move.price && JSON.stringify({ ...b, exclude: undefined }) === JSON.stringify({ ...prev, exclude: undefined }))
    return move.mood || move.direction || move.notFormal || move.avoidColours.length || move.likeColours.length || move.styles.length || move.occasion ? { do: "same", brief: b } : { do: "unclear" };

  return { do: "looks", brief: b, options, note: { kept: kept.map((p) => p.id), changed: change, price: has ? move.price : null, droppedColour: offender?.colour ?? null } };
}
