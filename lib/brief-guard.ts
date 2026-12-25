import { getProduct } from "./catalogue";
import { SLOT_ORDER } from "./garments";
import { OCCASIONS } from "./occasions";
import { isEvent } from "./events";
import { isStyle } from "./styles";
import type { Brief } from "./types";

/** The browser sends the previous brief back to us, so check its shape before using it. */
export function isBrief(b: unknown): b is Brief {
  if (!b || typeof b !== "object") return false;
  const x = b as Record<string, unknown>;
  const strings = (v: unknown) => Array.isArray(v) && v.length < 100 && v.every((s) => typeof s === "string");
  return (
    (x.occasion === null || (typeof x.occasion === "string" && Object.hasOwn(OCCASIONS, x.occasion))) &&
    (x.budget === null || (typeof x.budget === "number" && x.budget > 0)) &&
    typeof x.formality === "number" &&
    strings(x.styles) &&
    (x.styles as unknown[]).every(isStyle) &&
    strings(x.avoidColours) &&
    (x.likeColours === undefined || strings(x.likeColours)) &&
    (x.exclude === undefined || strings(x.exclude)) &&
    (x.slots === undefined || (strings(x.slots) && (x.slots as string[]).every((s) => (SLOT_ORDER as string[]).includes(s)))) &&
    (x.kinds === undefined || (!!x.kinds && typeof x.kinds === "object")) &&
    (x.kindColours === undefined ||
      (!!x.kindColours && typeof x.kindColours === "object" && Object.values(x.kindColours).every(strings))) &&
    (x.owned === undefined || (!!x.owned && typeof x.owned === "object")) &&
    (x.direction === undefined || ["traditional", "contemporary", "fusion"].includes(x.direction as string)) &&
    (x.pinned === undefined || (strings(x.pinned) && (x.pinned as string[]).length <= 5 && (x.pinned as string[]).every((id) => !!getProduct(id)))) &&
    (x.goal === undefined || x.goal === "taller") &&
    (x.vibe === undefined || (typeof x.vibe === "string" && x.vibe.length <= 80)) &&
    (x.fabrics === undefined || strings(x.fabrics)) &&
    (x.palette === undefined || strings(x.palette)) &&
    (x.sizes === undefined || (!!x.sizes && typeof x.sizes === "object" && Object.values(x.sizes).every((v) => typeof v === "string"))) &&
    (x.event === undefined || isEvent(x.event)) &&
    (x.favourites === undefined || strings(x.favourites)) &&
    (x.dislikes === undefined || strings(x.dislikes)) &&
    (x.leaning === undefined || x.leaning === "unisex") &&
    (x.fit === undefined || x.fit === "slim" || x.fit === "regular" || x.fit === "relaxed")
  );
}
