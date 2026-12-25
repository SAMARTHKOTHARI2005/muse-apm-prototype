// One product's address, for whichever merchant sells it. The page itself is drawn from the live catalogue.
import { notFound } from "next/navigation";
import { getProduct, merchantOf, sells } from "@/lib/catalogue";
import type { Merchant } from "@/lib/merchants";
import { LiveProduct } from "./live-product";

/** The merchant's own product, or nothing. */
export const productIn = (merchant: Merchant, id: string) => {
  const key = id.toUpperCase();
  return sells(merchant, key) ? getProduct(key) : undefined;
};

export function ProductPage({ merchant, id }: { merchant: Merchant; id: string }) {
  // Another store's product is a 404. An ID nobody knows may be one this merchant imported, which only the browser can tell.
  if (!productIn(merchant, id) && merchantOf(id.toUpperCase())) notFound();
  return <LiveProduct id={id} />;
}
