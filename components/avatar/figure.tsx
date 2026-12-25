"use client";
// The avatar wearing a set of products. Loads the transparent garment photos, then draws whenever the body or outfit changes.
import { useEffect, useMemo, useRef, useState } from "react";
import { getProduct } from "@/lib/catalogue";
import { bodyFrom, garmentFor, parseAvatar } from "@/lib/figure";
import type { StyleProfile } from "@/lib/profile";
import type { Slot } from "@/lib/types";
import { drawFigure, type Outfit } from "./draw";

const images = new Map<string, Promise<HTMLImageElement>>();

function load(src: string): Promise<HTMLImageElement> {
  let hit = images.get(src);
  if (!hit) {
    hit = new Promise<HTMLImageElement>((ok, fail) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => {
        images.delete(src); // so the next look can try again
        fail(new Error(`Could not load ${src}`));
      };
      img.src = src;
    });
    images.set(src, hit);
  }
  return hit;
}

/** The figure stands in a frame this many centimetres tall, so a taller person really looks taller. */
const FRAME_CM = 206;

export type FigureProfile = Pick<StyleProfile, "heightCm" | "weightKg" | "fit" | "skinTone" | "gender" | "avatar">;

export function Figure({ ids, profile, className = "" }: { ids: string[]; profile: FigureProfile; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [drawn, setDrawn] = useState(false);
  const [failed, setFailed] = useState(false);
  const key = ids.join(",");
  const look = useMemo(() => parseAvatar(profile.avatar, profile.gender), [profile.avatar, profile.gender]);
  const body = useMemo(() => bodyFrom(profile, look), [profile, look]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!size.w || !size.h) return;
    let alive = true;
    const pieces = key.split(",").map((id) => ({ slot: getProduct(id)?.slot, garment: garmentFor(id) }));
    Promise.all(pieces.map(async ({ slot, garment }) => (slot && garment ? ([slot, { garment, img: await load(garment.src) }] as const) : null)))
      .then((loaded) => {
        const c = canvas.current;
        if (!alive || !c) return;
        const outfit = Object.fromEntries(loaded.filter((x) => !!x)) as Partial<Record<Slot, Outfit["top"]>>;
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        c.width = Math.round(size.w * ratio);
        c.height = Math.round(size.h * ratio);
        const s = Math.min(c.height / FRAME_CM, c.width / 92);
        drawFigure(c.getContext("2d")!, { w: c.width, h: c.height, s, cx: c.width / 2, floor: c.height - 8 * s }, body, look, outfit);
        setDrawn(true);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [key, size, body, look]);

  const names = ids.map((id) => getProduct(id)?.name).filter(Boolean);
  return (
    <div ref={box} className={`relative overflow-hidden bg-studio ${className}`}>
      <canvas ref={canvas} role="img" aria-label={names.length ? `Your figure wearing ${names.join(", ")}` : "Your figure"} className={`absolute inset-0 h-full w-full transition-opacity duration-200 ${drawn ? "opacity-100" : "opacity-0"}`} />
      {failed && <p className="absolute inset-x-4 bottom-4 text-center text-[13px] text-alert">One of the pieces didn&apos;t load. Check your connection and pick it again.</p>}
    </div>
  );
}
