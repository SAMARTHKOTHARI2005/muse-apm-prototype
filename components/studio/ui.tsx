// The Studio's building blocks: one card, one tag, one set of button and field styles, so every page matches.
import type { ReactNode } from "react";

export const BUTTON = "inline-flex min-h-10 items-center justify-center rounded-lg px-4 text-[14px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563eb] disabled:cursor-not-allowed disabled:opacity-45";
export const PRIMARY = `${BUTTON} bg-[#2563eb] text-white hover:bg-[#1d4ed8]`;
export const SECONDARY = `${BUTTON} border border-[#cfd4dd] bg-white text-[#1f2937] hover:bg-[#f6f7f9]`;
export const FIELD = "w-full rounded-lg border border-[#cfd4dd] bg-white px-3 py-2.5 text-[14px] text-[#0f172a] outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20";
export const LINK = "text-[13px] font-medium text-[#1d4ed8] underline-offset-4 hover:underline";

export function Card({ title, note, right, children, className = "" }: { title?: string; note?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-xl border border-[#e3e6ec] bg-white p-5 sm:p-6 ${className}`}>
      {(title || right) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-[16px] font-semibold text-[#0f172a]">{title}</h2>}
            {note && <p className="mt-0.5 max-w-[68ch] text-[13px] leading-relaxed text-[#5b6475]">{note}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

const TONES = {
  good: "bg-[#e8f6ee] text-[#14633f]",
  warn: "bg-[#fff4e0] text-[#8a4b00]",
  bad: "bg-[#fdecec] text-[#a11c1c]",
  info: "bg-[#eaf1fe] text-[#1d4ed8]",
  plain: "bg-[#f0f2f5] text-[#4b5563]",
};
/** A state is always a word, never just a colour. */
export function Tag({ tone = "plain", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium ${TONES[tone]}`}>{children}</span>;
}

export const Simulated = () => <Tag tone="warn">Simulated</Tag>;

export function Stat({ label, value, note, simulated }: { label: string; value: string; note?: string; simulated?: boolean }) {
  return (
    <div className="rounded-xl border border-[#e3e6ec] bg-white p-4 sm:p-5">
      <p className="flex flex-wrap items-center gap-2 text-[13px] text-[#5b6475]">
        {label} {simulated && <Simulated />}
      </p>
      <p className="mt-1.5 text-[26px] font-semibold tracking-tight text-[#0f172a]">{value}</p>
      {note && <p className="mt-0.5 text-[12px] leading-snug text-[#5b6475]">{note}</p>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-[#f6f7f9] px-4 py-5 text-[14px] text-[#4b5563]">{children}</p>;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
export const pct = (x: number) => `${Math.round(x * 100)}%`;
