// Plans people name that aren't one of the store's occasions: an offsite, a trip, a client dinner.
// Each maps to an occasion and dress code. Where the answer would change the outfit, Muse asks one question first.
import type { Occasion, Style } from "./types";

export type EventId = "offsite" | "client-dinner" | "interview" | "presentation" | "trip" | "party" | "brunch" | "college" | "airport";

export interface Dress {
  occasion: Occasion;
  formality: number;
  notFormal?: boolean;
  styles?: Style[];
}
interface EventInfo {
  /** "Three options for your office offsite." */
  label: string;
  words: RegExp;
  dress?: Dress;
  ask?: { question: string; answers: { option: string; words: RegExp; dress: Dress }[] };
}

export const EVENTS: Record<EventId, EventInfo> = {
  offsite: {
    label: "your office offsite",
    words: /\b(?:off-?\s?site|team (?:outing|retreat|trip|day out)|company (?:retreat|outing|trip)|work (?:retreat|trip))\b/,
    ask: {
      question: "Sounds fun. Will it be mostly casual activities, or do you also have a client dinner planned?",
      // The mixed answer is checked first: "activities and a dinner" is both.
      answers: [
        { option: "A bit of both", words: /\b(?:both|mix|bit of each|as well|and (?:a |then )?(?:a )?(?:client )?dinner|activities.*dinner|dinner.*activities)\b/, dress: { occasion: "office", formality: 3, notFormal: true, styles: ["smart-casual"] } },
        { option: "Mostly casual activities", words: /\b(?:casual|activit(?:y|ies)|games|trek|hike|resort|pool|outdoors?|relaxed|sports?|no dinner|just us|only (?:the )?team)\b/, dress: { occasion: "casual", formality: 2, styles: ["smart-casual"] } },
        { option: "There's a client dinner too", words: /\b(?:clients?|dinner|formal|yes|leadership|presentation|smart)\b/, dress: { occasion: "office", formality: 4, notFormal: true } },
      ],
    },
  },
  "client-dinner": { label: "a client dinner", words: /\b(?:client|business|work|team|office) (?:dinner|lunch|drinks)\b/, dress: { occasion: "office", formality: 4, notFormal: true } },
  interview: { label: "your interview", words: /\binterviews?\b/, dress: { occasion: "office", formality: 4, styles: ["business-formal"] } },
  presentation: { label: "your presentation", words: /\b(?:presentation|pitch|conference|seminar|panel)\b/, dress: { occasion: "office", formality: 4 } },
  trip: { label: "your trip", words: /\b(?:trip|vacation|holiday|getaway|travel(?:l?ing)?|beach|goa|road ?trip)\b/, dress: { occasion: "casual", formality: 2 } },
  airport: { label: "a day of travel", words: /\b(?:airport|flight|long drive|train journey)\b/, dress: { occasion: "casual", formality: 1, styles: ["athleisure"] } },
  brunch: { label: "brunch", words: /\b(?:brunch|coffee|lunch with)\b/, dress: { occasion: "casual", formality: 2, styles: ["smart-casual"] } },
  college: { label: "college", words: /\b(?:college|campus|class(?:es)?|fresher'?s)\b/, dress: { occasion: "casual", formality: 1 } },
  party: { label: "a party", words: /\b(?:party|birthday|new year'?s?(?: eve)?|clubbing|night out|concert)\b/, dress: { occasion: "date", formality: 3 } },
};

export const isEvent = (v: unknown): v is EventId => typeof v === "string" && Object.hasOwn(EVENTS, v);
const IDS = Object.keys(EVENTS) as EventId[];

/** What this message says about their plans. `pending` is the event we asked about last turn, if any. */
export function readEvent(text: string, pending: EventId | null): { event: EventId; dress: Dress | null } | null {
  const t = text.toLowerCase().replace(/’/g, "'");
  const settle = (id: EventId) => {
    const { dress, ask } = EVENTS[id];
    // "Office offsite" alone doesn't say which kind, so the event's own words don't count as an answer.
    const rest = t.replace(EVENTS[id].words, " ");
    return dress ?? ask?.answers.find((a) => rest.includes(a.option.toLowerCase()) || a.words.test(rest))?.dress ?? null;
  };
  const named = IDS.find((id) => EVENTS[id].words.test(t));
  // Answering "a client dinner too" is still about the offsite.
  if (pending) return { event: pending, dress: settle(pending) ?? (/\b(?:surprise|not sure|don't know|either|anything)\b/.test(t) ? EVENTS[pending].ask!.answers[0].dress : null) };
  return named ? { event: named, dress: settle(named) } : null;
}
