"use client";
import { useMemo } from "react";
import { useLocal } from "@/lib/client/local-store";
import { ended, planById, settle, START, type PlanState } from "@/lib/studio/plans";
import { dayOf } from "@/lib/studio/metrics";
import { useStudio } from "./context";

/** This store's plan and what it has used this month. Kept in this browser, like everything else in the demo. */
export function usePlan() {
  const { merchant, keys, data } = useStudio();
  const [saved, save] = useLocal<PlanState>(keys.plan, START);
  const today = data?.today ?? dayOf(0);
  const month = today.slice(0, 7);
  return useMemo(() => {
    const state = settle(saved, month);
    const used = data?.months.find((m) => m.month === month);
    return { state, plan: planById(state.id), over: ended(state, month), today, month, sessions: used?.asked ?? 0, averageOrder: merchant.demo.test.order[0], save };
  }, [saved, month, today, data, merchant, save]);
}
