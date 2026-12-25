"use client";
// Try a look on a fictional demo model. Clearly labelled as an AI approximation; never a fit promise.
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { getProduct } from "@/lib/catalogue";
import type { LookView, Product } from "@/lib/types";
import { LookBoard } from "./look-card";
import { CloseIcon } from "@/components/ui/icons";

interface Model {
  id: string;
  name: string;
  build: string;
  image: string | null;
}

const STEPS = ["Fitting the pieces to the model", "Matching colours and fabric", "Adjusting drape and light", "Finishing the preview"];

export function TryOnSheet({ look, onClose }: { look: LookView; onClose: () => void }) {
  const items = useMemo(() => look.ids.map((id) => getProduct(id)).filter((p): p is Product => !!p), [look.ids]);
  const [models, setModels] = useState<Model[]>([]);
  const [modelId, setModelId] = useState("aarav");
  const [state, setState] = useState<{ status: "loading" | "done" | "error"; url?: string; reason?: string; cached?: boolean }>({ status: "loading" });
  const [step, setStep] = useState(0);

  useEffect(() => {
    fetch("/api/try-on")
      .then((r) => r.json())
      .then((d: { models: Model[] }) => setModels(d.models))
      .catch(() => setModels([]));
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/try-on", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ modelId, ids: look.ids }) })
      .then(async (r) => ({ ok: r.ok, data: (await r.json()) as { url?: string; reason?: string; cached?: boolean } }))
      .then(({ ok, data }) => alive && setState(ok && data.url ? { status: "done", url: data.url, cached: data.cached } : { status: "error", reason: data.reason }))
      .catch(() => alive && setState({ status: "error", reason: "network error" }));
    return () => {
      alive = false;
    };
  }, [modelId, look.ids]);

  useEffect(() => {
    if (state.status !== "loading") return;
    const t = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 3500);
    return () => window.clearInterval(t);
  }, [state.status]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="tryon-title">
      <button type="button" aria-label="Close try-on" onClick={onClose} className="animate-fade absolute inset-0 bg-ink/60 backdrop-blur-sm" />
      <div className="animate-rise relative flex h-full w-full max-w-[980px] flex-col overflow-hidden bg-paper sm:h-auto sm:max-h-[92vh] sm:flex-row">
        <div className="relative aspect-[4/5] w-full shrink-0 bg-studio sm:w-[52%]">
          {state.status === "done" && state.url ? (
            <>
              <Image src={state.url} alt={`AI preview of ${look.title} on demo model`} fill sizes="(max-width: 640px) 100vw, 520px" className="animate-fade object-cover" unoptimized={state.url.startsWith("data:")} />
              <span className="absolute left-3 top-3 bg-paper/90 px-2.5 py-1 text-[12px] tracking-[0.1em] uppercase">AI preview · demo model</span>
            </>
          ) : state.status === "error" ? (
            <div className="flex h-full flex-col justify-end">
              <LookBoard items={items} className="opacity-90" />
              <div className="bg-paper p-4 text-[13px] text-graphite">
                Try-on isn&apos;t available right now. Here&apos;s the look on its own, and you can still add it to your bag.
              </div>
            </div>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center">
              <div className="h-10 w-10 animate-spin rounded-full border border-line border-t-ink" />
              <p className="text-[14px] text-graphite">{STEPS[step]}…</p>
              <p className="text-[12px] text-stone">A fresh preview takes around 10 to 20 seconds.</p>
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow text-clay">Virtual try-on</p>
              <h3 id="tryon-title" className="mt-2 font-display text-[34px] leading-tight">
                {look.title}
              </h3>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 shrink-0 items-center justify-center border border-edge transition hover:border-ink hover:bg-white">
              <CloseIcon size={18} />
            </button>
          </div>

          <p className="mt-6 text-[13px] text-stone">Choose a model</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(models.length ? models : [{ id: "aarav", name: "Aarav", build: "Slim · 5′10″", image: null }, { id: "kabir", name: "Kabir", build: "Broad · 6′0″", image: null }]).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  if (m.id === modelId) return;
                  setStep(0);
                  setState({ status: "loading" });
                  setModelId(m.id);
                }}
                aria-pressed={modelId === m.id}
                disabled={state.status === "loading"}
                className={`flex items-center gap-3 border p-2 text-left transition disabled:opacity-60 ${modelId === m.id ? "border-ink bg-white" : "border-line hover:border-ink"}`}
              >
                <span className="relative h-14 w-11 shrink-0 overflow-hidden bg-studio">
                  {m.image && <Image src={m.image} alt="" fill sizes="44px" className="object-cover object-top" />}
                </span>
                <span>
                  <span className="block text-[14px]">{m.name}</span>
                  <span className="block text-[12px] text-stone">{m.build}</span>
                </span>
              </button>
            ))}
          </div>

          <ul className="mt-6 space-y-1.5 text-[14px]">
            {items.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 text-graphite">
                <span>{p.name}</span>
                <span className="capitalize text-stone">{p.colour}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 border border-dashed border-line p-4">
            <p className="text-[14px]">Use your own photo</p>
            <p className="mt-1 text-[12px] leading-relaxed text-stone">
              Coming with an explicit consent step. Photos would be processed once, never stored or shared with the brand, and never used for
              training.
            </p>
          </div>

          <p className="mt-auto pt-6 text-[12px] leading-relaxed text-stone">
            AI-generated preview on a fictional demo model. It approximates the look; it does not show exact fit, colour or drape.
            {state.cached ? " Loaded from earlier preview." : ""}
          </p>
        </div>
      </div>
    </div>
  );
}
