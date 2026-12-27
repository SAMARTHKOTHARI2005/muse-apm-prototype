# Razorpay Muse — prototype

A concept for the Razorpay AI APM assignment (Track 1: Recover and Grow with AI).
Muse is a merchant product: an AI stylist the merchant deploys on their storefront, plus **Muse Studio**,
where the merchant sets Muse up, sees what shoppers did, and acts on it.

Urban Theory is a fictional menswear brand. All products, prices, stock and sessions are demo data.
Nothing here is connected to Razorpay systems, a real merchant or real payments.

**Live prototype:** https://muse-apm-prototype.vercel.app (merchant side: the **Merchant Studio** button at the top of every page, or `/studio/urban-theory`)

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
# turns on AI try-on pictures. Google charges for each one, so leave it out to stay free
# TRY_ON_PROVIDER=gemini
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
- The product photos are front views only, so **sides and backs are a reconstruction**, and the page says so. It is a style preview, not a fit prediction. Figure settings stay in the browser. Measurements go to Muse's own server for sizing, are not stored, and never go to Gemini.
- **Your own photo:** shoppers can lay a look over their own photo. It is done in the browser, so the photo never leaves the device, and it is forgotten unless they choose to keep it. Realistic AI pictures are written behind `TRY_ON_PROVIDER` but have never been run, because they need a paid image model.
- **Inspiration pictures** are shrunk in the browser, read once for colours and style after the shopper agrees, and not stored. Measurements, sizes and skin tone are never sent to the AI.
- `swift scripts/lift-garments.swift assets/source-images-4x assets/avatar-masks` cuts garments out with macOS's built-in subject lifting (on this Mac, nothing is uploaded). `node scripts/build-avatar.cjs` repairs clipped sleeves, measures collars, cuffs and hems, and writes the transparent garments.

Credits: body from [MakeHuman](https://github.com/makehumancommunity/makehuman) (CC0), drawing by [three.js](https://threejs.org) (MIT).

## Muse Studio

The merchant's side, at `/studio/<merchant>`. Every page works from the same load of data, so its numbers always agree.

| Page | What it does |
|---|---|
| Overview | Engagement, commerce and usage, against the period before |
| Analytics | Shoppers, products, commerce, returns and fit. Filters, dates and CSV reports |
| Insights | What was seen, why it matters and one button to act: pair, restock, open a product, approve a set |
| Experiment | The store with Muse against the store without: revenue per visitor, 95% intervals, sample size, profit after Muse's price |
| Catalogue | Search, filter and edit every product; add products from a CSV; missing details; occasion and size coverage |
| Sets | Create a set from your own products, or run one approved in Insights. Edit, pause, remove, and see why a set isn't running |
| Brand | Voice, tone and style rules, with a real stylist answer to try them on |
| Widget | Name, words, colour, logo, type, theme, side and width, with a live preview |
| Settings | Try-on, picture uploads, discount limit, products to leave out, pause, how long visits are kept |
| Set up | Business details, store connection, install code and a test page |
| Plan and usage | Illustrative plans, usage and demo bills |

**What is real and what isn't.** About 1,800 visits in the last 28 days are made up. The looks they got are worked out from the real demo catalogue. Their try-ons, bags, orders, returns and the experiment's visitors are simulated and labelled on the page. Use Muse in the store and your own visit is added to the same numbers. Revenue on the Overview is *associated with* Muse; only the Experiment page measures what Muse caused. Plans and prices are invented and are not Razorpay's.

**Store connections.** The demo store and CSV import work. Shopify, WooCommerce, Magento and mobile are walk-throughs, marked as such.

**Settings and product edits** (`lib/merchants/settings.ts`, `lib/studio/catalogue-edit.ts`) apply on top of the merchant's file in the store, the widget and the server. In this prototype they are kept in the browser and checked again by the server. With accounts, they would be stored on the server.

**The install script.** `public/muse.js` adds a button and opens `/embed/<merchant>` in a frame. The two sides talk only through messages, and the page hears `muse:bag` when the bag changes. A production version would check the page against the merchant's registered websites.

**Not built:** accounts and a server database (each browser has its own Studio), and automatic sync with Shopify, WooCommerce or Magento.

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

## Submission

| Item | File |
|---|---|
| AI build log | [`docs/build-log.md`](docs/build-log.md) |
| One-page product note | [`docs/product-note.pdf`](docs/product-note.pdf), built with `sh scripts/build-note.sh` |
| Pitch deck, 17 slides | [`docs/pitch-deck-merchant.pdf`](docs/pitch-deck-merchant.pdf), built with `sh scripts/build-deck.sh pitch-deck-merchant` |

Both scripts need Google Chrome. The public repository leaves out the raw source photos, the financial workings and earlier drafts. The finished product images are included, so the prototype runs without them.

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
| Studio analytics, insights, experiment, product edits, CSV import, plans | `lib/studio/` | Code |
| Dress the 3D figure, from any side | `lib/figure*.ts`, `components/avatar/stage.ts` | Code |

The merchant loop: shopper briefs → replay through the engine → groups Muse couldn't serve →
a set priced within the merchant's discount cap → merchant edits / approves / pauses → the set leads
Muse's results for matching briefs → shown, added and ordered counts flow back to Studio.
