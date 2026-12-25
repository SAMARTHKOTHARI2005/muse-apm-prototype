// The merchants on this Muse installation. To add a store: write its settings file, add its products, list it here.
import { tansenRow } from "./tansen-row";
import type { Merchant } from "./types";
import { urbanTheory } from "./urban-theory";

export type { Merchant } from "./types";
export { onShelf } from "./types";

export const merchants: Merchant[] = [urbanTheory, tansenRow];
export const defaultMerchant = urbanTheory;

export const merchantById = (id: unknown): Merchant | undefined => merchants.find((m) => m.id === id);
