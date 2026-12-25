// AI photo try-on, kept behind one small interface so the image model can be changed without touching anything else.
// Image models cost money per picture, so nothing here runs unless TRY_ON_PROVIDER is set on the server.
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { Product } from "@/lib/types";
import { AiUnavailable } from "./gemini";

export interface Picture {
  mimeType: string;
  data: string;
}
export interface TryOnProvider {
  id: string;
  /** Who receives the photo, for the consent text. */
  sentTo: string;
  preview(person: Picture, garments: { product: Product; photo: Picture | null }[]): Promise<Picture>;
}

const PROMPT = (items: Product[]) => `Edit the first photo so the same person wears exactly these clothes and nothing else changes:
${items.map((p) => `- ${p.colour} ${p.name} (${[p.category, p.fabric, p.fit && `${p.fit} fit`].filter(Boolean).join(", ")})`).join("\n")}
The other images are the store's photos of these pieces: match their colour, pattern, collar and length.
Keep the person's face, hair, skin, body shape, pose, background and lighting exactly as they are. No text or logos.`;

const gemini: TryOnProvider = {
  id: "gemini",
  sentTo: "Google's Gemini",
  async preview(person, garments) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new AiUnavailable("no GEMINI_API_KEY set");
    const model = process.env.TRY_ON_MODEL ?? "gemini-3.1-flash-image";
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: PROMPT(garments.map((g) => g.product)) }, { inlineData: person }, ...garments.flatMap((g) => (g.photo ? [{ inlineData: g.photo }] : []))] }] }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new AiUnavailable(`HTTP ${res.status}`);
    const json = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: Picture }[] } }[] };
    const out = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
    if (!out) throw new AiUnavailable("no picture came back");
    return out;
  },
};

const PROVIDERS: Record<string, TryOnProvider> = { gemini };
/** Null unless whoever runs this server chose a provider and accepted its cost. */
export const tryOnProvider = (): TryOnProvider | null => PROVIDERS[process.env.TRY_ON_PROVIDER ?? ""] ?? null;

/** The store's own photo of a piece. Only files inside /public are read, never an address from a product record. */
export async function garmentPhoto(p: Product): Promise<Picture | null> {
  if (!p.image?.startsWith("/images/")) return null;
  const root = path.join(process.cwd(), "public", "images");
  const file = path.normalize(path.join(process.cwd(), "public", p.image));
  if (!file.startsWith(root + path.sep)) return null;
  const jpg = await readFile(file).then((b) => sharp(b).resize({ width: 640, withoutEnlargement: true }).flatten({ background: "#fff" }).jpeg({ quality: 85 }).toBuffer()).catch(() => null);
  return jpg && { mimeType: "image/jpeg", data: jpg.toString("base64") };
}
