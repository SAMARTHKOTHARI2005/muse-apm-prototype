"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ProductImage } from "@/components/product/product-image";
import { inr } from "@/lib/explain";
import { merchantById } from "@/lib/merchants";
import { writeLocal } from "@/lib/client/local-store";
import { PLATFORM_DISCOUNT_MAX, RETENTION, type Settings } from "@/lib/merchants/settings";
import { useStudio } from "../context";
import { Switch } from "../product-editor";
import { BUTTON, Card, FIELD, LINK, plural, SECONDARY, Tag } from "../ui";
import { SaveBar, useDraft } from "../use-draft";

const MINE: (keyof Settings)[] = ["paused", "tryOn", "uploads", "discountCap", "excluded", "retentionDays"];

export function SettingsView() {
  const { merchant, keys, events } = useStudio();
  const base = merchantById(merchant.id)!;
  const draft = useDraft(MINE);
  const { d, set } = draft;
  const [find, setFind] = useState("");
  const [wiping, setWiping] = useState(false);
  const cap = d.discountCap ?? base.discountCap;
  const q = find.trim().toLowerCase();
  const matches = q ? merchant.products.filter((p) => p.active && `${p.name} ${p.id} ${p.category}`.toLowerCase().includes(q)).slice(0, 8) : [];
  const toggle = (id: string) => set({ excluded: d.excluded.includes(id) ? d.excluded.filter((x) => x !== id) : [...d.excluded, id] });
  const href = (view: string) => `/studio/${merchant.id}/${view}`;

  return (
    <>
      <Card title="What's switched on" right={d.paused ? <Tag tone="warn">Muse is off</Tag> : <Tag tone="good">Muse is on</Tag>}>
        <div className="space-y-5">
          <Switch label="Muse" note="Turn it off and your store carries on as normal." on={!d.paused} onChange={(on) => set({ paused: !on })} />
          <Switch label="Try-on" note="Seeing a look on the 3D figure or on the shopper's own photo. Off hides every try-on button and the dressing room." on={d.tryOn} onChange={(tryOn) => set({ tryOn })} />
          <Switch label="Picture uploads" note="Shoppers can show Muse a picture and ask for something like it." on={d.uploads} onChange={(uploads) => set({ uploads })} />
        </div>
      </Card>

      <Card title="What Muse may do">
        <label className="block max-w-[520px]">
          <span className="flex justify-between text-[14px]">
            Largest discount on a set <strong className="font-semibold tabular-nums">{cap}%</strong>
          </span>
          <input type="range" min={0} max={PLATFORM_DISCOUNT_MAX} value={cap} onChange={(e) => set({ discountCap: Number(e.target.value) === base.discountCap ? null : Number(e.target.value) })} className="mt-3 w-full accent-[#2563eb]" />
          <span className="mt-1 block text-[13px] text-[#5b6475]">Muse never suggests more, and sets above it stop running. The most any store can choose is {PLATFORM_DISCOUNT_MAX}%.</span>
        </label>

        <div className="mt-7 max-w-[640px]">
          <label htmlFor="exclude" className="block text-[14px]">
            Products Muse shouldn&apos;t suggest
          </label>
          <p className="text-[13px] text-[#5b6475]">They stay on sale, and shoppers can still find them and style them themselves.</p>
          <input id="exclude" type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search your products" className={`${FIELD} mt-2`} />
          {q && (
            <ul className="mt-2 divide-y divide-[#eef0f4]">
              {matches.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2 text-[14px]">
                  <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-md bg-studio">
                    <ProductImage product={p} sizes="44px" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {p.name} <span className="text-[13px] text-[#5b6475]">{inr(p.price)}</span>
                  </span>
                  <button type="button" onClick={() => toggle(p.id)} className={LINK}>
                    {d.excluded.includes(p.id) ? "Allow" : "Leave out"}
                  </button>
                </li>
              ))}
              {matches.length === 0 && <li className="py-3 text-[14px] text-[#5b6475]">No product matches “{find.trim()}”.</li>}
            </ul>
          )}
          {d.excluded.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Left out">
              {d.excluded.map((id) => {
                const name = merchant.products.find((p) => p.id === id)?.name ?? id;
                return (
                  <li key={id}>
                    <button type="button" onClick={() => toggle(id)} aria-label={`Allow ${name} again`} className="min-h-9 rounded-full bg-[#f0f2f5] px-3.5 text-[13px] hover:bg-[#e3e6ec]">
                      {name} <span aria-hidden="true">×</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-[14px]">
            {d.blocked.length ? `Categories left out: ${d.blocked.join(", ")}. ` : "Every category is allowed. "}
            <Link href={href("brand")} className={LINK}>
              Choose categories
            </Link>
          </p>
        </div>

        <div className="mt-7 border-t border-[#eef0f4] pt-5">
          <p className="text-[14px]">Always on, for every store</p>
          <ul className="mt-2 grid gap-x-8 gap-y-1.5 text-[13px] text-[#4b5563] sm:grid-cols-2">
            <li>Only products you have in stock, in the shopper&apos;s size</li>
            <li>Prices and totals come from your catalogue, never the AI</li>
            <li>A shopper&apos;s budget is never quietly broken</li>
            <li>No set goes live until you approve it</li>
          </ul>
        </div>
      </Card>

      <Card title="Shoppers' data">
        <div className="space-y-6">
          <label className="block max-w-[320px] text-[14px]">
            Keep styling history for
            <select value={d.retentionDays} onChange={(e) => set({ retentionDays: Number(e.target.value) })} className={`${FIELD} mt-1.5`}>
              {RETENTION.map((n) => (
                <option key={n} value={n}>
                  {n === 365 ? "1 year" : `${n} days`}
                </option>
              ))}
            </select>
            <span className="mt-1.5 block text-[13px] text-[#5b6475]">Older visits are deleted the next time the store opens.</span>
          </label>
          <ul className="space-y-1.5 text-[13px] text-[#4b5563]">
            <li>Photos and pictures are never stored by your store or by Muse&apos;s servers. A shopper can keep their own photo on their own device.</li>
            <li>You see counts and requests, never a shopper&apos;s measurements, skin tone or photos.</li>
            <li>Shoppers can see, change and delete their style profile themselves.</li>
          </ul>
          <div className="flex flex-wrap items-center gap-3 border-t border-[#eef0f4] pt-5">
            <p className="mr-auto text-[14px]">
              {events.length ? `${plural(events.length, "event")} recorded in this browser.` : "Nothing recorded in this browser yet."}
            </p>
            {wiping ? (
              <>
                <span className="text-[14px]">Delete them? Your own visits leave the reports. This can&apos;t be undone.</span>
                <button type="button" onClick={() => { writeLocal(keys.events, []); setWiping(false); }} className={`${BUTTON} bg-[#a11c1c] text-white hover:bg-[#861616]`}>
                  Delete
                </button>
                <button type="button" onClick={() => setWiping(false)} className={SECONDARY}>
                  Keep them
                </button>
              </>
            ) : (
              events.length > 0 && (
                <button type="button" onClick={() => setWiping(true)} className={SECONDARY}>
                  Delete recorded visits
                </button>
              )
            )}
          </div>
        </div>
      </Card>

      <Connections />
      <SaveBar draft={draft} />
    </>
  );
}

function Connections() {
  const { merchant, events, catalogue } = useStudio();
  const [ai, setAi] = useState<{ stylist: boolean; photo: boolean } | null>(null);
  useEffect(() => {
    let on = true;
    const ask = (path: string) => fetch(path).then((r) => r.json()).then((x: { ai?: boolean }) => !!x.ai).catch(() => false);
    void Promise.all([ask("/api/picture"), ask("/api/try-on")]).then(([stylist, photo]) => on && setAi({ stylist, photo }));
    return () => {
      on = false;
    };
  }, []);
  const installed = events.some((e) => e.type === "widget_loaded");
  const rows: [string, ReactNode, string][] = [
    ["Stylist's language model", !ai ? <Tag>Checking</Tag> : ai.stylist ? <Tag tone="good">Connected</Tag> : <Tag tone="warn">Not connected</Tag>, ai && !ai.stylist ? "Muse still works, on fixed rules and standard wording." : "Google Gemini. It reads requests and writes replies. It never sets a price or picks stock."],
    ["Photo try-on by AI", !ai ? <Tag>Checking</Tag> : ai.photo ? <Tag tone="good">Connected</Tag> : <Tag>Not connected</Tag>, "Needs a paid image model. Without it, shoppers see clothes laid over their photo, on their own device."],
    ["Store and catalogue", <Tag key="s" tone="good">Demo store</Tag>, `${plural(merchant.products.length, "product")}${catalogue.added.length ? `, ${catalogue.added.length} from files` : ""}. Live sync with a store platform isn't built.`],
    ["Widget on your website", installed ? <Tag key="w" tone="good">Seen</Tag> : <Tag key="w">Not seen yet</Tag>, "Shows up once a page with the code has loaded in this browser."],
    ["Payments", <Tag key="p" tone="warn">Simulated</Tag>, "Checkout stops before money moves. A real store would hand over to Razorpay Checkout."],
    ["Team access", <Tag key="t">Not in this demo</Tag>, "One person, one browser. Sign-in and roles would come with a real account."],
  ];
  return (
    <Card title="Connections" note="What is real here, and what isn't.">
      <ul className="-my-3 divide-y divide-[#eef0f4]">
        {rows.map(([what, state, note]) => (
          <li key={what} className="grid gap-x-6 gap-y-1 py-3 text-[14px] sm:grid-cols-[14rem_9rem_1fr] sm:items-baseline">
            <span className="font-medium">{what}</span>
            <span>{state}</span>
            <span className="text-[13px] leading-relaxed text-[#4b5563]">{note}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
