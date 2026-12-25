"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { MuseMark } from "@/components/muse/muse-mark";
import { ProductImage } from "@/components/product/product-image";
import { ArrowUpIcon, CameraIcon, CloseIcon } from "@/components/ui/icons";
import { getProduct } from "@/lib/catalogue";
import { shrink } from "@/lib/client/pictures";
import { merchantById } from "@/lib/merchants";
import { accentProblem, ASSISTANT, buttonLabelFor, LOGO_MAX, type Settings, type Widget } from "@/lib/merchants/settings";
import { useStudio } from "../context";
import { Card, FIELD, LINK, SECONDARY, Segmented } from "../ui";
import { SaveBar, useDraft } from "../use-draft";

const MINE: (keyof Settings)[] = ["widget", "greeting", "accent"];
const MUSE_BLUE = "#1d54dd";

export function WidgetView() {
  const { merchant } = useStudio();
  const base = merchantById(merchant.id)!;
  const draft = useDraft(MINE);
  const { d, set } = draft;
  const w = d.widget;
  const style = (patch: Partial<Widget>) => set({ widget: { ...w, ...patch } });
  const file = useRef<HTMLInputElement>(null);
  const [logoProblem, setLogoProblem] = useState<string | null>(null);

  const [typed, setTyped] = useState<string | null>(null);
  const hex = typed ?? d.accent ?? MUSE_BLUE;
  const badHex = !/^#[0-9a-f]{6}$/i.test(hex);
  const issue = typed === null ? null : badHex ? "Use a colour code like #7a1f2b." : accentProblem(hex, base);
  const pick = (value: string) => {
    setTyped(value);
    if (/^#[0-9a-f]{6}$/i.test(value) && !accentProblem(value, base)) set({ accent: value.toLowerCase() === MUSE_BLUE ? null : value });
  };

  const takeLogo = async (f: File | undefined) => {
    if (!f) return;
    setLogoProblem(null);
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return setLogoProblem("Use a PNG, JPG or WebP picture.");
    try {
      const logo = await squareLogo(f);
      if (logo.length > LOGO_MAX) return setLogoProblem("That picture is too detailed to use this small. Try a simpler version.");
      style({ logo });
    } catch {
      setLogoProblem("That picture couldn't be opened. Try another one.");
    }
  };

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.15fr]">
        <div className="min-w-0 space-y-5">
          <Card title="Name and words">
            <div className="space-y-4">
              <Text label="Assistant's name" value={w.name} max={24} placeholder={ASSISTANT} onChange={(name) => style({ name })} />
              <Text label="Button label" value={w.label} max={28} placeholder={buttonLabelFor({ ...w, label: null })} onChange={(label) => style({ label })} />
              <Text label="Welcome message" value={d.greeting} max={120} placeholder={`Welcome to ${merchant.name}`} onChange={(greeting) => set({ greeting })} />
              <p className="text-[12px] text-[#5b6475]">The panel always says it&apos;s by Razorpay, whatever you call the assistant.</p>
            </div>
          </Card>
          <Card title="Colours and type">
            <div className="space-y-5">
              <div>
                <label htmlFor="accent" className="block text-[13px] text-[#374151]">
                  Brand colour
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <input type="color" aria-label="Pick a brand colour" value={badHex ? (d.accent ?? MUSE_BLUE) : hex} onChange={(e) => pick(e.target.value)} className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-[#cfd4dd] bg-white p-1" />
                  <input id="accent" value={hex} maxLength={7} onChange={(e) => pick(e.target.value)} aria-invalid={!!issue} aria-describedby="accent-note" className={`${FIELD} max-w-[130px] font-mono`} />
                  {d.accent && (
                    <button type="button" onClick={() => { setTyped(null); set({ accent: null }); }} className={SECONDARY}>
                      Use Muse&apos;s blue
                    </button>
                  )}
                </div>
                <p id="accent-note" className={`mt-1.5 text-[13px] ${issue ? "text-[#a11c1c]" : "text-[#5b6475]"}`}>
                  {issue ?? "Used for the button, links and highlights in Muse, and the accents in your store."}
                </p>
              </div>
              <div>
                <p className="text-[13px] text-[#374151]">Logo</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <Mark logo={w.logo} size={44} />
                  <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-label="Logo file" onChange={(e) => { void takeLogo(e.target.files?.[0]); e.target.value = ""; }} />
                  <button type="button" onClick={() => file.current?.click()} className={SECONDARY}>
                    {w.logo ? "Change logo" : "Add a logo"}
                  </button>
                  {w.logo && (
                    <button type="button" onClick={() => style({ logo: null })} className={LINK}>
                      Remove
                    </button>
                  )}
                </div>
                {logoProblem && <p role="alert" className="mt-1.5 text-[13px] text-[#a11c1c]">{logoProblem}</p>}
              </div>
              <Pick label="Typeface" value={w.font} options={[{ value: "muse", label: "Muse" }, { value: "store", label: "Your headings" }, { value: "serif", label: "Serif" }]} onChange={(font) => style({ font })} />
              <Pick label="Theme" value={w.mode} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} onChange={(mode) => style({ mode })} />
            </div>
          </Card>
          <Card title="Place and size">
            <div className="space-y-5">
              <Pick label="Side of the screen" value={w.side} options={[{ value: "left", label: "Left" }, { value: "right", label: "Right" }]} onChange={(side) => style({ side })} />
              <Pick label="Panel width" value={w.width} options={[{ value: 480, label: "Narrow" }, { value: 600, label: "Medium" }, { value: 720, label: "Wide" }]} onChange={(width) => style({ width })} />
              <p className="text-[12px] text-[#5b6475]">On a phone the panel always fills the screen.</p>
            </div>
          </Card>
        </div>
        <Preview d={d} accent={issue ? d.accent : typed && !badHex && typed.toLowerCase() !== MUSE_BLUE ? typed : d.accent} />
      </div>
      <SaveBar draft={draft} problem={issue ? "Fix the brand colour to save." : null} onUndo={() => setTyped(null)} />
    </>
  );
}

/** Fits the logo into a small square, so it can live with the settings. */
async function squareLogo(f: File): Promise<string> {
  const src = await shrink(f, 256);
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 144;
  const k = Math.min(144 / img.width, 144 / img.height);
  c.getContext("2d")!.drawImage(img, (144 - img.width * k) / 2, (144 - img.height * k) / 2, img.width * k, img.height * k);
  return c.toDataURL("image/webp", 0.9).startsWith("data:image/webp") ? c.toDataURL("image/webp", 0.9) : c.toDataURL("image/png");
}

function Text({ label, value, max, placeholder, onChange }: { label: string; value: string | null; max: number; placeholder: string; onChange: (v: string | null) => void }) {
  return (
    <label className="block text-[13px] text-[#374151]">
      {label}
      <input value={value ?? ""} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value || null)} className={`${FIELD} mt-1.5`} />
    </label>
  );
}

function Pick<T extends string | number>({ label, ...rest }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] text-[#374151]">{label}</p>
      <Segmented label={label} {...rest} />
    </div>
  );
}

const Mark = ({ logo, size }: { logo: string | null; size: number }) =>
  // eslint-disable-next-line @next/next/no-img-element -- a small picture held in the settings
  logo ? <img src={logo} alt="" className="shrink-0 rounded-full bg-white object-contain" style={{ width: size, height: size }} /> : <MuseMark size={size} />;

/** The store page and Muse on it, drawn small with the settings on this page. */
function Preview({ d, accent }: { d: Settings; accent: string | null }) {
  const { merchant } = useStudio();
  const [open, setOpen] = useState(true);
  const [phone, setPhone] = useState(false);
  const w = d.widget;
  const name = w.name?.trim() || ASSISTANT;
  const vars = { ...merchant.theme, ...(accent ? { "--muse-accent": accent, "--color-clay": accent } : {}), "--store-display": merchant.theme["--font-display"] ?? "var(--font-serif), ui-serif, Georgia, serif" } as CSSProperties;
  const hero = merchant.store.hero.look.map(getProduct).filter((p) => !!p);
  const place = w.side === "left" ? "left-0" : "right-0";
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setRoom(e.contentRect.width));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  // Drawn at the size it really is, then scaled to fit.
  const [wide, high, most] = phone ? [390, 700, 0.8] : [1180, 800, 0.52];
  const scale = room ? Math.min(most, room / wide) : most;

  return (
    <div className="min-w-0 lg:sticky lg:top-5">
      <Card title="Preview" note="Changes as you type. Shoppers see it once you save." right={<div className="flex flex-wrap gap-2"><Segmented label="Show" value={open ? "panel" : "button"} options={[{ value: "panel", label: "Panel" }, { value: "button", label: "Button" }]} onChange={(v) => setOpen(v === "panel")} /><Segmented label="Screen" value={phone ? "phone" : "desktop"} options={[{ value: "desktop", label: "Desktop" }, { value: "phone", label: "Phone" }]} onChange={(v) => setPhone(v === "phone")} /></div>}>
        <div ref={box} />
        <div className="overflow-hidden rounded-lg border border-[#e3e6ec]" style={{ maxWidth: wide * scale, height: high * scale, marginInline: "auto" }} aria-hidden="true" inert>
          <div className="relative origin-top-left overflow-hidden bg-paper text-ink" style={{ ...vars, width: wide, height: high, transform: `scale(${scale})` }}>
            <p className="border-b border-line py-6 text-center font-display text-[26px]">{merchant.name}</p>
            <div className={`grid gap-6 p-8 ${phone ? "" : "grid-cols-2"}`}>
              <div>
                <p className="eyebrow">{merchant.store.season}</p>
                <p className="mt-3 font-display text-[60px] leading-none">
                  {merchant.store.headline[0]}
                  <br />
                  <em className="text-clay">{merchant.store.headline[1]}</em>
                </p>
              </div>
              <div className="relative h-[420px] bg-studio">{hero[0] && <ProductImage product={hero[0]} sizes="500px" />}</div>
            </div>
            {!open && (
              <div className={`muse absolute bottom-6 ${w.side === "left" ? "left-6" : "right-6"} flex items-center gap-3 rounded-full bg-night py-2.5 pl-2.5 pr-5 text-paper shadow-xl`} style={accent ? { background: accent } : undefined}>
                <Mark logo={w.logo} size={36} />
                <span>
                  <span className="block text-[13px]">{buttonLabelFor(w)}</span>
                  <span className="block text-[12px] text-paper/80">{w.name ? `${name}, your AI stylist` : "Your AI stylist"}</span>
                </span>
              </div>
            )}
            {open && <div className="absolute inset-0 bg-ink/45" />}
            {open && (
              <div data-mode={w.mode} data-font={w.font}>
                <div className={`muse absolute inset-y-0 ${place} flex flex-col bg-paper text-ink`} style={{ width: phone ? "100%" : w.width }}>
                  <div className="on-dark flex items-center gap-3 bg-night px-7 py-5 text-paper">
                    <Mark logo={w.logo} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[19px] font-medium leading-tight">{name}</p>
                      <p className="text-[13px] text-paper/75">Your AI stylist at {merchant.name}, by Razorpay</p>
                    </div>
                    <CloseIcon size={18} />
                  </div>
                  <div className="flex-1 px-7 pt-7">
                    {d.greeting && <p className="mb-3 text-[15px] text-graphite">{d.greeting}</p>}
                    <p className="font-display text-[40px] leading-[1.06]">What are we dressing you for?</p>
                    <ul className="mt-4">
                      {merchant.store.prompts.slice(0, 3).map((p) => (
                        <li key={p} className="border-b border-line py-3 text-[14px]">
                          {p}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-5 text-[14px] text-clay underline underline-offset-4">Why this works</p>
                  </div>
                  <div className="flex items-center gap-3 border-t border-line px-7 py-5">
                    <span className="flex h-[54px] flex-1 items-center gap-3 rounded-xl border border-edge bg-white px-4 text-[15px] text-stone">
                      <CameraIcon size={18} /> Where are you headed?
                    </span>
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-clay text-white">
                      <ArrowUpIcon size={18} />
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
