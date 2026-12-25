"use client";
// "Tell Muse about you": four short steps, saved in this browser. Sizes and colours are worked out by rules in lib/profile.
import { useState } from "react";
import { Figure } from "@/components/avatar/figure";
import { ProductImage } from "@/components/product/product-image";
import { Swatch } from "@/components/product/product-card";
import { useStore } from "@/components/shop/store-context";
import { useShop } from "@/components/shop/shop-provider";
import { getProduct } from "@/lib/catalogue";
import { BLANK_PROFILE, FITS, PALETTES, recommendSizes, sizeLine, SKIN_TONES, STYLE_CHOICES, type StyleProfile } from "@/lib/profile";



const ftIn = (cm: number) => {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}′${inches % 12}″`;
};



const STEPS = ["About you", "Your measurements", "Fit and colouring", "Your style"];

function Choice({ on, onClick, children, className = "" }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`border px-4 py-3 text-[14px] transition ${className.includes("text-center") ? "" : "text-left"} ${on ? "border-ink bg-ink text-paper" : "border-edge bg-white/60 hover:border-ink"} ${className}`}
    >
      {children}
    </button>
  );
}

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <p className="mb-2.5 mt-7 flex items-baseline justify-between text-[13px] tracking-[0.08em] uppercase first:mt-0">
      {children}
      {hint && <span className="text-[12px] normal-case tracking-normal text-stone">{hint}</span>}
    </p>
  );
}

export function ProfileSetup({ onDone }: { onDone?: () => void }) {
  const { merchant } = useStore();
  const shop = useShop();
  const colours = [...new Set(merchant.products.map((x) => x.colour))];
  // Only ask about styles this store can answer.
  const styles = STYLE_CHOICES.filter((c) => merchant.muse.stylePics[c.id]);
  const [smallest, largest] = merchant.sizing.shoes;
  const editing = !!shop.profile;
  const [p, setP] = useState<StyleProfile>(shop.profile ?? BLANK_PROFILE);
  const [step, setStep] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const set = (patch: Partial<StyleProfile>) => setP((x) => ({ ...x, ...patch }));
  const sizes = recommendSizes(p, merchant.sizing);
  const them = p.forWhom === "someone";

  const finish = () => {
    shop.saveProfile({ ...p, name: p.name.trim() });
    shop.doneEditingProfile();
    onDone?.();
  };

  return (
    <div className="animate-fade flex min-h-0 flex-1 flex-col">
      <div key={step} className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-6 sm:px-7">{/* keyed, so each step starts at the top */}
        <div className="flex items-center gap-1.5" aria-hidden>
          {STEPS.map((s, i) => (
            <span key={s} className={`h-[3px] flex-1 transition ${i <= step ? "bg-ink" : "bg-line"}`} />
          ))}
        </div>
        <p className="mt-4 eyebrow text-clay">
          Step {step + 1} of {STEPS.length} · {STEPS[step]}
        </p>

        {step === 0 && (
          <div className="mt-3">
            <h3 className="font-display text-[38px] leading-[1.04]">{editing ? "Your style profile." : "First, tell me who I'm dressing."}</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-graphite">So every look comes in the right size, colours and style. It takes under a minute and stays on this device.</p>
            <Label>Who are we styling?</Label>
            <div className="grid grid-cols-2 gap-2">
              <Choice on={!them} onClick={() => set({ forWhom: "me" })}>
                Myself
              </Choice>
              <Choice on={them} onClick={() => set({ forWhom: "someone" })}>
                Someone else (a gift)
              </Choice>
            </div>
            <Label hint="Optional">{them ? "Their first name" : "Your first name"}</Label>
            <input
              value={p.name}
              onChange={(e) => set({ name: e.target.value.slice(0, 40) })}
              placeholder={them ? "e.g. Rohan" : "e.g. Aditya"}
              className="w-full border border-edge bg-white px-4 py-3 text-[16px] outline-none focus:border-ink"
            />
            <Label>Gender</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["man", "Man"],
                  ["woman", "Woman"],
                  ["unsaid", "Prefer not to say"],
                ] as const
              ).map(([id, label]) => (
                <Choice key={id} on={p.gender === id} onClick={() => set({ gender: id })} className="text-center">
                  {label}
                </Choice>
              ))}
            </div>
            {p.gender === "woman" && merchant.sells === "menswear" && (
              <p className="mt-3 border-l-2 border-clay pl-3 text-[13px] leading-relaxed text-graphite">
                Heads up: {merchant.name} makes menswear only. Muse will style from that collection and size it from the measurements you give next.
              </p>
            )}
            {editing && (
              <div className="mt-8 border-t border-line pt-4">
                {confirming ? (
                  <div className="flex flex-wrap items-center gap-3 text-[14px]">
                    <span>Delete your profile and figure?</span>
                    <button type="button" onClick={() => { shop.saveProfile(null); shop.doneEditingProfile(); }} className="min-h-10 bg-alert px-4 text-paper">
                      Delete
                    </button>
                    <button type="button" onClick={() => setConfirming(false)} className="min-h-10 px-2 underline underline-offset-4">
                      Keep it
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirming(true)} className="min-h-10 text-[13px] text-alert underline underline-offset-4">
                    Delete my profile
                  </button>
                )}
                <p className="mt-1 text-[12px] text-stone">Your profile is stored only in this browser. Deleting it removes it for good.</p>
              </div>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="mt-3">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-display text-[30px] leading-[1.06] sm:text-[38px]">{them ? "Their build." : "Your build."}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-graphite">Used to pick sizes and draw {them ? "their" : "your"} figure. A rough guess is fine.</p>
                <p className="mt-3 text-[13px] leading-relaxed text-stone">The figure changes as you do. Refine it any time in the dressing room.</p>
              </div>
              <Figure ids={merchant.muse.starter} profile={p} className="h-[230px] w-[128px] shrink-0 sm:h-[290px] sm:w-[170px]" />
            </div>
            <Label hint={`${p.heightCm} cm · ${ftIn(p.heightCm)}`}>Height</Label>
            <input type="range" min={150} max={200} value={p.heightCm} onChange={(e) => set({ heightCm: Number(e.target.value) })} className="w-full accent-ink" aria-label="Height in centimetres" />
            <Label hint={`${p.weightKg} kg`}>Weight</Label>
            <input type="range" min={45} max={120} value={p.weightKg} onChange={(e) => set({ weightKg: Number(e.target.value) })} className="w-full accent-ink" aria-label="Weight in kilograms" />
            <Label hint={`We stock UK ${smallest}–${largest}`}>Shoe size (UK)</Label>
            <div className="grid grid-cols-7 gap-1.5">
              {[6, 7, 8, 9, 10, 11, 12].map((n) => (
                <Choice key={n} on={p.shoeUk === n} onClick={() => set({ shoeUk: n })} className="px-0 text-center">
                  {n}
                </Choice>
              ))}
            </div>
            <div className="mt-7 bg-linen px-4 py-4">
              <p className="text-[12px] tracking-[0.08em] text-stone uppercase">Muse will pick</p>
              <p className="mt-1 text-[18px]">
                <span className="first-letter:uppercase inline-block">{sizeLine(sizes, merchant.sizing)}</span>
              </p>
              <p className="mt-1 text-[12px] text-stone">You can change the size on any piece before adding it.</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-3">
            <Figure ids={merchant.muse.starter} profile={p} className="mb-4 h-[250px] w-full" />
            <h3 className="font-display text-[38px] leading-[1.04]">Fit and colouring.</h3>
            <Label>How {them ? "do they" : "do you"} like clothes to fit?</Label>
            <div className="grid grid-cols-3 gap-2">
              {FITS.map((f) => (
                <Choice key={f.id} on={p.fit === f.id} onClick={() => set({ fit: f.id })}>
                  <span className="block">{f.label}</span>
                  <span className={`block text-[12px] ${p.fit === f.id ? "text-paper/70" : "text-stone"}`}>{f.note}</span>
                </Choice>
              ))}
            </div>
            <Label hint="Optional · helps with colours">Skin tone</Label>
            <div className="grid grid-cols-4 gap-2">
              {SKIN_TONES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={p.skinTone === t.id}
                  onClick={() => set({ skinTone: p.skinTone === t.id ? null : t.id })}
                  className={`flex flex-col items-center gap-2 border px-2 py-3 text-[13px] transition ${p.skinTone === t.id ? "border-ink bg-white" : "border-edge bg-white/60 hover:border-ink"}`}
                >
                  <span className={`h-9 w-9 rounded-full ring-2 ${p.skinTone === t.id ? "ring-ink" : "ring-transparent"}`} style={{ background: t.swatch }} />
                  {t.label}
                </button>
              ))}
            </div>
            {p.skinTone && (
              <div className="animate-fade mt-3">
                <p className="text-[13px] text-graphite">Colours Muse will lean towards:</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PALETTES[p.skinTone].map((c) => (
                    <span key={c} className="flex items-center gap-1.5 border border-line bg-white px-2 py-1 text-[12px] capitalize">
                      <Swatch colour={c} /> {c}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[12px] text-stone">A gentle nudge, not a rule. Any colour can still show up.</p>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="mt-3">
            <h3 className="font-display text-[38px] leading-[1.04]">{them ? "Their style." : "Your style."}</h3>
            <Label hint="Pick any">What {them ? "do they" : "do you"} usually wear?</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {styles.map((s) => {
                const on = p.styles.includes(s.id);
                const pic = getProduct(merchant.muse.stylePics[s.id]!);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set({ styles: on ? p.styles.filter((x) => x !== s.id) : [...p.styles, s.id] })}
                    className={`overflow-hidden border text-left transition ${on ? "border-ink ring-1 ring-ink" : "border-edge hover:border-ink"}`}
                  >
                    <div className="relative aspect-[4/3] bg-studio">{pic && <ProductImage product={pic} sizes="160px" />}</div>
                    <div className={`px-3 py-2 ${on ? "bg-ink text-paper" : "bg-white"}`}>
                      <p className="text-[14px]">{s.label}</p>
                      <p className={`text-[12px] ${on ? "text-paper/70" : "text-stone"}`}>{s.note}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <Label hint="Optional">Colours to avoid</Label>
            <div className="flex flex-wrap gap-1.5">
              {colours.map((c) => {
                const on = p.avoidColours.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set({ avoidColours: on ? p.avoidColours.filter((x) => x !== c) : [...p.avoidColours, c] })}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] capitalize transition ${on ? "border-alert text-alert line-through" : "border-edge hover:border-ink"}`}
                  >
                    <Swatch colour={c} /> {c}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-2 border-t border-line bg-paper px-5 py-4 sm:px-7">
        {step > 0 ? (
          <button type="button" onClick={() => setStep((s) => s - 1)} className="border border-line px-5 text-[13px] hover:border-ink">
            Back
          </button>
        ) : editing ? (
          <button type="button" onClick={() => shop.doneEditingProfile()} className="border border-line px-5 text-[13px] hover:border-ink">
            Cancel
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => (step < STEPS.length - 1 ? setStep((s) => s + 1) : finish())}
          className="flex-1 bg-ink py-3.5 text-[13px] tracking-[0.1em] text-paper uppercase transition hover:bg-graphite"
        >
          {step < STEPS.length - 1 ? "Continue" : editing ? "Save profile" : "Start styling"}
        </button>
      </div>
    </div>
  );
}
