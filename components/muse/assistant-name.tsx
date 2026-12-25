"use client";
import { useStore } from "@/components/shop/store-context";

/** What this store calls its assistant. "Muse", unless the merchant chose another name. */
export const AssistantName = () => useStore().assistant;

/** A merchant's own copy, with the assistant's current name in it. */
export const Named = ({ text }: { text: string }) => text.replace(/\bMuse\b/g, useStore().assistant);
