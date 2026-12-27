"use client";
// The frame around every Studio page: which store, where you are, and a constant reminder of what is demo data.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { DemoBar } from "@/components/demo/demo-bar";
import { merchants } from "@/lib/merchants";
import { VIEWS } from "@/lib/studio/views";
import { StudioProvider, useStudio } from "./context";
import { plural, PRIMARY, SECONDARY, Tag } from "./ui";

export function StudioShell({ merchantId, children }: { merchantId: string; children: ReactNode }) {
  return (
    <StudioProvider key={merchantId} merchantId={merchantId}>
      <Frame>{children}</Frame>
    </StudioProvider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { merchant, settings, at, loading, refresh, failed, data } = useStudio();
  const router = useRouter();
  const here = usePathname().split("/")[3] ?? "";
  const view = VIEWS.find((v) => v.id === here) ?? VIEWS[0];
  const href = (id: string) => `/studio/${merchant.id}${id && `/${id}`}`;
  const n = data?.now;
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    // On a phone the pages sit in a scrolling row, so bring the current one into it.
    const on = tabs.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (on) tabs.current!.scrollLeft = on.offsetLeft - 80;
  }, [view]);

  const link = (v: (typeof VIEWS)[number], className: string) => (
    <Link
      key={v.id}
      href={href(v.id)}
      aria-current={v.id === view.id ? "page" : undefined}
      className={`${className} ${v.id === view.id ? "bg-[#eaf1fe] font-medium text-[#1d4ed8]" : "text-[#374151] hover:bg-[#f4f5f8]"}`}
    >
      {v.label}
    </Link>
  );
  const picker = (
    <select
      aria-label="Store"
      value={merchant.id}
      onChange={(e) => router.push(`/studio/${e.target.value}${view.id && `/${view.id}`}`)}
      className="w-full rounded-lg border border-[#cfd4dd] bg-white px-2.5 py-2 text-[14px] text-[#0f172a]"
    >
      {merchants.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="min-h-dvh bg-[#f4f5f8] font-sans text-[#0f172a]">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <DemoBar side="studio" storeHref={at("/")} studioHref={`/studio/${merchant.id}`} />
      <div className="lg:flex">
      <aside className="sticky top-(--demo-bar) hidden h-[calc(100dvh-var(--demo-bar))] w-[232px] shrink-0 flex-col border-r border-[#e3e6ec] bg-white overflow-y-auto px-4 py-5 lg:flex">
        <p className="px-2 text-[16px] font-semibold tracking-tight">Muse Studio</p>
        <p className="px-2 text-[12px] text-[#5b6475]">Razorpay · concept</p>
        <div className="mt-5">{picker}</div>
        <nav aria-label="Studio" className="mt-4 space-y-0.5 text-[14px]">
          {VIEWS.map((v, i) => (
            <div key={v.id}>
              {v.group !== VIEWS[i - 1]?.group && <p className={`px-2.5 pb-1 text-[12px] text-[#5b6475] ${i ? "pt-4" : ""}`}>{v.group}</p>}
              {link(v, "block rounded-lg px-2.5 py-2")}
            </div>
          ))}
        </nav>
        <p className="mt-auto px-2 pt-6 text-[12px] leading-relaxed text-[#5b6475]">Concept prototype for an APM assignment, not a Razorpay product. {merchant.name} is fictional.</p>
      </aside>

      <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
        <div className="border-b border-[#e3e6ec] bg-white px-4 pt-4 lg:hidden">
          <div className="flex items-center justify-between gap-4">
            <p className="text-[16px] font-semibold">Muse Studio</p>
            <div className="w-[170px]">{picker}</div>
          </div>
          <nav ref={tabs} aria-label="Studio" className="relative -mx-4 mt-3 flex gap-1 overflow-x-auto px-4 pb-3 text-[14px]">
            {VIEWS.map((v) => link(v, "shrink-0 rounded-lg px-3 py-2"))}
          </nav>
        </div>
        <header className="border-b border-[#e3e6ec] bg-white px-4 py-5 sm:px-8">
          <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-3 text-[22px] font-semibold tracking-tight">
                {view.label} {settings.paused && <Tag tone="warn">Muse is paused</Tag>}
              </h1>
              <p className="text-[14px] text-[#5b6475]">{view.about}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={refresh} disabled={loading} className={SECONDARY}>
                {loading ? "Loading…" : "Refresh"}
              </button>
              <Link href={at("/")} className={PRIMARY}>
                Open store
              </Link>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1180px] space-y-5 px-4 py-6 sm:px-8">
          {!["brand", "widget", "settings", "connect"].includes(here) && (
          <p className="rounded-lg border border-[#f3d9a4] bg-[#fffaf0] px-4 py-2.5 text-[13px] leading-relaxed text-[#7a4300]">
            <strong className="font-semibold">Demo data.</strong> {n ? `${(n.sessions - n.live).toLocaleString("en-IN")} of these visits are` : "These visits are"} made up
            {n?.live ? `, and ${plural(n.live, "is", "are")} yours, from this browser` : ". Use Muse in the store and your own visits are added"}. The looks they got are worked out for real from the catalogue. Try-ons, bags and orders in the made-up visits are simulated.
          </p>
          )}
          {failed && (
            <p role="alert" className="rounded-lg border border-[#f3c1c1] bg-[#fdf3f3] px-4 py-3 text-[14px] text-[#a11c1c]">
              Studio couldn&apos;t load this store&apos;s numbers.{" "}
              <button type="button" onClick={refresh} className="font-medium underline underline-offset-4">
                Try again
              </button>
            </p>
          )}
          {children}
        </div>
      </main>
      </div>
    </div>
  );
}
