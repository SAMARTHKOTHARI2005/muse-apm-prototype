// Thin Gemini REST client. Server-only: the key is read from the environment and never sent to the browser.
// Kept provider-specific on purpose; everything above this file talks in our own types.

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export const TEXT_MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";
export const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";

export class AiUnavailable extends Error {}

export function hasGeminiKey(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

interface GenerateResponse {
  candidates?: { content?: { parts?: ({ text?: string } & { inlineData?: { mimeType: string; data: string } })[] }; finishReason?: string }[];
  error?: { message?: string; status?: string };
}

async function generate(model: string, body: object, timeoutMs: number): Promise<GenerateResponse> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiUnavailable("no GEMINI_API_KEY set");
  const res = await fetch(`${BASE}/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((e: unknown) => {
    throw new AiUnavailable(e instanceof Error && e.name === "TimeoutError" ? "timed out" : "network error");
  });
  const json = (await res.json().catch(() => ({}))) as GenerateResponse;
  if (!res.ok) throw new AiUnavailable(res.status === 429 ? "rate limited" : `HTTP ${res.status}: ${json.error?.message ?? "error"}`);
  return json;
}

/**
 * Asks for JSON that follows `schema` (OpenAPI-style subset Gemini accepts).
 * Returns parsed JSON or throws AiUnavailable. Callers must still validate every field.
 */
export async function generateJson<T = unknown>(opts: {
  system: string;
  user: string;
  schema: object;
  timeoutMs?: number;
  temperature?: number;
}): Promise<T> {
  const json = await generate(
    TEXT_MODEL,
    {
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: [{ role: "user", parts: [{ text: opts.user }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: opts.schema,
        temperature: opts.temperature ?? 0.2,
      },
    },
    opts.timeoutMs ?? 8000,
  );
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AiUnavailable("model did not return JSON");
  }
}

/** Image generation or editing. Returns the first image part as base64, or throws AiUnavailable. */
export async function generateImage(parts: Part[], timeoutMs = 60000): Promise<{ mimeType: string; data: string }> {
  const json = await generate(
    IMAGE_MODEL,
    { contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["IMAGE", "TEXT"] } },
    timeoutMs,
  );
  const image = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!image) throw new AiUnavailable(`no image returned (${json.candidates?.[0]?.finishReason ?? "unknown"})`);
  return image;
}
