import type { Metadata } from "next";
import { StudioApp } from "@/components/studio/studio-app";
import { defaultMerchant as merchant } from "@/lib/merchants";

export const metadata: Metadata = { title: `Muse Studio · ${merchant.name} (demo)` };

export default function StudioPage() {
  return <StudioApp merchantId={merchant.id} />;
}
