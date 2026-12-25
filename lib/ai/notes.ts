// Gemini writes the stylist's words for looks the outfit engine has already chosen and checked.
// It sees only those products. Its text may not contain numbers or prices: the UI shows those from code.
import { explainLook, lookTitle } from "@/lib/explain";
import { OCCASIONS } from "@/lib/occasions";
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

const SYSTEM = `You are Muse, the in-store stylist for Urban Theory, a contemporary Indian menswear label.
Voice: warm, confident, concise, specific. Like a good stylist, not a salesperson. No emojis, no exclamation marks.
Hard rules:
- Talk only about the pieces listed for each look. Never mention other products, brands or celebrities.
- Never write numbers, prices, discounts, sizes, stock or delivery promises. The page shows those.
- Do not claim fabric, fit or care details unless they are in the data.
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
    b.occasion && `occasion: ${OCCASIONS[b.occasion].label}`,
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
  message: string,
): Promise<{ opener: string | null; looks: LookWords[]; usedAi: boolean[] }> {
  const user = [
    `Shopper said: """${message.slice(0, 400)}"""`,
    `Brief: ${briefSummary(brief) || "no details"}`,
    ...(brief.fit || brief.palette ? [`Shopper profile: prefers a ${brief.fit ?? "regular"} fit${brief.palette ? `; colours that suit their skin tone: ${brief.palette.join(", ")}` : ""}. Mention fit or colour only where it is true for the pieces.`] : []),
    ...looks.map((items, i) => `Look ${i + 1}:\n${items.map((p) => `- ${describe(p)}`).join("\n")}`),
    `Write one title and note per look, in the same order (${looks.length} looks).`,
  ].join("\n\n");

  const out = await generateJson<{ opener?: unknown; looks?: { title?: unknown; note?: unknown }[] }>({
    system: SYSTEM,
    user,
    schema: SCHEMA,
    temperature: 0.6,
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
