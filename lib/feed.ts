// The "For you" feed: looks built for one shopper across occasions, by the same rules Muse uses. No AI here.
import { isAvailable } from "./catalogue";
import { recommendable } from "./merchants/settings";
import type { Merchant } from "./merchants/types";
import { explainLook, lookTitle } from "./explain";
import { OCCASIONS } from "./occasions";
import { buildOutfits, inSize } from "./outfits";
import { applyProfile, fitMatches, recommendSizes, stylesAt, type StyleProfile } from "./profile";
import { styleLabel } from "./styles";
import type { Brief, LookView, Occasion, Product } from "./types";

const FEED_OCCASIONS: { id: Occasion; label: string; heading: string }[] = [
  { id: "festive", label: "Festive", heading: "For the sangeet" },
  { id: "engagement", label: "Weddings", heading: "For the engagement" },
  { id: "office", label: "Office", heading: "For the client meeting" },
  { id: "date", label: "Date night", heading: "For dinner" },
  { id: "casual", label: "Weekend", heading: "For the weekend" },
];

/** Only the occasions this merchant dresses people for. */
export const feedOccasions = (m: Merchant) => FEED_OCCASIONS.filter((o) => m.muse.occasions.some((x) => x.id === o.id));

export interface FeedItem {
  key: string;
  occasion: Occasion;
  heading: string;
  look: LookView;
  brief: Brief;
  /** Short reasons this look is personal, e.g. "In your size". */
  tags: string[];
}

export const lookKey = (ids: string[]) => [...ids].sort().join("+");

export function feedBrief(merchant: Merchant, occasion: Occasion, budget: number | null, profile: StyleProfile, exclude: string[]): Brief {
  return applyProfile(
    {
      occasion,
      budget,
      styles: occasion === "festive" ? ["festive"] : [],
      avoidColours: [],
      formality: OCCASIONS[occasion].formality,
      exclude: exclude.length ? exclude : undefined,
    },
    profile,
    merchant.sizing,
  );
}

/** Up to three looks per occasion, interleaved so the feed keeps changing. Skipped lead pieces stay out. */
export function buildFeed(merchant: Merchant, profile: StyleProfile, budget: number | null, skippedIds: string[], only?: Occasion): FeedItem[] {
  const columns = feedOccasions(merchant).filter((o) => !only || o.id === only).map((o) => {
    const brief = feedBrief(merchant, o.id, budget, profile, skippedIds);
    return buildOutfits(brief, recommendable(merchant)).outfits.map<FeedItem>((outfit) => {
      const ids = outfit.items.map((p) => p.id);
      const tags: string[] = [];
      if (brief.sizes && outfit.items.every((p) => p.slot === "accessory" || brief.sizes![p.slot])) tags.push("In your size");
      const liked = outfit.items.find((p) => brief.palette?.includes(p.colour));
      if (liked) tags.push(`Has ${liked.colour}, a colour you like`);
      if (profile.fit && outfit.items.some((p) => fitMatches(p, profile.fit))) tags.push(`${profile.fit[0].toUpperCase()}${profile.fit.slice(1)} fit`);
      const style = stylesAt(profile, o.id).find((s) => outfit.items.some((p) => p.styles.includes(s)));
      if (style) tags.push(styleLabel(style));
      return {
        key: `${o.id}:${lookKey(ids)}`,
        occasion: o.id,
        heading: o.heading,
        look: { ids, title: lookTitle(outfit.items), note: explainLook(outfit.items, brief).join(" ") },
        brief,
        tags,
      };
    });
  });
  const out: FeedItem[] = [];
  for (let i = 0; i < 3; i++) for (const col of columns) if (col[i]) out.push(col[i]);
  return out;
}

/** Single pieces for the home page band: in stock in their size, leaning to their colours, fit and style. */
export function pickForYou(merchant: Merchant, profile: StyleProfile, n = 4): Product[] {
  const sizes = recommendSizes(profile, merchant.sizing);
  const liked = [...profile.likeColours, ...(profile.learned?.likeColours ?? [])];
  const favourites = [...profile.categories, ...(profile.learned?.categories ?? [])];
  const score = (p: Product) =>
    (liked.includes(p.colour) ? 3 : 0) + (favourites.includes(p.category) ? 2 : 0) - p.styles.filter((s) => profile.dislikes.includes(s)).length * 2 + p.styles.filter((s) => profile.styles.includes(s)).length * 2 + (fitMatches(p, profile.fit) ? 1 : 0);
  const pool = recommendable(merchant)
    .filter((p) => p.slot !== "accessory" && isAvailable(p) && inSize(p, sizes[p.slot as keyof typeof sizes]) && !profile.avoidColours.includes(p.colour))
    .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  // One per category first, so the band isn't four shirts.
  const picked: Product[] = [];
  for (const p of pool) if (picked.length < n && !picked.some((x) => x.category === p.category)) picked.push(p);
  for (const p of pool) if (picked.length < n && !picked.includes(p)) picked.push(p);
  return picked;
}
