import type { Metadata } from "next";
import { ProductPage, productIn } from "@/components/storefront/product-page";
import { defaultMerchant as merchant } from "@/lib/merchants";

// Every known address here is built ahead of time, so there is no loading state to design for.
export const instant = false;

export const generateStaticParams = () => merchant.products.map((p) => ({ id: p.id.toLowerCase() }));

export async function generateMetadata({ params }: PageProps<"/product/[id]">): Promise<Metadata> {
  const p = productIn(merchant, (await params).id);
  return { title: p ? `${p.name} · ${merchant.name}` : merchant.name };
}

export default async function Page({ params }: PageProps<"/product/[id]">) {
  return <ProductPage merchant={merchant} id={(await params).id} />;
}
