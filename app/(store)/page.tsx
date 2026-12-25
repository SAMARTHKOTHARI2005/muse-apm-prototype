import type { Metadata } from "next";
import { StoreHome } from "@/components/storefront/home";
import { defaultMerchant as merchant } from "@/lib/merchants";

export const metadata: Metadata = { title: `${merchant.name} — ${merchant.tagline}` };

export default function Page() {
  return <StoreHome merchant={merchant} />;
}
