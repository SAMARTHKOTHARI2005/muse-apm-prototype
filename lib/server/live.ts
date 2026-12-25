// Server only. The merchant as they are for one request: their settings and product edits, checked, and visible to that request alone.
import { AsyncLocalStorage } from "node:async_hooks";
import { catalogueWith, setCatalogueSource, type Catalogue } from "@/lib/catalogue";
import { merchantById, type Merchant } from "@/lib/merchants";
import { parseOverlay, withOverlay } from "@/lib/merchants/overlay";
import { parseSettings, withSettings, type Settings } from "@/lib/merchants/settings";

const scope = new AsyncLocalStorage<Catalogue>();
setCatalogueSource(() => scope.getStore());

/** Null when the request doesn't name a merchant we know. */
export function liveMerchant(body: Record<string, unknown> | null): { merchant: Merchant; settings: Settings; edited: boolean } | null {
  const base = merchantById(body?.merchant);
  if (!base) return null;
  const overlay = parseOverlay(body!.catalogue, base);
  const stocked = withOverlay(base, overlay);
  const settings = parseSettings(body!.settings, stocked);
  return { merchant: withSettings(stocked, settings), settings, edited: stocked !== base };
}

export const forMerchant = <T,>(merchant: Merchant, run: () => Promise<T>): Promise<T> => scope.run(catalogueWith(merchant), run);
