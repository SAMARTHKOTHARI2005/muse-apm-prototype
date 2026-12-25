import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductPage, productIn } from "@/components/storefront/product-page";
import { defaultMerchant, merchantById, merchants } from "@/lib/merchants";

// Every known address here is built ahead of time, so there is no loading state to design for.
export const instant = false;

export const generateStaticParams = () => merchants.filter((m) => m !== defaultMerchant).flatMap((m) => m.products.map((p) => ({ merchant: m.id, id: p.id.toLowerCase() })));

export async function generateMetadata({ params }: PageProps<"/store/[merchant]/product/[id]">): Promise<Metadata> {
  const { merchant, id } = await params;
  const m = merchantById(merchant);
  return { title: (m && productIn(m, id)?.name) ?? "Not found" };
}

export default async function Page({ params }: PageProps<"/store/[merchant]/product/[id]">) {
  const { merchant, id } = await params;
  const m = merchantById(merchant);
  if (!m) notFound();
  return <ProductPage merchant={m} id={id} />;
}
