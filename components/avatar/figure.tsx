"use client";
// The figure wearing a set of products. Drag it, use the arrow keys, or pick a side to see it from any angle.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getProduct } from "@/lib/catalogue";
import { garmentFor, parseAvatar, shapeFrom } from "@/lib/figure";
import type { StyleProfile } from "@/lib/profile";
import type { Outfit, Standing } from "./stage";

export type FigureProfile = Pick<StyleProfile, "heightCm" | "weightKg" | "fit" | "skinTone" | "topSize" | "trouserSize" | "body" | "avatar">;

const VIEWS = [
  { name: "Front", at: 0 },
  { name: "Side", at: Math.PI / 2 },
  { name: "Back", at: Math.PI },
  { name: "Other side", at: (3 * Math.PI) / 2 },
];
const FULL = Math.PI * 2;
/** The shortest way round from one angle to another. */
const shortest = (from: number, to: number) => ((((to - from) % FULL) + FULL + Math.PI) % FULL) - Math.PI;

export function Figure({ ids, profile, className = "", controls = true, onDone }: { ids: string[]; profile: FigureProfile; className?: string; controls?: boolean; onDone?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const standing = useRef<Standing | null>(null);
  const turn = useRef(0);
  const frame = useRef(0);
  const drag = useRef<{ x: number; from: number } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [state, setState] = useState<"loading" | "ready" | "failed" | "unsupported">("loading");
  const [view, setView] = useState(0);
  const done = useRef(onDone);
  useEffect(() => void (done.current = onDone), [onDone]);
  const key = ids.join(",");
  const look = useMemo(() => parseAvatar(profile.avatar), [profile.avatar]);
  const shape = useMemo(() => shapeFrom(profile, look), [profile, look]);

  const paint = useCallback(() => {
    if (canvas.current) standing.current?.draw(canvas.current, turn.current);
  }, []);
  const face = useCallback((angle: number) => {
    turn.current = angle;
    const n = VIEWS.reduce((best, v, i) => (Math.abs(shortest(angle, v.at)) < Math.abs(shortest(angle, VIEWS[best].at)) ? i : best), 0);
    setView(n);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(paint);
  }, [paint]);
  const glide = useCallback((to: number) => {
    cancelAnimationFrame(frame.current);
    const from = turn.current, by = shortest(from, to);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return face(to);
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 520);
      turn.current = from + by * (1 - (1 - t) ** 3);
      paint();
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    setView(VIEWS.findIndex((v) => Math.abs(shortest(v.at, to)) < 0.01));
  }, [face, paint]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    const outfit = Object.fromEntries(key.split(",").map((id) => [getProduct(id)?.slot, garmentFor(id)]).filter(([slot, g]) => slot && g)) as Outfit;
    import("./stage")
      .then(async (stage) => {
        if (!stage.canDraw()) return alive && setState("unsupported");
        const next = await stage.stand(shape, look, outfit);
        if (!alive) return next.dispose();
        standing.current?.dispose();
        standing.current = next;
        paint();
        setState("ready");
        done.current?.();
      })
      .catch(() => alive && setState("failed"));
    return () => {
      alive = false;
    };
  }, [key, shape, look, paint]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !size.w || !size.h) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(size.w * ratio);
    c.height = Math.round((size.h - (controls ? 56 : 0)) * ratio);
    paint();
  }, [size, paint, controls]);

  useEffect(() => () => {
    cancelAnimationFrame(frame.current);
    standing.current?.dispose();
    standing.current = null;
  }, []);

  const names = ids.filter(garmentFor).map((id) => getProduct(id)?.name).filter(Boolean);
  const bare = ids.filter((id) => !garmentFor(id)).map((id) => getProduct(id)?.name).filter(Boolean);
  return (
    <div ref={box} className={`figure-room relative overflow-hidden ${className}`}>
      <canvas
        ref={canvas}
        role="img"
        tabIndex={controls ? 0 : -1}
        aria-label={`${names.length ? `Your figure wearing ${names.join(", ")}` : "Your figure"}, ${VIEWS[view]?.name.toLowerCase() ?? "turned"} view.${controls ? " Use the left and right arrow keys to turn it." : ""}`}
        onPointerDown={(e) => {
          cancelAnimationFrame(frame.current);
          drag.current = { x: e.clientX, from: turn.current };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => drag.current && face(drag.current.from + ((e.clientX - drag.current.x) / Math.max(200, size.w)) * Math.PI * 1.5)}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          face(turn.current + (e.key === "ArrowRight" ? 1 : -1) * (Math.PI / 12));
        }}
        className={`absolute inset-x-0 top-0 w-full ${controls ? "h-[calc(100%-56px)]" : "h-full"} cursor-grab touch-pan-y transition-opacity duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 active:cursor-grabbing ${state === "ready" ? "opacity-100" : "opacity-0"}`}
      />
      {state === "loading" && <p role="status" className="absolute inset-x-4 top-1/2 text-center text-[13px] text-stone">Getting your figure ready</p>}
      {state === "failed" && <p role="alert" className="absolute inset-x-4 bottom-16 text-center text-[13px] text-alert">One of the pieces didn&apos;t load. Check your connection and pick it again.</p>}
      {state === "unsupported" && <p role="alert" className="absolute inset-x-4 top-1/2 text-center text-[13px] text-stone">This browser can&apos;t draw the figure because 3D graphics are off. Turn on hardware acceleration, or open this page in another browser.</p>}
      {state === "ready" && bare.length > 0 && <p role="status" className="absolute inset-x-4 top-3 mx-auto max-w-[420px] rounded-lg bg-paper/95 px-3 py-2 text-center text-[12px] leading-snug text-graphite">Not shown: {bare.join(", ")}. The store hasn&apos;t added a cut-out photo {bare.length > 1 ? "of them" : "of it"} yet.</p>}
      {controls && state === "ready" && (
        <div role="group" aria-label="Turn the figure" className="absolute inset-x-0 bottom-3 flex justify-center">
          <div className="flex rounded-full bg-paper/90 p-1 shadow-[0_1px_8px_rgba(29,27,24,0.12)]">
            {VIEWS.map((v, i) => (
              <button key={v.name} type="button" aria-pressed={view === i} onClick={() => glide(v.at)} className={`min-h-9 rounded-full px-3 text-[13px] whitespace-nowrap ${view === i ? "bg-ink text-paper" : "text-ink hover:bg-linen"}`}>
                {v.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
