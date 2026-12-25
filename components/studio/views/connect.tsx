"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useStudio } from "../context";
import { Card, FIELD, LINK, PRIMARY, SECONDARY, Tag } from "../ui";
import { useSetup, useSetupState, type Platform, type SetupState } from "../use-setup";
import { Tick } from "./overview";

const useOrigin = () =>
  useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );

interface Info {
  name: string;
  /** Works in this prototype, or only shows how it would go. */
  real: boolean;
  about: string;
  paste: string;
  steps: string[];
}
const PLATFORMS: Record<Platform, Info> = {
  demo: { name: "Demo store", real: true, about: "Already connected. Its catalogue, bag and Muse all work here.", paste: "Nothing to paste: Muse is already part of the demo store.", steps: [] },
  custom: { name: "Custom website", real: true, about: "Works here. Add your products from a file, then paste one line of code.", paste: "Paste it just before </body> in your page template.", steps: [] },
  shopify: {
    name: "Shopify", real: false, about: "Would bring in products, prices and stock, and keep them up to date.", paste: "Online Store, Themes, Edit code, then theme.liquid. Paste it just before </body>.",
    steps: ["You approve Muse in your Shopify admin, for products, stock and orders", "Your catalogue comes in, and Muse flags missing details", "Shopify tells Muse whenever a price or stock count changes", "Finished orders come back, so reports show real sales and returns"],
  },
  woocommerce: {
    name: "WooCommerce", real: false, about: "Would read products and stock through WooCommerce's own API.", paste: "The footer box of a header-and-footer code plugin, or your theme's footer.php.",
    steps: ["You create a read-only key in WooCommerce's settings", "Your catalogue comes in, and Muse flags missing details", "WooCommerce tells Muse whenever a price or stock count changes", "Finished orders come back to the reports"],
  },
  magento: {
    name: "Magento", real: false, about: "Would read your catalogue through an integration you approve.", paste: "Content, Design, Configuration, then the HTML footer box.",
    steps: ["You add an integration in the Magento admin and approve what it can read", "Your catalogue comes in, and Muse flags missing details", "Changes are picked up on a schedule", "Finished orders come back to the reports"],
  },
  app: {
    name: "Mobile app", real: false, about: "Would come as a small kit for iPhone and Android. Today the panel can be opened in a web view.", paste: "Open the address below in a web view inside your app.",
    steps: ["Your developers open Muse's address in a web view", "Your app listens for the pieces a shopper adds", "Your own bag and checkout take over"],
  },
};
const ORDER: Platform[] = ["demo", "shopify", "woocommerce", "magento", "custom", "app"];

export function ConnectView() {
  const { merchant, settings, events } = useStudio();
  const steps = useSetup();
  const [setup, save] = useSetupState();
  const origin = useOrigin();
  const done = steps.filter((s) => s.done).length;
  const info = PLATFORMS[setup.platform] ?? PLATFORMS.demo;
  const last = events.findLast((e) => e.type === "widget_loaded");
  const code = `<script async src="${origin}/muse.js" data-merchant="${merchant.id}"></script>`;
  const address = `${origin}/embed/${merchant.id}`;

  return (
    <>
      <Card title={done === steps.length ? "Everything is set up" : "Get Muse live"} right={<Tag tone={done === steps.length ? "good" : "info"}>{`${done} of ${steps.length} done`}</Tag>}>
        <ol className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s, i) => {
            const body = (
              <span className="flex items-start gap-3 py-2.5">
                <Tick done={s.done} />
                <span>
                  <span className="block text-[14px] font-medium">
                    {i + 1}. {s.title}
                    <span className="sr-only">{s.done ? " (done)" : " (to do)"}</span>
                  </span>
                  <span className="block text-[13px] text-[#5b6475]">{s.note}</span>
                </span>
              </span>
            );
            return (
              <li key={s.id}>
                {s.view === "connect" ? (
                  <a href={`#${s.id}`} className="block hover:text-[#1d4ed8]">
                    {body}
                  </a>
                ) : (
                  <Link href={`/studio/${merchant.id}/${s.view}`} className="block hover:text-[#1d4ed8]">
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </Card>

      <Business key={setup.site + setup.sells + setup.city} setup={setup} onSave={(b) => save((now) => ({ ...now, ...b }))} />

      <Card title="Connect your store" note="Two of these work in this prototype. The rest show how the connection would go.">
        <span id="store" className="block scroll-mt-6" />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ORDER.map((id) => {
            const p = PLATFORMS[id];
            const on = setup.platform === id;
            return (
              <li key={id}>
                <button type="button" aria-pressed={on} onClick={() => save((now) => ({ ...now, platform: id }))} className={`h-full w-full rounded-lg border p-4 text-left ${on ? "border-[#2563eb] bg-[#f5f8ff]" : "border-[#cfd4dd] hover:bg-[#f6f7f9]"}`}>
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[15px] font-medium">{p.name}</span>
                    {id === "demo" ? <Tag tone="good">Connected</Tag> : p.real ? <Tag tone="good">Works here</Tag> : <Tag tone="warn">Walk-through</Tag>}
                  </span>
                  <span className="mt-1.5 block text-[13px] leading-relaxed text-[#4b5563]">{p.about}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div aria-live="polite">
          {info.steps.length > 0 && (
            <div className="mt-5 rounded-lg bg-[#f6f7f9] p-5">
              <p className="text-[15px] font-medium">How connecting {info.name} would go</p>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[14px] text-[#374151]">
                {info.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <p className="mt-4 max-w-[70ch] text-[13px] leading-relaxed text-[#5b6475]">Nothing is connected when you choose this: it needs an app registered with {info.name === "Mobile app" ? "Apple and Google" : info.name} and your approval there. Your demo store keeps running on its own catalogue.</p>
            </div>
          )}
          {setup.platform === "custom" && (
            <p className="mt-5 text-[14px]">
              Next,{" "}
              <Link href={`/studio/${merchant.id}/catalogue#import`} className={LINK}>
                add your products from a file
              </Link>
              , then paste the code below.
            </p>
          )}
        </div>
      </Card>

      <Card title="See it as a shopper" right={events.some((e) => e.type === "muse_opened") ? <Tag tone="good">Tried</Tag> : <Tag>Not tried yet</Tag>}>
        <span id="preview" className="block scroll-mt-6" />
        <p className="max-w-[68ch] text-[14px] leading-relaxed text-[#374151]">Everything you&apos;ve saved is already on in the demo store. What you do there shows up in your reports.</p>
        <Link href={merchant.base || "/"} className={`${SECONDARY} mt-4`}>
          Open the store
        </Link>
      </Card>

      <Card title="Put Muse on your website" note={info.paste} right={!last ? <Tag>Not seen yet</Tag> : settings.paused ? <Tag tone="warn">Installed, off</Tag> : <Tag tone="good">Working</Tag>}>
        <span id="install" className="block scroll-mt-6" />
        <Snippet key={setup.platform} text={setup.platform === "app" ? address : code} label={setup.platform === "app" ? "Address" : "Install code"}>
          <a href={`/demo-site.html?merchant=${merchant.id}`} target="_blank" rel="noreferrer" className={SECONDARY}>
            Open the test page
          </a>
        </Snippet>
        <p className="mt-4 max-w-[70ch] text-[13px] leading-relaxed text-[#5b6475]">
          {last
            ? `Last loaded on ${String(last.data?.site ?? "a website")}, ${new Date(last.t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}. `
            : "Open the test page, or your site with the code on it, and this updates by itself. "}
          The test page is a plain web page with none of this store&apos;s code in it, apart from that one line. This prototype can only see pages opened in this browser.
        </p>
      </Card>

      <Card title="Telling your own bag" note="When a shopper adds a look, Muse announces it on your page. Listen for it to fill your own bag.">
        <pre className="overflow-x-auto rounded-lg bg-[#f4f5f8] px-4 py-4 text-[13px] leading-relaxed text-[#1f2937]" tabIndex={0} aria-label="Bag code">
          <code>{`window.addEventListener("muse:bag", (event) => {\n  // event.detail.items = [{ sku, qty }, …]\n});`}</code>
        </pre>
        <p className="mt-3 text-[13px] text-[#5b6475]">The test page uses this for its bag count.</p>
      </Card>
    </>
  );
}

function Snippet({ text, label, children }: { text: string; label: string; children: React.ReactNode }) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  };
  return (
    <>
      <pre className="overflow-x-auto rounded-lg bg-[#0f172a] px-4 py-4 text-[13px] leading-relaxed text-[#e6ebf5]" tabIndex={0} aria-label={label}>
        <code>{text}</code>
      </pre>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} className={PRIMARY}>
          Copy
        </button>
        {children}
        <p role="status" className="text-[13px] text-[#4b5563]">
          {copied === "yes" ? "Copied." : copied === "failed" ? "Your browser blocked copying. Select the text and copy it yourself." : ""}
        </p>
      </div>
    </>
  );
}

const SELLS = ["Men's clothing", "Women's clothing", "Clothing for everyone", "Occasion and festive wear", "Something else"];

function Business({ setup, onSave }: { setup: SetupState; onSave: (b: Pick<SetupState, "site" | "sells" | "city">) => void }) {
  const { merchant } = useStudio();
  const [site, setSite] = useState(setup.site);
  const [sells, setSells] = useState(setup.sells);
  const [city, setCity] = useState(setup.city);
  const [tried, setTried] = useState(false);
  const host = site.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const siteProblem = !host ? "Add your website, so Muse knows where it will live." : !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(host) ? "That doesn't look like a web address. Try yourstore.com." : null;
  const problem = siteProblem ?? (!sells ? "Say what you sell." : null);
  const dirty = host !== setup.site || sells !== setup.sells || city.trim() !== setup.city;
  return (
    <Card title="Your business" note="Kept in this browser only.">
      <span id="business" className="block scroll-mt-6" />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (!problem) onSave({ site: host, sells, city: city.trim() });
        }}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="block text-[13px] text-[#374151]">
          Store name
          <input value={merchant.name} readOnly className={`${FIELD} mt-1.5 bg-[#f6f7f9]`} />
        </label>
        <label className="block text-[13px] text-[#374151]">
          Website
          <input value={site} maxLength={80} placeholder="yourstore.com" onChange={(e) => setSite(e.target.value)} aria-invalid={tried && !!siteProblem} className={`${FIELD} mt-1.5`} />
          {tried && siteProblem && <span role="alert" className="mt-1 block text-[#a11c1c]">{siteProblem}</span>}
        </label>
        <label className="block text-[13px] text-[#374151]">
          What you sell
          <select value={sells} onChange={(e) => setSells(e.target.value)} aria-invalid={tried && !sells} className={`${FIELD} mt-1.5`}>
            <option value="">Choose one</option>
            {SELLS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {tried && !sells && <span role="alert" className="mt-1 block text-[#a11c1c]">Say what you sell.</span>}
        </label>
        <label className="block text-[13px] text-[#374151]">
          City <span className="text-[#5b6475]">(optional)</span>
          <input value={city} maxLength={40} onChange={(e) => setCity(e.target.value)} className={`${FIELD} mt-1.5`} />
        </label>
        <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
          <button type="submit" disabled={!dirty} className={PRIMARY}>
            Save
          </button>
          <p role="status" className="text-[13px] text-[#4b5563]">
            {!dirty && setup.site ? "Saved." : ""}
          </p>
        </div>
      </form>
    </Card>
  );
}
