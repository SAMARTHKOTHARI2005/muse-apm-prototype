import Image from "next/image";
import type { Product } from "@/lib/types";
import { ProductArt } from "./product-art";
import { RemoteImage } from "./remote-image";

/** The catalogue photo, or a drawn placeholder while a product has no photo. Parent must be `relative` and sized. */
export function ProductImage({ product, sizes, priority, className = "" }: { product: Product; sizes: string; priority?: boolean; className?: string }) {
  // Imported catalogues can point at the merchant's own image host.
  if (product.image && !product.image.startsWith("/")) return <RemoteImage product={product} priority={priority} className={className} />;
  if (product.image) {
    return <Image src={product.image} alt={product.description ?? product.name} fill sizes={sizes} quality={90} priority={priority} className={`object-contain ${className}`} />;
  }
  return (
    <div className={`absolute inset-0 flex items-center justify-center bg-studio ${className}`}>
      <ProductArt product={product} className="h-[82%] w-[82%]" />
    </div>
  );
}
