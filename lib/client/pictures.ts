// Pictures in the browser: shrinking them (which also drops location data) and reading their colours without sending them anywhere.
import { SWATCH } from "@/lib/colours";

export const PICTURE_TYPES = "image/jpeg,image/png,image/webp";
const MAX_BYTES = 15_000_000;

export async function shrink(file: File, longest = 1024): Promise<string> {
  if (!PICTURE_TYPES.split(",").includes(file.type)) throw new Error("Use a JPG, PNG or WebP picture.");
  if (file.size > MAX_BYTES) throw new Error("That picture is over 15 MB. Try a smaller one.");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("That picture couldn't be opened. Try another one.");
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // see-through pictures get a white background
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

type Lab = [number, number, number];
function toLab(r: number, g: number, b: number): Lab {
  const lin = (v: number) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const NAMED = Object.entries(SWATCH).map(([name, hex]) => [name, toLab(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16))] as const);
const far = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + 2 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

/** The strongest colours in the middle of a picture, in the catalogue's own names. The colour along the edges is treated as background. */
export async function coloursIn(dataUrl: string, max = 4): Promise<string[]> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const n = 72;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, n, n);
  const px = ctx.getImageData(0, 0, n, n).data;
  const at = (x: number, y: number) => toLab(px[(y * n + x) * 4], px[(y * n + x) * 4 + 1], px[(y * n + x) * 4 + 2]);
  const edge: Lab[] = [];
  for (let i = 0; i < n; i++) edge.push(at(0, i), at(n - 1, i), at(i, 0));
  const count = new Map<string, number>();
  for (let y = 4; y < n - 2; y++)
    for (let x = 14; x < n - 14; x++) {
      const c = at(x, y);
      if (edge.filter((e) => far(e, c) < 0.003).length > edge.length * 0.25) continue;
      const [name] = NAMED.reduce((best, now) => (far(now[1], c) < far(best[1], c) ? now : best));
      count.set(name, (count.get(name) ?? 0) + 1);
    }
  const total = [...count.values()].reduce((a, b) => a + b, 0) || 1;
  return [...count].filter(([, k]) => k / total > 0.06).sort((a, b) => b[1] - a[1]).slice(0, max).map(([name]) => name);
}
