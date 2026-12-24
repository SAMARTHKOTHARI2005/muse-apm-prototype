import type { Metadata } from "next";
import { StudioApp } from "@/components/studio/studio-app";

export const metadata: Metadata = { title: "Muse Studio · Urban Theory (demo)" };

export default function StudioPage() {
  return <StudioApp />;
}
