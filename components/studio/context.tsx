"use client";
// One load of the merchant's data, shared by every Studio page, so moving between pages never reloads or disagrees.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useMerchantStore, type Store } from "@/components/shop/store-context";
import type { OpportunityWords } from "@/lib/ai/merchant-words";
import { useLocal, type MuseEvent } from "@/lib/client/local-store";
import type { Settings } from "@/lib/merchants/settings";
import type { Analytics } from "@/lib/studio/analytics";
import { liveRequests } from "@/lib/studio/live-requests";
import type { Opportunity, StudioStats } from "@/lib/studio/opportunities";
import type { Edit } from "@/lib/types";

export type OppView = Opportunity & { words: OpportunityWords };
export interface EditOutcome {
  shown: number;
  added: number;
  orders: number;
}
interface StudioData {
  stats: StudioStats;
  analytics: Analytics;
  opportunities: OppView[];
  recent: { text: string; at: string }[];
}
type Status = Record<string, "dismissed" | "sent">;

interface Studio extends Store {
  change: (patch: Partial<Settings>) => void;
  data: StudioData | null;
  failed: boolean;
  loading: boolean;
  refresh: () => void;
  /** Who wrote the insights: Gemini once its words arrive, plain rules until then or if it can't. */
  ai: "gemini" | "rules";
  events: MuseEvent[];
  edits: Edit[];
  upsert: (edit: Edit) => void;
  removeEdit: (id: string) => void;
  status: Status;
  setStatus: (id: string, value: "dismissed" | "sent" | null) => void;
  outcomeFor: (editId: string) => EditOutcome;
}

const NO_EDITS: Edit[] = [];
const NO_EVENTS: MuseEvent[] = [];
const NO_STATUS: Status = {};
const Context = createContext<Studio | null>(null);

export function StudioProvider({ merchantId, children }: { merchantId: string; children: ReactNode }) {
  const [store, change] = useMerchantStore(merchantId);
  const { merchant, keys, settings } = store;
  const [edits, setEdits] = useLocal<Edit[]>(keys.edits, NO_EDITS);
  const [events] = useLocal<MuseEvent[]>(keys.events, NO_EVENTS);
  const [status, saveStatus] = useLocal<Status>(keys.studio, NO_STATUS);
  const [data, setData] = useState<StudioData | null>(null);
  const [words, setWords] = useState<Record<string, OpportunityWords>>({});
  const [ai, setAi] = useState<"gemini" | "rules">("rules");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [turn, setTurn] = useState(0);

  // Only a new request typed into Muse changes the numbers, so other events don't trigger a reload.
  const live = useMemo(
    () => JSON.stringify(liveRequests(events)),
    [events],
  );
  const ask = useMemo(() => ({ merchant: merchant.id, settings, live: JSON.parse(live) as unknown }), [merchant.id, settings, live]);

  useEffect(() => {
    const stop = new AbortController();
    const post = async (words: boolean) => {
      const res = await fetch("/api/studio", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...ask, words }), signal: stop.signal });
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    };
    const t = window.setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      try {
        setData((await post(false)) as StudioData);
      } catch {
        if (!stop.signal.aborted) setFailed(true);
        return;
      } finally {
        if (!stop.signal.aborted) setLoading(false);
      }
      try {
        const w = (await post(true)) as { words: Record<string, OpportunityWords>; ai: "gemini" | "rules" };
        setWords(w.words);
        setAi(w.ai);
      } catch {
        /* the numbers are already on screen with plain wording */
      }
    }, 0);
    return () => {
      window.clearTimeout(t);
      stop.abort();
    };
  }, [ask, turn]);

  const refresh = useCallback(() => setTurn((n) => n + 1), []);

  const value = useMemo<Studio>(
    () => ({
      ...store,
      change,
      data: data && { ...data, opportunities: data.opportunities.map((o) => ({ ...o, words: words[o.id] ?? o.words })) },
      failed,
      loading,
      refresh,
      ai,
      events,
      edits,
      upsert: (edit) => setEdits((all) => [...all.filter((e) => e.id !== edit.id), edit]),
      removeEdit: (id) => setEdits((all) => all.filter((e) => e.id !== id)),
      status,
      setStatus: (id, v) =>
        saveStatus((s) => {
          const next = { ...s };
          if (v) next[id] = v;
          else delete next[id];
          return next;
        }),
      outcomeFor: (id) => {
        const o: EditOutcome = { shown: 0, added: 0, orders: 0 };
        for (const e of events) {
          if (e.type === "edit_shown" && e.data?.editId === id) o.shown++;
          if (e.type === "add_look" && e.data?.editId === id) o.added++;
          if (e.type === "purchase" && Array.isArray(e.data?.editIds) && (e.data.editIds as string[]).includes(id)) o.orders++;
        }
        return o;
      },
    }),
    [store, change, data, words, failed, loading, refresh, ai, events, edits, setEdits, status, saveStatus],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useStudio(): Studio {
  const s = useContext(Context);
  if (!s) throw new Error("useStudio must be used inside StudioProvider");
  return s;
}
