"use client";
import { useStore } from "@/components/shop/store-context";
import { MuseMark } from "./muse-mark";

/** The assistant's face in this store: the merchant's logo if they added one, else Muse's own mark. */
export function AssistantMark({ size, busy, className = "" }: { size: number; busy?: boolean; className?: string }) {
  const { logo } = useStore().settings.widget;
  if (!logo) return <MuseMark size={size} busy={busy} className={className} />;
  // eslint-disable-next-line @next/next/no-img-element -- a small picture held in the merchant's settings
  return <img src={logo} alt="" width={size} height={size} className={`shrink-0 rounded-full bg-white object-contain ${busy ? "animate-pulse" : ""} ${className}`} style={{ width: size, height: size }} />;
}
