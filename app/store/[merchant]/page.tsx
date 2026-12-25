import { notFound } from "next/navigation";
import { StoreHome } from "@/components/storefront/home";
import { merchantById } from "@/lib/merchants";

// Every known address here is built ahead of time, so there is no loading state to design for.
export const instant = false;

export default async function Page({ params }: PageProps<"/store/[merchant]">) {
  const merchant = merchantById((await params).merchant);
  if (!merchant) notFound();
  return <StoreHome merchant={merchant} />;
}
