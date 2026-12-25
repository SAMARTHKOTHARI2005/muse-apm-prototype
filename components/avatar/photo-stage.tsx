"use client";
// A look on the shopper's own photo. The store's cut-outs are laid over the photo here in the browser, so the photo never leaves the device.
// If the server has an AI provider, the shopper can also ask for an AI preview, after agreeing to send the photo.
import { AssistantName } from "@/components/muse/assistant-name";
import { useCallback, useEffect, useRef, useState } from "react";
import { useShop } from "@/components/shop/shop-provider";
import { useStore } from "@/components/shop/store-context";
import { CameraIcon } from "@/components/ui/icons";
import { getProduct } from "@/lib/catalogue";
import { PICTURE_TYPES, shrink } from "@/lib/client/pictures";
import { garmentFor, type Garment } from "@/lib/figure";

/** Where the body is, as fractions of the photo. */
export interface Marks {
  left: [number, number];
  right: [number, number];
  waist: [number, number];
  ankles: [number, number];
}
export interface Photo {
  src: string;
  marks: Marks;
}
const START: Marks = { left: [0.37, 0.24], right: [0.63, 0.24], waist: [0.5, 0.48], ankles: [0.5, 0.9] };
const NAMES: Record<keyof Marks, string> = { left: "Left shoulder", right: "Right shoulder", waist: "Waist", ankles: "Ankles" };

const loaded = new Map<string, Promise<HTMLImageElement>>();
const load = (src: string) => {
  const hit = loaded.get(src);
  if (hit) return hit;
  const img = new Image();
  const p = new Promise<HTMLImageElement>((ok, no) => {
    img.onload = () => ok(img);
    img.onerror = () => { loaded.delete(src); no(new Error("load")); };
  });
  img.src = src;
  if (!src.startsWith("data:")) loaded.set(src, p);
  return p;
};

/** A top with its neckline cut out, so the shopper's own neck shows. Measurements are fractions of the cut-out's height. */
function cutNeck(img: HTMLImageElement, g: Garment): CanvasImageSource {
  if (!g.opening) return img;
  const c = document.createElement("canvas");
  const [w, h] = [(c.width = img.naturalWidth), (c.height = img.naturalHeight)];
  const x = c.getContext("2d")!;
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = "destination-out";
  x.beginPath();
  g.opening.forEach(([u, v], i) => x[i ? "lineTo" : "moveTo"](w / 2 + u * h, v * h));
  x.closePath();
  x.fill();
  return c;
}

async function draw(canvas: HTMLCanvasElement, photo: Photo, ids: string[], alive: () => boolean) {
  const pieces = ids.flatMap((id) => { const p = getProduct(id), g = garmentFor(id); return p && g ? [{ slot: p.slot, g }] : []; });
  const [base, ...cuts] = await Promise.all([load(photo.src), ...pieces.map((p) => load(p.g.src))]);
  if (!alive()) return;
  const [w, h] = [base.naturalWidth, base.naturalHeight];
  canvas.width = w;
  canvas.height = h;
  const x = canvas.getContext("2d")!;
  x.drawImage(base, 0, 0);
  const at = ([a, b]: [number, number]) => [a * w, b * h] as const;
  const [l, r, waist, ankles] = [at(photo.marks.left), at(photo.marks.right), at(photo.marks.waist), at(photo.marks.ankles)];
  const half = Math.max(8, Math.hypot(r[0] - l[0], r[1] - l[1]) / 2);
  const mid = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2] as const;
  const tilt = Math.atan2(r[1] - l[1], r[0] - l[0]);
  const trunk = Math.max(20, waist[1] - mid[1]);
  const lay = (what: CanvasImageSource, width: number, height: number, cx: number, top: number, turn = 0) => {
    x.save();
    x.translate(cx, top);
    x.rotate(turn);
    x.shadowColor = "rgba(10,14,30,.28)";
    x.shadowBlur = half * 0.09;
    x.shadowOffsetY = half * 0.03;
    x.drawImage(what, -width / 2, 0, width, height);
    x.restore();
  };
  // Shoes are photographed from the side, so they stand beside the shopper instead of on their feet.
  for (const slot of ["bottom", "footwear", "top", "layer"] as const) {
    const i = pieces.findIndex((p) => p.slot === slot);
    if (i < 0) continue;
    const g = pieces[i].g, img = cuts[i];
    if (g.kind === "trousers") {
      const height = Math.max(30, ankles[1] - waist[1]) * 1.03;
      const width = Math.max(height * g.aspect, (half * 1.42 * g.aspect) / (2 * (g.waist ?? 0.19)));
      lay(img, Math.min(width, height * g.aspect * 1.3), height, waist[0], waist[1] - height * 0.02);
    } else if (g.kind === "shoe") {
      const width = half * 1.15, height = width / g.aspect;
      lay(img, width, height, Math.min(w - width * 0.55, ankles[0] + half * 1.9), Math.min(h - height * 1.15, ankles[1]));
    } else {
      const height = (half * (g.kind === "blazer" || g.kind === "bandhgala" ? 1.1 : 1.04)) / (g.shoulder ?? 0.31);
      // The real length of the piece, eased towards this person's trunk.
      const rise = g.kind === "blazer" || g.kind === "bandhgala" ? 0.095 : 0.12; // collar above the shoulder seam
      const hem = trunk * (g.kind === "kurta" ? 1.95 : 1.42) + height * rise;
      const tall = Math.min(height * 1.22, Math.max(height * 0.86, hem));
      lay(cutNeck(img, g), height * g.aspect, tall, mid[0] + Math.sin(tilt) * tall * rise, mid[1] - Math.cos(tilt) * tall * rise, tilt);
    }
  }
}

export function PhotoStage({ ids, className = "", onDone }: { ids: string[]; className?: string; onDone?: () => void }) {
  const { merchant, settings, catalogue } = useStore();
  const { photo, setPhoto, photoKept, keepPhoto } = useShop();
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [placing, setPlacing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [drawn, setDrawn] = useState(false);
  const [provider, setProvider] = useState<{ ai: boolean; sentTo: string | null } | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [working, setWorking] = useState(false);
  const [preview, setPreview] = useState<{ key: string; src: string } | null>(null);
  const [ready, setReady] = useState(false);
  const [ratio, setRatio] = useState(0.75);
  const key = ids.join(",");
  const missing = ids.map((id) => getProduct(id)).filter((p) => p && !garmentFor(p.id)).map((p) => p!.name);

  useEffect(() => {
    fetch("/api/try-on").then((r) => r.json()).then(setProvider).catch(() => setProvider({ ai: false, sentTo: null }));
  }, []);
  useEffect(() => {
    if (!photo || !canvas.current) return;
    let alive = true;
    draw(canvas.current, photo, key ? key.split(",") : [], () => alive)
      .then(() => { if (alive) { setDrawn(true); setRatio(canvas.current!.width / canvas.current!.height); } })
      .catch(() => alive && setProblem("One of the pieces didn't load. Check your connection and try again."));
    return () => { alive = false; };
  }, [photo, key]);
  useEffect(() => {
    if (drawn && key) onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per look
  }, [drawn, key]);

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setProblem(null);
    try {
      const src = await shrink(f, 1100);
      setDrawn(false);
      setPreview(null);
      setPhoto({ src, marks: START });
      setPlacing(true);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That photo couldn't be opened.");
    }
  };
  const move = useCallback((name: keyof Marks, x: number, y: number) => {
    if (!photo) return;
    const clip = (n: number) => Math.min(0.99, Math.max(0.01, n));
    setPhoto({ ...photo, marks: { ...photo.marks, [name]: [clip(x), clip(y)] } });
  }, [photo, setPhoto]);
  const askAi = async () => {
    if (!photo) return;
    setWorking(true);
    setProblem(null);
    try {
      const res = await fetch("/api/try-on", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ merchant: merchant.id, settings, catalogue, ids, photo: photo.src, consent: agreed }) });
      const data = (await res.json()) as { picture?: string; message?: string };
      if (data.picture) setPreview({ key, src: data.picture });
      else setProblem(data.message ?? "The preview didn't come back. Try again.");
    } catch {
      setProblem("Couldn't reach the preview service. Check your connection and try again.");
    }
    setWorking(false);
  };

  const input = <input ref={file} type="file" accept={PICTURE_TYPES} tabIndex={-1} aria-label="Choose a photo of yourself" className="sr-only" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />;

  if (!settings.uploads)
    return <div className={`figure-room flex items-center justify-center px-8 text-center text-[14px] text-graphite ${className}`}>{merchant.name} has turned off photo uploads. You can still see looks on your figure.</div>;

  if (!photo)
    return (
      <div className={`figure-room flex flex-col items-center justify-center overflow-y-auto px-6 py-6 text-center ${className}`}>
        {input}
        <CameraIcon size={30} />
        <p className="mt-3 text-[18px] font-medium">See it on your photo</p>
        <p className="mt-1.5 max-w-xs text-[14px] leading-relaxed text-graphite">Stand facing the camera, head to shoes in the frame, arms a little away from your body.</p>
        <label className="mt-4 flex max-w-xs items-start gap-2.5 text-left text-[13px] leading-relaxed">
          <input type="checkbox" checked={ready} onChange={(e) => setReady(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-clay" />
          This is my photo, and <AssistantName /> may use it in this browser to show me the clothes.
        </label>
        <button type="button" disabled={!ready} onClick={() => file.current?.click()} className="mt-4 min-h-12 bg-ink px-6 text-[14px] font-medium text-paper hover:bg-graphite disabled:opacity-40">Choose a photo</button>
        <p className="mt-3 max-w-xs text-[12px] leading-relaxed text-stone">It isn&apos;t uploaded, and it&apos;s forgotten when you leave unless you choose to keep it.</p>
        {problem && <p role="alert" className="mt-3 text-[13px] text-alert">{problem}</p>}
      </div>
    );

  const shown = preview?.key === key ? preview.src : null;
  return (
    <div className={`figure-room flex flex-col ${className}`}>
      {input}
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-2" style={{ containerType: "size" }}>
        <p className="pointer-events-none absolute left-2 top-2 z-10 max-w-[72px] rounded-lg bg-night/85 px-2 py-1 text-[12px] leading-tight text-white">{shown ? "AI preview" : "Style preview"}</p>
        <div className="relative" style={{ aspectRatio: ratio, width: `min(100cqw, calc(100cqh * ${ratio}))` }}>
          <canvas ref={canvas} role="img" aria-label={`Your photo with ${ids.map((id) => getProduct(id)?.name).filter(Boolean).join(", ")} laid over it`} className="h-full w-full rounded-lg" />
          {/* eslint-disable-next-line @next/next/no-img-element -- a picture held in this page only */}
          {shown && <img src={shown} alt="AI preview of you in this look" className="absolute inset-0 h-full w-full rounded-lg object-contain" />}
          {placing && !shown && (Object.keys(NAMES) as (keyof Marks)[]).map((name) => {
            const [mx, my] = photo.marks[name];
            return (
              <button
                key={name}
                type="button"
                aria-label={`${NAMES[name]}. Drag it, or use the arrow keys.`}
                onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                onPointerMove={(e) => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                  const box = e.currentTarget.parentElement!.getBoundingClientRect();
                  move(name, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
                }}
                onKeyDown={(e) => {
                  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
                  if (!step) return;
                  e.preventDefault();
                  move(name, mx + step[0] * 0.008, my + step[1] * 0.008);
                }}
                className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
                style={{ left: `${mx * 100}%`, top: `${my * 100}%`, borderRadius: "50%" }}
              >
                <span className="h-5 w-5 rounded-full border-[3px] border-white bg-clay shadow-[0_1px_6px_rgba(0,0,0,.5)]" />
                <span className="absolute top-9 whitespace-nowrap rounded-full bg-night/85 px-2 py-0.5 text-[12px] text-white first-letter:uppercase">{NAMES[name].split(" ").at(-1)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="shrink-0 bg-paper/95 px-3 py-2.5 text-[13px]">
        {placing ? (
          <div className="flex items-center justify-between gap-3">
            <p className="leading-snug">Move the dots to your shoulders, waist and ankles.</p>
            <button type="button" onClick={() => setPlacing(false)} className="min-h-10 shrink-0 bg-ink px-4 font-medium text-paper">Looks right</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4">
            <button type="button" onClick={() => { setPreview(null); setPlacing(true); }} className="min-h-10 text-clay underline underline-offset-4">Adjust</button>
            <button type="button" onClick={() => file.current?.click()} className="min-h-10 text-clay underline underline-offset-4">Change photo</button>
            <button type="button" onClick={() => { setPhoto(null); setPreview(null); setDrawn(false); setReady(false); }} className="min-h-10 text-alert underline underline-offset-4">Delete photo</button>
            <label className="flex min-h-10 items-center gap-2"><input type="checkbox" checked={photoKept} onChange={(e) => keepPhoto(e.target.checked)} className="h-4 w-4 accent-clay" /> Keep it on this device</label>
          </div>
        )}
        {missing.length > 0 && <p className="mt-1 text-stone">No cut-out for {missing.join(", ")}, so {missing.length > 1 ? "they aren't" : "it isn't"} shown.</p>}
        {problem && <p role="alert" className="mt-1 text-alert">{problem}</p>}
        {!placing && provider?.ai && !shown && (
          <div className="mt-2 border-t border-line pt-2">
            <label className="flex items-start gap-2"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-clay" /> Send my photo to {provider.sentTo} for a realistic preview. Muse doesn&apos;t store it.</label>
            <button type="button" disabled={!agreed || working} onClick={() => void askAi()} className="mt-2 min-h-11 w-full border border-ink font-medium disabled:opacity-40">{working ? "Making your preview, up to a minute" : "Make an AI preview"}</button>
          </div>
        )}
        {!placing && shown && <button type="button" onClick={() => setPreview(null)} className="mt-1 min-h-10 text-clay underline underline-offset-4">Back to the quick preview</button>}
        {!placing && <p className="mt-1 text-[12px] leading-relaxed text-stone">{shown ? "Made by AI. Details can differ from the real pieces, and it doesn't show how they fit." : `Product photos laid over yours, on this device. It shows colours and proportions, not fit.${provider && !provider.ai ? " A realistic AI version needs a paid image service, which this demo doesn't use." : ""}`}</p>}
      </div>
    </div>
  );
}
