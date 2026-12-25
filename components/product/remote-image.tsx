"use client";
import { useState } from "react";
import type { Product } from "@/lib/types";
import { ProductArt } from "./product-art";

/** A photo on the merchant's own host. If it can't be loaded, the drawn placeholder stands in. */
export function RemoteImage({ product, priority, className }: { product: Product; priority?: boolean; className: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (broken === product.image)
    return (
      <div className={`absolute inset-0 flex items-center justify-center bg-studio ${className}`}>
        <ProductArt product={product} className="h-[82%] w-[82%]" />
      </div>
    );
  // eslint-disable-next-line @next/next/no-img-element -- hosts aren't known ahead of time
  return <img src={product.image} alt={product.description ?? product.name} loading={priority ? "eager" : "lazy"} onError={() => setBroken(product.image!)} className={`absolute inset-0 h-full w-full object-contain ${className}`} />;
}
