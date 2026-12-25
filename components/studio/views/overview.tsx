"use client";
import Link from "next/link";
import { useMemo } from "react";
import { runningEdits } from "@/lib/edits";
import { inr } from "@/lib/explain";
import { checkHealth } from "@/lib/studio/catalogue-check";
import { DayColumns, Funnel } from "../charts";
import { useStudio } from "../context";
import { Card, Empty, LINK, pct, plural, Simulated, Stat, Tag } from "../ui";

export function Overview() {
  const { merchant, settings, data, edits, events, status } = useStudio();
  const href = (view: string) => `/studio/${merchant.id}/${view}`;
  const health = useMemo(() => checkHealth(merchant), [merchant]);
  const running = runningEdits(edits, merchant).length;
  const installed = events.some((e) => e.type === "widget_loaded");
  const s = data?.stats;
  const top = data?.opportunities.find((o) => !status[o.id] && !edits.some((e) => e.id === `edit-${o.id}` && e.active));

  const setup: { done: boolean; title: string; note: string; view: string }[] = [
    {
      done: health.complete === health.total,
      title: "Catalogue ready for Muse",
      note: health.complete === health.total ? `All ${health.total} products have the details Muse uses` : `${plural(health.total - health.complete, "product")} missing details`,
      view: "catalogue",
    },
    { done: !!settings.voice || !!settings.greeting, title: "Voice and greeting chosen", note: settings.voice || settings.greeting ? "Muse uses your own wording" : "Using the starting voice. Make it yours", view: "brand" },
    { done: running > 0, title: "First set approved", note: running ? `${plural(running, "set")} live in your store` : "Turn a lost look into something shoppers can buy", view: "demand" },
    { done: installed, title: "Installed on your website", note: installed ? "Muse has loaded on another page" : "Copy one line of code, or try the test page", view: "install" },
  ];
  const left = setup.filter((x) => !x.done).length;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Asked Muse" value={s ? s.sessions.toLocaleString("en-IN") : "–"} note="Shoppers who said what they needed, last 7 days" />
        <Stat label="Got a complete look" value={s ? pct(s.served / s.sessions) : "–"} note={s ? `${s.sessions - s.served} left with nothing to buy` : undefined} />
        <Stat label="Orders after Muse" value={s ? String(s.orders) : "–"} note="Muse was used first. It may not be the reason" simulated />
        <Stat label="Average order" value={s ? inr(s.aov) : "–"} note="Orders after Muse only" simulated />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="From request to order" note="How far shoppers got in the last 7 days.">
          {data ? <Funnel steps={data.analytics.funnel} /> : <Waiting />}
          <p className="mt-4 text-[13px] leading-relaxed text-[#5b6475]">
            This shows who used Muse and then bought, not what Muse caused. For that, see the{" "}
            <Link href={href("experiment")} className={LINK}>
              experiment
            </Link>
            .
          </p>
        </Card>
        <Card title="Requests by day" note="Whether each shopper got at least one complete look they could buy.">
          {data ? <DayColumns days={data.analytics.days} /> : <Waiting />}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <Card title="Worth doing next">
          {!data ? (
            <Waiting />
          ) : top ? (
            <>
              <p className="text-[18px] font-semibold leading-snug">{top.words.headline}</p>
              <p className="mt-2 max-w-[60ch] text-[14px] leading-relaxed text-[#374151]">{top.words.insight}</p>
              <p className="mt-3 text-[14px] text-[#374151]">
                {top.lost} of {plural(top.asked, "shopper")} got nothing.{" "}
                {top.proposal.kind === "edit" ? `A set at ${inr(top.proposal.price)} would have suited ${top.proposal.covers} of them.` : top.proposal.cheapest === null ? "You have no complete look for this occasion yet." : "Your cheapest look costs more than most of them wanted to spend."}
              </p>
              <Link href={href("demand")} className={`${LINK} mt-4 inline-block`}>
                Review the suggestion
              </Link>
            </>
          ) : (
            <Empty>Nothing needs you right now.</Empty>
          )}
        </Card>
        <Card title="Setup" right={left ? <Tag tone="info">{left} to do</Tag> : <Tag tone="good">All done</Tag>}>
          <ul className="-my-3 divide-y divide-[#eef0f4]">
            {setup.map((x) => (
              <li key={x.title}>
                <Link href={href(x.view)} className="flex items-start gap-3 py-3 hover:text-[#1d4ed8]">
                  <span aria-hidden="true" className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[12px] ${x.done ? "bg-[#1f8a5b] text-white" : "border border-[#9aa3b2]"}`}>
                    {x.done && "✓"}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium">
                      {x.title}
                      <span className="sr-only">{x.done ? " (done)" : " (to do)"}</span>
                    </span>
                    <span className="block text-[13px] text-[#5b6475]">{x.note}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Card title="Not in this demo" note="Parts of the full product that are left out here, so nothing on screen is mistaken for them.">
        <dl className="grid gap-x-8 gap-y-4 text-[14px] sm:grid-cols-2">
          {LEFT_OUT.map(([what, how]) => (
            <div key={what}>
              <dt className="font-medium">{what}</dt>
              <dd className="mt-0.5 leading-relaxed text-[#4b5563]">{how}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <p className="flex flex-wrap items-center gap-2 text-[13px] text-[#5b6475]">
        <Simulated /> marks anything a real store would measure and this prototype makes up.
      </p>
    </>
  );
}

const LEFT_OUT: [string, string][] = [
  ["Trying clothes on your own photo", "The full product takes the shopper's photo, with their consent, and shows your products on them. Here, Muse dresses a figure built from their measurements and never asks for a photo."],
  ["Real payments", "Checkout stops before money moves. In the full product it hands over to Razorpay Checkout."],
  ["Live stock and catalogue sync", "Both demo stores use a fixed catalogue. A real store would connect Shopify, WooCommerce or its own feed."],
  ["Photos from every side", "Clothes are photographed from the front only, so the sides and back on the figure are rebuilt from that photo."],
];

export const Waiting = () => <div className="h-[200px] animate-pulse rounded-lg bg-[#f0f2f5]" role="status" aria-label="Loading" />;
