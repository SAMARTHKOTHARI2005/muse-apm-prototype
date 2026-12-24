// Virtual try-on on AI-generated demo models. Server-only.
// No shopper photos are accepted: the person is fictional, generated once and reused.
import { createHash } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { generateImage } from "./ai/gemini";
import { getProduct } from "./catalogue";
import type { Product } from "./types";

export interface DemoModel {
  id: string;
  name: string;
  build: string;
  prompt: string;
}

const BASE_OUTFIT = "a plain fitted white crew-neck t-shirt, light grey straight trousers and plain white sneakers";
const SET = "standing straight, facing the camera, arms relaxed at his sides, full body visible from head to shoes with a little space above and below, plain warm off-white studio backdrop, soft natural window light, photorealistic fashion e-commerce photograph, sharp focus, 4:5 portrait framing";

export const DEMO_MODELS: DemoModel[] = [
  {
    id: "aarav",
    name: "Aarav",
    build: "Slim · 5′10″",
    prompt: `A fictional South Asian man in his late twenties with a slim build, about 5 feet 10, short dark wavy hair and light stubble, wearing ${BASE_OUTFIT}, ${SET}.`,
  },
  {
    id: "kabir",
    name: "Kabir",
    build: "Broad · 6′0″",
    prompt: `A fictional South Asian man in his mid thirties with a broad, athletic build, about 6 feet, short black hair and a neat full beard, wearing ${BASE_OUTFIT}, ${SET}.`,
  },
];

const PUBLIC = path.join(process.cwd(), "public");
const modelFile = (id: string) => path.join(PUBLIC, "try-on", "models", `${id}.jpg`);
const lookKey = (modelId: string, ids: string[]) => createHash("sha1").update(`${modelId}:${[...ids].sort().join(",")}:v1`).digest("hex").slice(0, 16);
const lookFile = (key: string) => path.join(PUBLIC, "try-on", "looks", `${key}.jpg`);
const toUrl = (file: string) => `/${path.relative(PUBLIC, file).split(path.sep).join("/")}`;

const exists = (f: string) => access(f).then(() => true, () => false);

/** Saves under /public so the next request (and the demo recording) loads instantly. Read-only hosts fall back to a data URL. */
async function save(file: string, jpg: Buffer): Promise<string> {
  try {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, jpg);
    return toUrl(file);
  } catch {
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  }
}

const toJpeg = (b64: string) => sharp(Buffer.from(b64, "base64")).resize({ width: 1024, height: 1280, fit: "cover", position: "top" }).jpeg({ quality: 86 }).toBuffer();

export async function modelStatus(): Promise<(Omit<DemoModel, "prompt"> & { image: string | null })[]> {
  return Promise.all(
    DEMO_MODELS.map(async (m) => ({ id: m.id, name: m.name, build: m.build, image: (await exists(modelFile(m.id))) ? toUrl(modelFile(m.id)) : null })),
  );
}

export async function ensureModel(id: string): Promise<string> {
  const model = DEMO_MODELS.find((m) => m.id === id);
  if (!model) throw new Error("unknown model");
  if (await exists(modelFile(id))) return toUrl(modelFile(id));
  const img = await generateImage([{ text: `Generate an image: ${model.prompt}` }]);
  return save(modelFile(id), await toJpeg(img.data));
}

const describe = (p: Product) => `${p.colour} ${p.name.toLowerCase()} (${p.category.toLowerCase()}${p.fabric ? `, ${p.fabric}` : ""}${p.fit ? `, ${p.fit} fit` : ""})`;

async function productImagePart(p: Product) {
  if (!p.image) return null;
  try {
    const buf = await sharp(await readFile(path.join(PUBLIC, p.image))).resize({ width: 640, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
    return { inlineData: { mimeType: "image/jpeg", data: buf.toString("base64") } };
  } catch {
    return null;
  }
}

export async function cachedLook(modelId: string, ids: string[]): Promise<string | null> {
  const f = lookFile(lookKey(modelId, ids));
  return (await exists(f)) ? toUrl(f) : null;
}

export async function tryOnLook(modelId: string, ids: string[]): Promise<{ url: string; cached: boolean }> {
  const products = ids.map((id) => getProduct(id)).filter((p): p is Product => !!p);
  if (!products.length || products.length !== ids.length) throw new Error("unknown products");
  const hit = await cachedLook(modelId, ids);
  if (hit) return { url: hit, cached: true };

  const modelUrl = await ensureModel(modelId);
  const modelJpg = modelUrl.startsWith("data:") ? modelUrl.split(",")[1] : (await readFile(path.join(PUBLIC, modelUrl))).toString("base64");
  const refs = (await Promise.all(products.map(productImagePart))).filter((x) => x !== null);

  const prompt = [
    "Edit the first photo. Dress the man in exactly this outfit and nothing else:",
    ...products.map((p) => `- ${describe(p)}`),
    refs.length ? "The other images are the catalogue photos of these garments: match their colour, pattern, collar, length and cut closely." : "",
    "Keep his face, hair, body shape, pose, the backdrop and the lighting exactly the same. Replace his base clothes completely.",
    "Realistic drape and fit for his build. Photorealistic e-commerce fashion photo, full body, 4:5 portrait. No text, logos or watermarks.",
  ]
    .filter(Boolean)
    .join("\n");

  const img = await generateImage([{ text: prompt }, { inlineData: { mimeType: "image/jpeg", data: modelJpg } }, ...refs]);
  const url = await save(lookFile(lookKey(modelId, ids)), await toJpeg(img.data));
  return { url, cached: false };
}
