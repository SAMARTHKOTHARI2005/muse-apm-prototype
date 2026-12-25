// Try-on on a fictional demo model. No uploads are accepted here by design.
import { AiUnavailable, hasGeminiKey } from "@/lib/ai/gemini";
import { getProduct, merchantOf } from "@/lib/catalogue";
import { DEMO_MODELS, modelStatus, tryOnLook } from "@/lib/try-on";

export async function GET(): Promise<Response> {
  return Response.json({ models: await modelStatus(), available: hasGeminiKey() });
}

export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  const modelId = typeof body?.modelId === "string" ? body.modelId : "";
  const ids: string[] = Array.isArray(body?.ids) ? body.ids.filter((id: unknown): id is string => typeof id === "string" && !!getProduct(id)).slice(0, 6) : [];
  if (new Set(ids.map(merchantOf)).size > 1) return Response.json({ error: "Those pieces are from different stores" }, { status: 400 });
  if (!DEMO_MODELS.some((m) => m.id === modelId) || !ids.length) return Response.json({ error: "Choose a demo model and a look" }, { status: 400 });

  const started = Date.now();
  try {
    const { url, cached } = await tryOnLook(modelId, ids);
    return Response.json({ url, cached, ms: Date.now() - started });
  } catch (e) {
    const reason = e instanceof AiUnavailable ? e.message : "generation failed";
    return Response.json({ error: "Try-on isn't available right now.", reason }, { status: 503 });
  }
}
