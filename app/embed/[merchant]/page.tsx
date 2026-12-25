import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmbedHost } from "@/components/embed/embed-host";
import { merchantById, merchants } from "@/lib/merchants";

export const instant = false;

export const metadata: Metadata = { title: "Muse", robots: { index: false } };

export const generateStaticParams = () => merchants.map((m) => ({ merchant: m.id }));

export default async function Page({ params }: PageProps<"/embed/[merchant]">) {
  const merchant = merchantById((await params).merchant);
  if (!merchant) notFound();
  return <EmbedHost merchantId={merchant.id} />;
}
