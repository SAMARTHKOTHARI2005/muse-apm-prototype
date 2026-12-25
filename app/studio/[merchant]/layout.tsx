import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudioShell } from "@/components/studio/studio-shell";
import { merchantById, merchants } from "@/lib/merchants";

// Every known address here is built ahead of time, so there is no loading state to design for.
export const instant = false;

export const generateStaticParams = () => merchants.map((m) => ({ merchant: m.id }));

export async function generateMetadata({ params }: LayoutProps<"/studio/[merchant]">): Promise<Metadata> {
  const name = merchantById((await params).merchant)?.name ?? "";
  return { title: { default: `Overview · ${name} · Muse Studio`, template: `%s · ${name} · Muse Studio` } };
}

export default async function Layout({ children, params }: LayoutProps<"/studio/[merchant]">) {
  const merchant = merchantById((await params).merchant);
  if (!merchant) notFound();
  return <StudioShell merchantId={merchant.id}>{children}</StudioShell>;
}
