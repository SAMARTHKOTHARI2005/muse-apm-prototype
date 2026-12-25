// Reads one inspiration picture. It is passed to Gemini for this request only, and never saved or logged here.
import { hasGeminiKey } from "@/lib/ai/gemini";
import { readPicture } from "@/lib/ai/picture";
import { liveMerchant } from "@/lib/server/live";

const LIMIT = 2_000_000;

/** Lets the page say up front whether pictures can be read by AI here. */
export async function GET(): Promise<Response> {
  return Response.json({ ai: hasGeminiKey() });
}

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const live = liveMerchant(body);
  if (!live) return Response.json({ error: "Unknown merchant" }, { status: 400 });
  if (!live.settings.uploads || live.settings.paused) return Response.json({ error: "off", message: "This store has turned off picture uploads." }, { status: 403 });
  if (body!.consent !== true) return Response.json({ error: "consent", message: "Agree to share the picture first." }, { status: 400 });
  const found = typeof body!.image === "string" && body!.image.length <= LIMIT ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(body!.image) : null;
  if (!found) return Response.json({ error: "image", message: "Use a JPG, PNG or WebP picture." }, { status: 400 });
  if (!hasGeminiKey()) return Response.json({ error: "no-ai", message: "Picture reading isn't connected here." }, { status: 503 });
  try {
    const seen = await readPicture({ mimeType: found[1], data: found[2] });
    return seen ? Response.json({ seen }) : Response.json({ error: "nothing", message: "I couldn't make out any clothes in that picture. Try one where the outfit is clearer." }, { status: 422 });
  } catch {
    return Response.json({ error: "busy", message: "The picture reader is busy right now." }, { status: 503 });
  }
}
