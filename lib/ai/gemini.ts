// Thin Gemini REST client. Server-only: the key is read from the environment and never sent to the browser.
// Kept provider-specific on purpose; everything above this file talks in our own types.

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

// Lighter models: free, quick, and far less often overloaded than the newest ones. The second is the backup.
// GEMINI_MODEL puts another model first.
export const TEXT_MODELS = [...new Set([process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"].filter((m): m is string => !!m))];
/** If the first model hasn't answered by now, ask the backup too and take whichever is first. */
const HEDGE_MS = 2000;
/** A model that said "overloaded" or "rate limited" goes to the back of the queue for this long. */
const REST_MS = 60_000;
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

async function generate(model: string, body: object, timeoutMs: number, cancel?: AbortSignal): Promise<GenerateResponse> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiUnavailable("no GEMINI_API_KEY set");
  const res = await fetch(`${BASE}/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
    signal: cancel ? AbortSignal.any([cancel, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs),
  }).catch((e: unknown) => {
    throw new AiUnavailable(e instanceof Error && e.name === "TimeoutError" ? "timed out" : "network error");
  });
  const json = (await res.json().catch(() => ({}))) as GenerateResponse;
  if (!res.ok) throw new AiUnavailable(res.status === 429 ? "rate limited" : `HTTP ${res.status}: ${json.error?.message ?? "error"}`);
  return json;
}

const restingUntil = new Map<string, number>();

/**
 * Runs `ask` on the first model and brings in the next one as soon as it fails or takes too long.
 * The first good answer wins and the rest are cancelled. Throws only when every model has failed.
 */
export async function firstToAnswer<T>(models: string[], ask: (model: string, cancel: AbortSignal) => Promise<T>, hedgeMs = HEDGE_MS): Promise<{ value: T; model: string }> {
  const now = Date.now();
  const rested = (m: string) => (restingUntil.get(m) ?? 0) <= now;
  const queue = [...models.filter(rested), ...models.filter((m) => !rested(m))];
  const cancel = new AbortController();
  return new Promise((resolve, reject) => {
    let next = 0;
    let running = 0;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const errors: string[] = [];
    const start = () => {
      clearTimeout(timer);
      if (settled || next >= queue.length) return;
      const model = queue[next++];
      running++;
      if (next < queue.length) timer = setTimeout(start, hedgeMs);
      ask(model, cancel.signal).then(
        (value) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          cancel.abort();
          resolve({ value, model });
        },
        (e: unknown) => {
          running--;
          if (settled) return;
          const why = e instanceof Error ? e.message : "error";
          errors.push(`${model}: ${why}`);
          if (/503|rate limited|timed out/.test(why)) restingUntil.set(model, Date.now() + REST_MS);
          if (next < queue.length) start();
          else if (!running) {
            settled = true;
            reject(new AiUnavailable(errors.join("; ").slice(0, 300)));
          }
        },
      );
    };
    start();
  });
}

/**
 * Asks for JSON that follows `schema` (OpenAPI-style subset Gemini accepts), trying the backup model if needed.
 * Returns parsed JSON or throws AiUnavailable. Callers must still validate every field.
 */
export async function generateJson<T = unknown>(opts: {
  system: string;
  user: string;
  schema: object;
  /** The longest this may take in all, backup included. After that the caller's rules take over. */
  deadlineMs?: number;
  temperature?: number;
}): Promise<{ data: T; model: string }> {
  const endsAt = Date.now() + (opts.deadlineMs ?? 7000);
  const body = {
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: [{ role: "user", parts: [{ text: opts.user }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: opts.schema, temperature: opts.temperature ?? 0.2 },
  };
  const { value, model } = await firstToAnswer(TEXT_MODELS, async (m, cancel) => {
    const json = await generate(m, body, Math.max(500, endsAt - Date.now()), cancel);
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new AiUnavailable("model did not return JSON");
    }
  });
  return { data: value, model };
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
