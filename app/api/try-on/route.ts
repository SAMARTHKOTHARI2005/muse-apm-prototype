// An AI preview of the shopper wearing a look. Off unless the server has a provider: see lib/ai/try-on.ts.
// The photo is passed on for this one request and never saved or logged here.
import { garmentPhoto, tryOnProvider } from "@/lib/ai/try-on";
import { getProduct, sells } from "@/lib/catalogue";
import { forMerchant, liveMerchant } from "@/lib/server/live";
import type { Product } from "@/lib/types";

const LIMIT = 3_000_000;

export async function GET(): Promise<Response> {
  const p = tryOnProvider();
  return Response.json({ ai: !!p, sentTo: p?.sentTo ?? null });
}

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const live = liveMerchant(body);
  const no = (status: number, error: string, message: string) => Response.json({ error, message }, { status });
  if (!live) return no(400, "merchant", "Unknown merchant");
  if (!live.settings.tryOn || live.settings.paused) return no(403, "off", "This store has turned off try-on.");
  if (body!.consent !== true) return no(400, "consent", "Agree to share the photo first.");
  const provider = tryOnProvider();
  if (!provider) return no(501, "not-connected", "AI photo previews aren't connected in this demo.");
  const photo = typeof body!.photo === "string" && body!.photo.length <= LIMIT ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(body!.photo) : null;
  if (!photo) return no(400, "photo", "Use a JPG, PNG or WebP photo.");
  return forMerchant(live.merchant, async () => {
    const ids = Array.isArray(body!.ids) ? body!.ids.slice(0, 5) : [];
    const items = ids.filter((id): id is string => typeof id === "string" && sells(live.merchant, id)).map((id) => getProduct(id)).filter((p): p is Product => !!p);
    if (!items.length || items.length !== ids.length) return no(400, "products", "Those pieces aren't in this store.");
    try {
      const out = await provider.preview({ mimeType: photo[1], data: photo[2] }, await Promise.all(items.map(async (product) => ({ product, photo: await garmentPhoto(product) }))));
      return Response.json({ picture: `data:${out.mimeType};base64,${out.data}` });
    } catch {
      return no(502, "failed", "The preview didn't come back. Your photo wasn't kept. Try again.");
    }
  });
}
