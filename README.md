# Razorpay Muse — prototype

A concept for the Razorpay AI APM assignment (Track 1: Recover and Grow with AI).
Muse is a merchant product: an AI stylist the merchant deploys on their storefront, plus **Muse Studio**,
where the merchant sees demand Muse could not serve and approves the fix.

Urban Theory is a fictional menswear brand. All products, prices, stock and sessions are demo data.
Nothing here is connected to Razorpay systems, a real merchant or real payments.

## Run it

```bash
npm install
npm run dev
```

- Storefront: http://localhost:3000
- Muse Studio (merchant): http://localhost:3000/studio

Optional AI (free tier works). Create `.env.local`:

```
GEMINI_API_KEY=your-key
# optional overrides
GEMINI_MODEL=gemini-flash-latest
GEMINI_IMAGE_MODEL=gemini-2.5-flash-image
```

Without a key everything still works in **basic mode**: keyword rules read the brief and write the notes,
and try-on shows a friendly fallback. The UI says which mode answered.

## One Muse, many merchants

Muse is the platform; stores are data. Two fictional merchants run on the same code:

| | Urban Theory | Tansen Row |
|---|---|---|
| Address | `/` | `/store/tansen-row` |
| Sells | Everyday menswear, 83 pieces | Occasion wear, 29 pieces, no shirts |
| Sizes | S to XXL, waist 30 to 38 | Chest 36 to 46, trousers S to XL |
| Muse Studio | `/studio` | `/studio/tansen-row` |

**To add a merchant:** write a settings file in `lib/merchants/` (name, voice, look, size chart, delivery, discount cap, starter content), add its products in `data/merchants/<id>/`, and list it in `lib/merchants/index.ts`. Its store, Muse, dressing room and Studio then exist. `tests/merchants.test.ts` checks the setup is complete and that Muse's code names no merchant.

**Kept apart:** every request names its merchant and the server drops anyone else's products. Bags, profiles, saved looks and events are stored per merchant. In this prototype both catalogues ship in the same browser bundle; a production build would load only the merchant's own.

## The shopper journey

- **Store:** every product opens its own page (`/product/ut-sh-01`) with sizes and stock, add to bag, a size guide, "Complete the look" and similar pieces. Grid cards have quick add in a size.
- **Style profile:** before styling, Muse asks who it is dressing: for whom, gender, height, weight, shoe size, fit, skin tone (optional) and style. `lib/profile.ts` turns this into sizes (simple weight and height bands, shown in the size guide) and a colour palette that nudges ranking. It is saved in the browser only.
- **Muse:** after the profile, the shopper picks the occasion, what to wear and a budget, or types it. Every look must be in stock in their sizes; the look card preselects those sizes.
- **For you** (`/for-you`): a Glance-style feed of complete looks across occasions, built by the same rules. Save (♥) or skip (✕); skipped pieces stay out of the feed.

## How Muse thinks

1. **Read.** Gemini (`lib/ai/stylist.ts`) turns the message into one small instruction, a `Move`: new request, adjust, swap a piece, keep a piece, richer, cheaper, or a question. If Gemini is busy or there is no key, keyword rules (`lib/stylist.ts`) produce the same `Move`.
2. **Act.** `lib/turn.ts` carries the `Move` out in plain code, so "change the trousers" changes only the trousers whoever read it. `lib/outfits.ts` builds the looks. Occasion, budget, sizes, stock, a named garment and traditional/contemporary/fusion are hard rules.
3. **Write.** Gemini names and describes the finished looks. Its words may not contain numbers, and prices, sizes and stock always come from code.

Models: `gemini-3.5-flash-lite` first, `gemini-3.1-flash-lite` as backup. The backup is asked as soon as the first fails, or after 2 seconds without an answer. Body measurements, sizes and skin-tone colours are never sent to Gemini.

`npm run test:live` runs real conversations against Gemini and uses the free quota.

## The avatar and dressing room

`/dressing-room` puts real product photos on a figure drawn from the shopper's height, weight, shape, fit and skin tone. The same figure stands beside the Muse conversation and wears the look being discussed.

- `lib/figure.ts` turns measurements into body proportions and maps each garment onto them (tested). `components/avatar/draw.ts` draws it on a canvas, one photo row at a time, with the neck inside the collar and jackets over tops.
- It is a **style preview, not a fit prediction or a photo of the shopper**, and says so wherever it appears. Measurements and figure settings stay in the browser.
- `swift scripts/lift-garments.swift assets/source-images-4x assets/avatar-masks` cuts garments out with macOS's built-in subject lifting (on this Mac, nothing is uploaded). `node scripts/build-avatar.cjs` repairs clipped sleeves, measures collars, cuffs and hems, and writes the transparent garments.

## Catalogue and photos

83 products in `data/merchants/urban-theory/products.json`, generated with their images by:

```bash
node scripts/build-catalogue.cjs   # --data-only to skip image processing
```

Source photos live in `assets/source-images/` (about 250 px each). For sharpness they are first upscaled 4×
on your machine with the free, open-source [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN)
(`realesrgan-x4plus` model) into `assets/source-images-4x/`, which is not committed:

```bash
realesrgan-ncnn-vulkan -i assets/source-images -o assets/source-images-4x -n realesrgan-x4plus
```

`scripts/cutout.cjs` finds each garment on the original, takes its pixels from the 4× image, centres it on one
square studio backdrop (garments the original photo cut off at the hem sit flush on the bottom edge; whole pieces are centred) and adds a floor shadow under shoes. Image files carry
a content hash so a rebuilt photo is never served stale. Names, prices, sizes, stock and copy are made up for the demo.

## Checks

```bash
npm test          # engine, API, guardrails, Studio replay
npm run typecheck
npm run lint
npm run build
```

## How it fits together

| Layer | Where | AI or code |
|---|---|---|
| Read the shopper's words into a brief | `lib/ai/stylist.ts` (Gemini, schema-bound) · `lib/stylist.ts` (rules fallback) | AI, every field validated |
| Pick, score and check looks | `lib/outfits.ts`, `lib/swaps.ts` | Code |
| Words about each look | `lib/ai/notes.ts` | AI, no numbers allowed, checked |
| Bag, totals, set savings | `lib/cart.ts`, `lib/edits.ts` | Code |
| Lost looks: replay briefs, find unmet demand, draft a set | `lib/studio/opportunities.ts` | Code |
| Name and explain the opportunity to the merchant | `lib/ai/merchant-words.ts` | AI, no numbers allowed |
| Try-on on a fictional demo model | `lib/try-on.ts` | AI image model, cached to `public/try-on/` |

The merchant loop: shopper briefs → replay through the engine → groups Muse couldn't serve →
a set priced within the merchant's discount cap → merchant edits / approves / pauses → the set leads
Muse's results for matching briefs → shown, added and ordered counts flow back to Studio.
