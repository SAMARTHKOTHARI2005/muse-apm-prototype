"use client";
import { useEffect, useEffectEvent } from "react";
import { lostLookFor } from "@/lib/demo-story";
import { useStudio } from "../context";
import { InsightCard } from "../insight-card";
import { OpportunityCard } from "../opportunity-card";
import { RangeBar } from "../range-bar";
import { Empty, LINK, plural } from "../ui";
import { Waiting } from "./overview";

export function InsightsView() {
  const { merchant, at, data, ai, edits, upsert, status, setStatus, outcomeFor } = useStudio();
  const open = data?.insights.filter((i) => status[i.id] !== "dismissed") ?? [];
  const lost = data?.opportunities ?? [];
  const dismissed = [...(data?.insights ?? []), ...lost].filter((x) => status[x.id] === "dismissed");

  // A link can point at one suggestion. It isn't on the page until the numbers arrive, so go to it then.
  const goToLinked = useEffectEvent(() => {
    const target = lostLookFor(window.location.hash, lost.filter((o) => status[o.id] !== "dismissed"));
    if (target) document.getElementById(target.id)?.scrollIntoView({ behavior: "instant" });
  });
  const ready = !!data;
  useEffect(() => {
    if (ready) goToLinked();
  }, [ready]);

  return (
    <>
      <RangeBar compare={false} />
      {!data ? (
        <Waiting />
      ) : (
        <>
          <div>
            <h2 className="text-[17px] font-semibold">From what shoppers did</h2>
            <p className="max-w-[70ch] text-[13px] text-[#5b6475]">Found by fixed rules in this period&apos;s visits. When there isn&apos;t enough data for a finding, nothing is shown.</p>
          </div>
          {open.map((x) => (
            <InsightCard key={x.id} insight={x} onDismiss={() => setStatus(x.id, "dismissed")} />
          ))}
          {open.length === 0 && <Empty>{data.now.sessions < 100 ? "Too few visits in this period to say anything useful. Try a longer one." : "Nothing stands out in this period."}</Empty>}

          <div className="flex flex-wrap items-end justify-between gap-2 pt-4">
            <div>
              <h2 className="text-[17px] font-semibold">Lost looks</h2>
              <p className="max-w-[70ch] text-[13px] text-[#5b6475]">Shoppers who left with nothing to buy, checked against your catalogue as it is now. Change, approve or dismiss each suggestion.</p>
            </div>
            <p className="text-[13px] text-[#5b6475]">{ai === "gemini" ? "Wording by Gemini" : "Standard wording"}, numbers by code</p>
          </div>
          {lost.map((o, i) => (
            <div key={o.id} id={o.id} className="scroll-mt-4 empty:hidden">
            <OpportunityCard
              opp={o}
              ai={ai}
              lead={i === 0}
              cap={merchant.discountCap}
              storeHref={at("/")}
              edit={edits.find((e) => e.id === `edit-${o.id}`)}
              status={status[o.id] ?? "open"}
              outcome={outcomeFor(`edit-${o.id}`)}
              onApprove={upsert}
              onToggle={(e) => upsert({ ...e, active: !e.active })}
              onDismiss={() => setStatus(o.id, "dismissed")}
              onSend={() => setStatus(o.id, "sent")}
            />
            </div>
          ))}
          {lost.every((o) => status[o.id] === "dismissed") && <Empty>No open suggestions.</Empty>}
          {dismissed.length > 0 && (
            <p className="text-[13px] text-[#5b6475]">
              {plural(dismissed.length, "suggestion")} dismissed.{" "}
              <button type="button" className={LINK} onClick={() => dismissed.forEach((o) => setStatus(o.id, null))}>
                Bring back
              </button>
            </p>
          )}
        </>
      )}
    </>
  );
}
