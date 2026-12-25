// Requests typed into Muse in this browser, one per conversation: "change the shoes" is the same shopper, not a new one.
import type { MuseEvent } from "@/lib/client/local-store";

export interface LiveRequest {
  text: string;
  occasion: string;
  budget: number | null;
  at: string;
}

export function liveRequests(events: MuseEvent[]): LiveRequest[] {
  const out: LiveRequest[] = [];
  let open: LiveRequest | null = null;
  for (const e of events) {
    if (e.type !== "brief") continue;
    if (e.data?.start !== false || !open) {
      open = { text: String(e.data?.text ?? ""), occasion: "", budget: null, at: new Date(e.t).toISOString() };
      out.push(open);
    }
    // What they'd settled on by the end is what the catalogue had to answer.
    if (typeof e.data?.occasion === "string") open.occasion = e.data.occasion;
    if (typeof e.data?.budget === "number") open.budget = e.data.budget;
  }
  return out.filter((r) => r.occasion);
}
