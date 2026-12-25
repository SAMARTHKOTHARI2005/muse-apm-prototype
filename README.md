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
- Muse on a plain outside page: http://localhost:3000/demo-site.html?merchant=urban-theory

Optional AI (free tier works). Create `.env.local`:

```
GEMINI_API_KEY=your-key
# optional overrides
GEMINI_MODEL=gemini-flash-latest
```

Without a key everything still works in **basic mode**: keyword rules read the brief and write the notes.
The UI says which mode answered.

## One Muse, many merchants

Muse is the platform; stores are data. Two fictional merchants run on the same code:

| | Urban Theory | Tansen Row |
|---|---|---|
| Address | `/` | `/store/tansen-row` |
| Sells | Everyday menswear, 83 pieces | Occasion wear, 29 pieces, no shirts |
| Sizes | S to XXL, waist 30 to 38 | Chest 36 to 46, trousers S to XL |
| Muse Studio | `/studio/urban-theory` | `/studio/tansen-row` |
| On an outside website | `/demo-site.html?merchant=urban-theory` | `/demo-site.html?merchant=tansen-row` |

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

## The figure and dressing room

`/dressing-room` puts real product photos on a 3D figure built from the shopper's height, weight, shape, fit and skin tone. It turns to show the front, back and both sides. The same figure stands beside the Muse conversation, wears the look being discussed, and shows what's in the bag.

- `scripts/build-body.cjs` makes a small man and woman (thin, average and heavy, with different shoulders, middles and legs) from MakeHuman's CC0 body into `public/figure/`. `lib/figure-body.ts` blends them for one shopper. `sh scripts/get-body-source.sh` fetches the originals again if you need to rebuild.
- `lib/figure-cloth.ts` wraps each garment around that body, layer over layer, so it can't be narrower than the person wearing it. `components/avatar/stage.ts` draws it with three.js.
- The product photos are front views only, so **sides and backs are a reconstruction**, and the page says so. It is a style preview, not a fit prediction. Measurements and figure settings stay in the browser.
- **Not in this demo:** in the full product, shoppers can add their own photo and see clothes on themselves. Nothing here asks for a photo. The store, dressing room and Studio overview all say this.
- `swift scripts/lift-garments.swift assets/source-images-4x assets/avatar-masks` cuts garments out with macOS's built-in subject lifting (on this Mac, nothing is uploaded). `node scripts/build-avatar.cjs` repairs clipped sleeves, measures collars, cuffs and hems, and writes the transparent garments.

Credits: body from [MakeHuman](https://github.com/makehumancommunity/makehuman) (CC0), drawing by [three.js](https://threejs.org) (MIT).

## Muse Studio

The merchant's side, at `/studio/<merchant>`. Every page works from the same load of data, so its numbers always agree.

| Page | What it does |
|---|---|
| Overview | Requests, how many got a look, the path to an order, what to do next, setup progress |
| Demand | Lost looks with a suggested set or a gap to fill; occasions, budgets and colours against the range |
| Sets | Approved sets, pause and remove, and why a set isn't running |
| Catalogue | Missing details, occasion and size coverage, never-suggested pieces, and a CSV checker that replays this week's lost shoppers against the new products |
| Experiment | The store with Muse against the store without: revenue per visitor, 95% intervals, sample size, profit after Muse's price |
| Brand and rules | Voice, greeting, accent colour (contrast checked), discount limit, products to leave out, pause |
| Install | The one-line script, a test page, and whether it has loaded anywhere |

**What is real and what isn't.** The 360 requests are made up. Whether Muse could serve each one is worked out from the real demo catalogue. Bags, orders, revenue and the experiment's visitors are simulated and labelled so on the page. The statistics are the standard ones and are tested. The experiment's assumed effect sits in each merchant's settings file (`demo.test`); it is not a forecast.

**Settings** (`lib/merchants/settings.ts`) apply on top of the merchant's file in the store, the widget and the server. In this prototype they are kept in the browser and checked again by the server. With accounts, they would be stored on the server.

**The widget.** `public/muse.js` adds a button and opens `/embed/<merchant>` in a frame. The two sides talk only through messages, and the page hears `muse:bag` when the bag changes. A production version would check the page against the merchant's registered websites.

**Not built:** publishing an uploaded catalogue to the live store, and automatic sync with Shopify, WooCommerce or Magento.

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
| Name and explain the opportunity to the merchant | `lib/ai/merchant-words.ts` | AI, no numbers allowed; code supplies the reason shoppers were lost |
| Studio analytics, experiment, CSV checks | `lib/studio/` | Code |
| Dress the 3D figure, from any side | `lib/figure*.ts`, `components/avatar/stage.ts` | Code |

The merchant loop: shopper briefs → replay through the engine → groups Muse couldn't serve →
a set priced within the merchant's discount cap → merchant edits / approves / pauses → the set leads
Muse's results for matching briefs → shown, added and ordered counts flow back to Studio.
