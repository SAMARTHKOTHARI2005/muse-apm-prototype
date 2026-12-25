"use client";
// Adjust the avatar. This only changes how the figure is drawn; sizes come from the profile.
import { parseAvatar, type AvatarLook, type Beard, type Hair, type Step } from "@/lib/figure";
import { ftIn } from "@/components/profile/fields";
import { FITS, SKIN_TONES, type StyleProfile } from "@/lib/profile";

const SHAPE: { key: "shoulders" | "middle" | "legs"; label: string; steps: [string, string, string] }[] = [
  { key: "shoulders", label: "Shoulders", steps: ["Narrower", "Average", "Broader"] },
  { key: "middle", label: "Middle", steps: ["Flatter", "Average", "Fuller"] },
  { key: "legs", label: "Legs", steps: ["Shorter", "Average", "Longer"] },
];
const HAIR: [Hair, string][] = [["short", "Short"], ["crop", "Crop"], ["wavy", "Fuller"], ["long", "Long"], ["bun", "Bun"], ["none", "None"]];
const BEARD: [Beard, string][] = [["none", "None"], ["stubble", "Stubble"], ["full", "Full"]];

function Options<T extends string | number>({ label, value, options, onPick }: { label: string; value: T | null; options: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[13px] text-graphite">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([v, text]) => (
          <button
            key={String(v)}
            type="button"
            aria-pressed={value === v}
            onClick={() => onPick(v)}
            className={`min-h-10 flex-1 border px-3 text-[13px] transition ${value === v ? "border-ink bg-ink text-paper" : "border-edge bg-white/60 hover:border-ink"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function FigureEditor({ person, onChange }: { person: StyleProfile; onChange: (next: StyleProfile) => void }) {
  const look = parseAvatar(person.avatar);
  const set = (patch: Partial<AvatarLook>) => onChange({ ...person, avatar: { ...look, ...patch } });
  return (
    <div className="space-y-6">
      <label className="block">
        <span className="flex justify-between text-[13px] text-graphite">
          Height <span className="tabular-nums text-ink">{person.heightCm ? `${person.heightCm} cm · ${ftIn(person.heightCm)}` : "Not set, drawn at average"}</span>
        </span>
        <input type="range" min={150} max={200} value={person.heightCm ?? 172} onChange={(e) => onChange({ ...person, heightCm: Number(e.target.value) })} className="mt-2 h-8 w-full accent-ink" />
      </label>
      <label className="block">
        <span className="flex justify-between text-[13px] text-graphite">
          Weight, only to draw the figure <span className="tabular-nums text-ink">{person.weightKg ? `${person.weightKg} kg` : "Not set"}</span>
        </span>
        <input type="range" min={45} max={120} value={person.weightKg ?? 70} onChange={(e) => onChange({ ...person, weightKg: Number(e.target.value) })} className="mt-2 h-8 w-full accent-ink" />
        <span className="block text-[12px] text-stone">Never used to choose a size.{person.weightKg && <button type="button" onClick={(e) => { e.preventDefault(); onChange({ ...person, weightKg: null }); }} className="ml-2 underline underline-offset-4">Clear</button>}</span>
      </label>
      {SHAPE.map((s) => (
        <Options key={s.key} label={s.label} value={look[s.key]} options={([-1, 0, 1] as Step[]).map((v, i) => [v, s.steps[i]] as const)} onPick={(v) => set({ [s.key]: v })} />
      ))}
      <Options label="How you like clothes to fit" value={person.fit} options={FITS.map((f) => [f.id, f.label] as const)} onPick={(fit) => onChange({ ...person, fit })} />
      <fieldset>
        <legend className="mb-2 text-[13px] text-graphite">Skin tone</legend>
        <div className="flex gap-2">
          {SKIN_TONES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-label={t.label}
              aria-pressed={person.skinTone === t.id}
              onClick={() => onChange({ ...person, skinTone: person.skinTone === t.id ? null : t.id })}
              className={`h-11 w-11 rounded-full border-2 border-paper ring-2 transition ${person.skinTone === t.id ? "ring-ink" : "ring-line hover:ring-edge"}`}
              style={{ background: t.swatch }}
            />
          ))}
        </div>
      </fieldset>
      <Options label="Hair" value={look.hair} options={HAIR} onPick={(hair) => set({ hair })} />
      <Options label="Beard" value={look.beard} options={BEARD} onPick={(beard) => set({ beard })} />
      <Options label="Figure" value={look.presentation} options={[["masculine", "Masculine"], ["feminine", "Feminine"]] as const} onPick={(presentation) => set({ presentation })} />
    </div>
  );
}
