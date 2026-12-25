import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StoreShell } from "@/components/storefront/store-shell";
import { defaultMerchant, merchantById, merchants } from "@/lib/merchants";

// Every known address here is built ahead of time, so there is no loading state to design for.
export const instant = false;

// Any merchant listed in lib/merchants gets a full store here. No page is written for a particular one.
export const generateStaticParams = () => merchants.filter((m) => m !== defaultMerchant).map((m) => ({ merchant: m.id }));

export async function generateMetadata({ params }: LayoutProps<"/store/[merchant]">): Promise<Metadata> {
  const m = merchantById((await params).merchant);
  return m ? { title: { default: `${m.name} — ${m.tagline}`, template: `%s · ${m.name}` } } : {};
}

export default async function Layout({ children, params }: LayoutProps<"/store/[merchant]">) {
  const merchant = merchantById((await params).merchant);
  if (merchant === defaultMerchant) redirect("/");
  if (!merchant) notFound();
  return <StoreShell merchant={merchant}>{children}</StoreShell>;
}
