"use client";
// "Show me something like this": a picture, read by Gemini with the shopper's agreement, or on their own device without sending it.
import { AssistantName } from "@/components/muse/assistant-name";
import { AssistantMark } from "@/components/muse/assistant-mark";
import { useEffect, useRef, useState } from "react";
import { Swatch } from "@/components/product/product-card";
import { useStore } from "@/components/shop/store-context";
import { CameraIcon, CloseIcon } from "@/components/ui/icons";
import { coloursIn, PICTURE_TYPES, shrink } from "@/lib/client/pictures";
import { COLOURS } from "@/lib/colours";
import { GARMENTS, isKind } from "@/lib/garments";
import type { PictureRead } from "@/lib/types";

const KINDS = ["Pinterest or Instagram screenshot", "Someone whose style I like", "An outfit I own", "A photo of me", "Something else"];

export function PictureSheet({ onClose, onRead }: { onClose: () => void; onRead: (seen: PictureRead, picture: string, kind: string) => void }) {
  const { merchant, settings, catalogue } = useStore();
  const [picture, setPicture] = useState<string | null>(null);
  const [kind, setKind] = useState(KINDS[0]);
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState<"choose" | "reading" | "device">("choose");
  const [problem, setProblem] = useState<string | null>(null);
  const [ai, setAi] = useState(true);
  const [palette, setPalette] = useState<string[]>([]);
  const [garments, setGarments] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const kindsHere = GARMENTS.filter((g) => g.match && merchant.products.some((p) => isKind(p, g.key)));

  useEffect(() => {
    fetch("/api/picture").then((r) => r.json()).then((x: { ai: boolean }) => setAi(x.ai)).catch(() => {});
  }, []);

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setProblem(null);
    try {
      setPicture(await shrink(f));
      setAgreed(false);
      setState("choose");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That picture couldn't be opened.");
    }
  };

  const onDevice = async (why?: string) => {
    setProblem(why ?? null);
    setPalette(await coloursIn(picture!).catch(() => []));
    setGarments([]);
    setState("device");
  };

  const read = async () => {
    if (!picture || !agreed) return;
    setState("reading");
    setProblem(null);
    try {
      const res = await fetch("/api/picture", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ merchant: merchant.id, settings, catalogue, image: picture, consent: true }) });
      const data = (await res.json()) as { seen?: PictureRead; error?: string; message?: string };
      if (data.seen) return onRead(data.seen, picture, kind);
      if (data.error === "busy" || data.error === "no-ai") return void onDevice(`${data.message} You can still find pieces: Muse read the colours here on your device. Tell it which clothes you see.`);
      setProblem(data.message ?? "Something went wrong. Try again.");
    } catch {
      setProblem("Couldn't reach the picture reader. Check your connection and try again.");
    }
    setState("choose");
  };

  const chip = (on: boolean) => `min-h-10 rounded-full border px-3.5 text-[13px] transition ${on ? "border-ink bg-ink text-paper" : "border-edge bg-white hover:border-ink"}`;
  const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  return (
    <div className="animate-fade absolute inset-0 z-20 flex flex-col bg-paper" role="dialog" aria-label="Find pieces like a picture">
      <div className="flex items-center justify-between border-b border-line px-5 py-3 sm:px-7">
        <p className="text-[17px] font-medium">Show <AssistantName /> a picture</p>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center hover:bg-linen"><CloseIcon size={18} /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7">
        <input ref={file} type="file" accept={PICTURE_TYPES} className="sr-only" tabIndex={-1} aria-label="Choose a picture" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
        {!picture ? (
          <button
            type="button"
            onClick={() => file.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); void choose(e.dataTransfer.files[0]); }}
            className="flex min-h-[260px] w-full flex-col items-center justify-center gap-3 border border-dashed border-edge bg-white px-6 text-center hover:border-clay"
          >
            <CameraIcon size={30} />
            <span className="text-[17px] font-medium">Choose a picture</span>
            <span className="max-w-xs text-[14px] leading-relaxed text-graphite">A screenshot, an outfit you own, or a look you love. <AssistantName /> finds pieces {merchant.name} really sells that come closest.</span>
          </button>
        ) : (
          <>
            <div className="flex gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture held in this page only */}
              <img src={picture} alt="The picture you chose" className="h-[200px] w-[150px] shrink-0 rounded-xl bg-studio object-cover" />
              <div className="min-w-0">
                <p className="text-[14px]">What is it?</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {KINDS.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={chip(kind === k)}>{k}</button>)}
                </div>
                <button type="button" onClick={() => file.current?.click()} className="mt-2 min-h-10 text-[13px] text-clay underline underline-offset-4">Use another picture</button>
              </div>
            </div>
            {state === "device" ? (
              <div className="mt-6">
                {problem && <p className="mb-5 rounded-xl bg-linen p-4 text-[14px] leading-relaxed" role="status">{problem}</p>}
                <p className="text-[14px]">Which clothes are in it?</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {kindsHere.map((g) => <button key={g.key} type="button" aria-pressed={garments.includes(g.key)} onClick={() => setGarments((x) => flip(x.filter((k) => k === g.key || GARMENTS.find((y) => y.key === k)!.slot !== g.slot), g.key))} className={`capitalize ${chip(garments.includes(g.key))}`}>{g.key}</button>)}
                </div>
                <p className="mt-5 text-[14px]">Its colours</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[...palette, ...COLOURS.filter((c) => !palette.includes(c))].slice(0, Math.max(10, palette.length)).map((c) => (
                    <button key={c} type="button" aria-pressed={palette.includes(c)} onClick={() => setPalette((x) => flip(x, c))} className={`flex items-center gap-1.5 capitalize ${chip(palette.includes(c))}`}><Swatch colour={c} />{c}</button>
                  ))}
                </div>
                <p className="mt-4 text-[13px] text-stone">Read on this device. The picture hasn&apos;t been sent anywhere.</p>
              </div>
            ) : (
              <div className="mt-6">
                {problem && <p className="mb-4 border-l-2 border-alert pl-3 text-[14px] text-alert" role="alert">{problem}</p>}
                {ai ? (
                  <label className="flex items-start gap-3 rounded-xl bg-linen p-4 text-[14px] leading-relaxed">
                    <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-clay" />
                    <span>
                      Send this picture to Google&apos;s Gemini to read the clothes in it.
                      <span className="mt-1 block text-[13px] text-stone">Muse doesn&apos;t save it. This demo uses Gemini&apos;s free plan, where Google may use what it receives to improve its products and people may review it. For a photo you&apos;d rather keep private, use the option below.</span>
                    </span>
                  </label>
                ) : (
                  <p className="rounded-xl bg-linen p-4 text-[14px] leading-relaxed">AI picture reading isn&apos;t connected here. Muse can still read the colours on your device, and you tell it which clothes you see.</p>
                )}
              </div>
            )}
          </>
        )}
        {!picture && problem && <p className="mt-4 text-[14px] text-alert" role="alert">{problem}</p>}
      </div>
      {picture && (
        <div className="space-y-1 border-t border-line px-5 py-4 sm:px-7">
          {state === "device" ? (
            <button type="button" disabled={!garments.length && !palette.length} onClick={() => onRead({ garments: garments.map((garment) => ({ garment, colours: [] })), palette, styles: [], formality: 3, by: "device" }, picture, kind)} className="min-h-12 w-full bg-ink text-[14px] font-medium text-paper hover:bg-graphite disabled:opacity-40">Find similar pieces</button>
          ) : (
            <>
              {ai && (
                <button type="button" disabled={!agreed || state === "reading"} onClick={() => void read()} className="flex min-h-12 w-full items-center justify-center gap-2 bg-ink text-[14px] font-medium text-paper hover:bg-graphite disabled:opacity-40">
                  {state === "reading" ? <><AssistantMark size={18} busy /> Looking at the clothes</> : "Find similar pieces"}
                </button>
              )}
              <button type="button" disabled={state === "reading"} onClick={() => void onDevice()} className={`min-h-11 w-full text-[14px] ${ai ? "text-clay underline underline-offset-4" : "bg-ink font-medium text-paper"}`}>Keep it on my device instead</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** What Muse made out, so the shopper can check it. */
export function SeenCard({ seen }: { seen: PictureRead }) {
  return (
    <div className="rounded-2xl bg-linen p-4 text-[13px]">
      <p className="text-stone">{seen.by === "gemini" ? "What I saw in your picture" : "What you told me about your picture"}</p>
      {seen.garments.length > 0 && (
        <ul className="mt-2 space-y-1 text-[14px]">
          {seen.garments.map((g) => (
            <li key={g.garment}><span className="inline-block first-letter:uppercase">{[g.colours[0], g.garment].filter(Boolean).join(" ")}</span>{(g.pattern && g.pattern !== "plain") || g.detail ? <span className="text-stone"> · {[g.pattern !== "plain" && g.pattern, g.detail].filter(Boolean).join(", ")}</span> : null}</li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-graphite">
        {seen.palette.map((c) => <span key={c} className="flex items-center gap-1.5 capitalize"><Swatch colour={c} />{c}</span>)}
      </div>
      {(seen.silhouette || seen.layering || seen.mood) && <p className="mt-2.5 leading-relaxed text-graphite">{[seen.silhouette, seen.layering, seen.mood].filter(Boolean).join(". ")}.</p>}
    </div>
  );
}
