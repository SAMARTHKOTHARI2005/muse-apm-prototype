"use client";
import { useState, useSyncExternalStore } from "react";
import { useStudio } from "../context";
import { Card, LINK, PRIMARY, SECONDARY, Tag } from "../ui";

const useOrigin = () =>
  useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );

const PLACES: [string, string][] = [
  ["Your own website", "Paste it just before </body> in the page template."],
  ["Shopify", "Online Store, Themes, Edit code, then theme.liquid. Paste it just before </body>."],
  ["WooCommerce", "Paste it in the footer box of a header-and-footer code plugin, or in your theme's footer.php."],
];

export function InstallView() {
  const { merchant, events, settings } = useStudio();
  const origin = useOrigin();
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const code = `<script async src="${origin}/muse.js" data-merchant="${merchant.id}"></script>`;
  const last = events.findLast((e) => e.type === "widget_loaded");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  };

  return (
    <>
      <Card title="One line of code" note="It adds the Muse button to your site. Muse opens over your page, with your voice, colours and rules.">
        <pre className="overflow-x-auto rounded-lg bg-[#0f172a] px-4 py-4 text-[13px] leading-relaxed text-[#e6ebf5]" tabIndex={0} aria-label="Install code">
          <code>{code}</code>
        </pre>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={copy} className={PRIMARY}>
            Copy code
          </button>
          <a href={`/demo-site.html?merchant=${merchant.id}`} target="_blank" rel="noreferrer" className={SECONDARY}>
            Open the test page
          </a>
          <p role="status" className="text-[13px] text-[#4b5563]">
            {copied === "yes" ? "Copied." : copied === "failed" ? "Your browser blocked copying. Select the code and copy it yourself." : ""}
          </p>
        </div>
        <p className="mt-4 max-w-[68ch] text-[13px] leading-relaxed text-[#5b6475]">The test page is a plain web page with none of this store&apos;s code in it, apart from that one line.</p>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Status" right={!last ? <Tag>Not seen yet</Tag> : settings.paused ? <Tag tone="warn">Installed, paused</Tag> : <Tag tone="good">Working</Tag>}>
          <p className="text-[14px] leading-relaxed text-[#374151]">
            {last
              ? `Last loaded on ${String(last.data?.site ?? "a website")}, ${new Date(last.t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.`
              : "Open the test page, or your site with the code on it, and this updates by itself."}
          </p>
          <p className="mt-3 text-[13px] text-[#5b6475]">The prototype can only see pages opened in this browser.</p>
        </Card>
        <Card title="Where to paste it">
          <dl className="space-y-3 text-[14px]">
            {PLACES.map(([where, how]) => (
              <div key={where}>
                <dt className="font-medium">{where}</dt>
                <dd className="text-[#4b5563]">{how}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <Card title="Telling your own cart" note="When a shopper adds a look, Muse announces it on your page. Listen for it to fill your own cart.">
        <pre className="overflow-x-auto rounded-lg bg-[#f4f5f8] px-4 py-4 text-[13px] leading-relaxed text-[#1f2937]" tabIndex={0} aria-label="Cart code">
          <code>{`window.addEventListener("muse:bag", (event) => {\n  // event.detail.items = [{ sku, qty }, …]\n});`}</code>
        </pre>
        <p className="mt-4 text-[13px] leading-relaxed text-[#5b6475]">
          The test page uses this for its bag count. Automatic product and stock sync with Shopify, WooCommerce or Magento isn&apos;t built in this prototype. To see what Muse needs from your products, use the{" "}
          <a href={`/studio/${merchant.id}/catalogue`} className={LINK}>
            catalogue check
          </a>
          .
        </p>
      </Card>
    </>
  );
}
