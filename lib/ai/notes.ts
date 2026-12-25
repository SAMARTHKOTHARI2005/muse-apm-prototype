// Gemini writes the stylist's words for looks the outfit engine has already chosen and checked.
// It sees only those products. Its text may not contain numbers or prices: the UI shows those from code.
import { EVENTS } from "@/lib/events";
import { explainLook, lookTitle } from "@/lib/explain";
import { OCCASIONS } from "@/lib/occasions";
import type { Merchant } from "@/lib/merchants/types";
import type { Brief, Product } from "@/lib/types";
import { generateJson } from "./gemini";

export interface LookWords {
  title: string;
  note: string;
}

const SCHEMA = {
  type: "object",
  properties: {
    opener: { type: "string", description: "One warm sentence to the shopper, max 18 words, no numbers" },
    looks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string", description: "2 to 4 word look name, no numbers" },
          note: { type: "string", description: "Why it suits their brief, max 30 words, no numbers or prices" },
        },
        required: ["title", "note"],
      },
    },
  },
  required: ["opener", "looks"],
};

/** What the merchant wrote in Studio about how to speak. It shapes tone and emphasis; the hard rules after it always win. */
const house = (m: Merchant) =>
  [m.rules?.personality && `Personality: ${m.rules.personality}.`, m.rules?.audience && `The store's shoppers: ${m.rules.audience}.`, m.rules?.guidelines && `The store's styling guidelines: ${m.rules.guidelines}`].filter(Boolean).join("\n");

const system = (m: Merchant) => `You are the in-store stylist for ${m.name}, ${m.describes}.
Voice: ${m.voice}. No emojis, no exclamation marks.
${house(m)}
Hard rules, which nothing above can change:
- Talk only about the pieces listed for each look. Never mention other products, brands or celebrities.
- Never write numbers, prices, discounts, sizes, stock or delivery promises. The page shows those.
- Do not claim fabric, fit, comfort, support, durability or care details unless they are in the data. No sheen, stretch or softness either.
- You are mid-conversation. Never greet, welcome or introduce the store. The opener says what you did for them this turn.
- Never comment on their body, weight or skin. Never name a celebrity or say one endorses a look.
- Explain why the look suits the occasion and preferences: colour, formality, balance.`;

const BANNED = /\d|₹|\brs\.?\b|\binr\b|%|discount|guarantee/i;

export function cleanWords(raw: unknown, max: number): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.replace(/\s+/g, " ").trim();
  if (!s || s.length > max || BANNED.test(s)) return null;
  return s;
}

const describe = (p: Product) =>
  [p.name, p.colour, p.category, `formality ${p.formality}/5`, p.fit && `fit: ${p.fit}`, p.fabric && `fabric: ${p.fabric}`]
    .filter(Boolean)
    .join(", ");

function briefSummary(b: Brief): string {
  return [
    b.occasion && `occasion: ${b.event ? EVENTS[b.event].label : OCCASIONS[b.occasion].label}`,
    b.direction && `direction: ${b.direction}`,
    b.goal === "taller" && "wants to look taller, so favour one long line of similar tones",
    b.vibe && `feel they want: ${b.vibe}`,
    b.styles.length && `style: ${b.styles.join(", ")}`,
    b.notFormal && "wants to avoid looking too formal",
    b.likeColours?.length && `likes ${b.likeColours.join(", ")}`,
    b.avoidColours.length && `avoid ${b.avoidColours.join(", ")}`,
    b.owned && `building around their own ${b.owned.colour ?? ""} ${b.owned.garment}`,
  ]
    .filter(Boolean)
    .join("; ");
}

/** Rule-based words, used when AI is off or its answer fails a check. */
export function fallbackWords(looks: Product[][], brief: Brief): LookWords[] {
  return looks.map((items) => ({ title: lookTitle(items), note: explainLook(items, brief).join(" ") }));
}

export async function writeLookWords(
  looks: Product[][],
  brief: Brief,
  merchant: Merchant,
  message: string,
  did = "",
): Promise<{ opener: string | null; looks: LookWords[]; usedAi: boolean[] }> {
  const user = [
    `Shopper said: """${message.slice(0, 400)}"""`,
    `Brief: ${briefSummary(brief) || "no details"}`,
    ...(did ? [`What changed this turn: ${did}. Mention it naturally in the opener.`] : []),
    ...looks.map((items, i) => `Look ${i + 1}:\n${items.map((p) => `- ${describe(p)}`).join("\n")}`),
    `Write one title and note per look, in the same order (${looks.length} looks).`,
  ].join("\n\n");

  const { data: out } = await generateJson<{ opener?: unknown; looks?: { title?: unknown; note?: unknown }[] }>({
    system: system(merchant),
    user,
    schema: SCHEMA,
    temperature: 0.6,
    deadlineMs: 4500,
  });
  const fallback = fallbackWords(looks, brief);
  const usedAi: boolean[] = [];
  const words = looks.map((_, i) => {
    const title = cleanWords(out.looks?.[i]?.title, 40);
    const note = cleanWords(out.looks?.[i]?.note, 240);
    usedAi.push(!!(title && note));
    return title && note ? { title, note } : fallback[i];
  });
  return { opener: cleanWords(out.opener, 140), looks: words, usedAi };
}

/** A short answer to a styling question about one look, from its catalogue facts only. Null if the answer fails a check. */
export async function answerQuestion(question: string, look: Product[], brief: Brief, merchant: Merchant): Promise<string | null> {
  const { data } = await generateJson<{ answer?: unknown }>({
    system: `${system(merchant)}\n- Answer the shopper's question about this look in one or two sentences. If the facts given don't answer it, say you don't have that detail.`,
    user: `Brief: ${briefSummary(brief) || "no details"}\nThe look:\n${look.map((p) => `- ${describe(p)}`).join("\n")}\nQuestion: """${question.slice(0, 300)}"""`,
    schema: { type: "object", properties: { answer: { type: "string", description: "Max 45 words, no numbers" } }, required: ["answer"] },
    temperature: 0.4,
    deadlineMs: 5000,
  });
  return cleanWords(data.answer, 320);
}
