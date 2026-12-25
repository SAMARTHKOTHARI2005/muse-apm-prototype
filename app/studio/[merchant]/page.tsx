import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudioApp } from "@/components/studio/studio-app";
import { merchantById, merchants } from "@/lib/merchants";

// Every known address here is built ahead of time, so there is no loading state to design for.
export const instant = false;

export const generateStaticParams = () => merchants.map((m) => ({ merchant: m.id }));

export async function generateMetadata({ params }: PageProps<"/studio/[merchant]">): Promise<Metadata> {
  return { title: `Muse Studio · ${merchantById((await params).merchant)?.name ?? ""} (demo)` };
}

export default async function Page({ params }: PageProps<"/studio/[merchant]">) {
  const merchant = merchantById((await params).merchant);
  if (!merchant) notFound();
  return <StudioApp merchantId={merchant.id} />;
}
