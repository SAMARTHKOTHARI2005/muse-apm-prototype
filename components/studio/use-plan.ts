"use client";
import { useMemo } from "react";
import { useLocal } from "@/lib/client/local-store";
import { ended, planById, settle, START, type PlanState } from "@/lib/studio/plans";
import { dayOf } from "@/lib/studio/metrics";
import { useStudio } from "./context";

/** Which plan allowance each kind of usage counts against. */
export const INCLUDED = { asked: "requests", tryOns: "tryOns" } as const;

/** This store's plan and what it has used this month. Kept in this browser, like everything else in the demo. */
export function usePlan() {
  const { keys, data } = useStudio();
  const [saved, save] = useLocal<PlanState>(keys.plan, START);
  const today = data?.today ?? dayOf(0);
  const month = today.slice(0, 7);
  return useMemo(() => {
    const state = settle(saved, month);
    const used = data?.months.find((m) => m.month === month);
    return { state, plan: planById(state.id), over: ended(state, month), today, month, usage: { asked: used?.asked ?? 0, tryOns: used?.tryOns ?? 0 }, save };
  }, [saved, month, today, data, save]);
}
