# AI build log

Tools: Claude Code (Opus) for research, product critique, architecture and code. Gemini (free tier) inside the product.
Human decisions are marked **Decision (you)**. Fill in the _Your note_ lines in your own words before submitting.

## 25 Dec — Critique and reframe
- **Asked AI for:** a critique of the master brief, research on Razorpay ACE, Agent Studio, Agentic Dashboard and Glance, an MVP and build plan.
- **AI found:** the assignment PDF scores AI that helps the *merchant* decide ("start from a real signal, end in a concrete action the merchant controls"; "don't ship a chatbot"). The brief positioned Muse as a shopper chatbot.
- **Decision (you):** keep the B2B2C proposition but add the merchant loop (Lost looks → drafted set → approve). Keep virtual try-on, on a fictional demo model, no selfies.
- **Decision (you):** use a free Gemini key, not a paid API.
- _Your note:_

## 25 Dec — Engine and AI layer
- **AI produced:** ported the tested outfit engine from the earlier prototype; added a Gemini brief reader bound to a JSON schema, a stylist-notes writer that may not output numbers, and a rules fallback.
- **Guardrails in code:** products, prices, stock, budgets, totals and set discounts are never taken from AI output. Tests check this (`tests/api.test.ts`).
- **Problem found while testing:** first synthetic data made only 44% of sessions servable, which made the store look broken rather than showing a specific gap. Raised synthetic budgets so the gaps stand out (80% served).
- **Problem found while testing:** the first set-pricing rule aimed at the median lost budget, which often needed more than the 15% cap. Changed to "lowest budget the best look can reach within the cap", which serves the most shoppers.
- _Your note:_

## 25 Dec — Shopper journey and Studio
- **AI produced:** conversational Muse drawer (editable brief chips, look boards, swaps with price deltas, size picker, bag, simulated checkout), try-on scaffold, Muse Studio (KPIs, Lost looks, approve/pause sets, guardrails, live activity).
- **Verified in a browser:** brief → 3 looks → swap → sizes → bag → simulated checkout. Studio approve → the same sangeet brief that got "nothing fits ₹4,000" now gets the approved set first.
- **Real:** outfit engine, budget limits, swaps, stock checks, set pricing, replay analysis. **Simulated:** checkout, orders and revenue in Studio, synthetic sessions. **Pending:** real product photos, Gemini key, try-on generation.
- _Your note:_

## 25 Dec — Real catalogue from product photos
- **Input (you):** 181 product photos (shirts, polos, kurtas, trousers, blazers, footwear), cut from contact sheets. Many were small (about 250 px), had slivers of neighbouring photos, grid lines or label text at the edges, and some were cut off at the hem or sole.
- **AI produced:** `scripts/cutout.cjs` finds the studio backdrop, flood-fills it, keeps only the garment, recolours the backdrop to one house tone and places every piece on the same 4:5 canvas (garments cut by the frame are anchored to that edge, shoes get a soft floor shadow). Pale garments that blend into the backdrop use a gentler crop-and-blend mode instead. `scripts/build-catalogue.cjs` turns a hand-picked table into `data/products.json` and the images.
- **Curation:** picked 83 of 181 photos. Left out near-duplicates, garments that cut out badly, and anything resembling a real brand's logo or signature design (polo emblems, three-stripe slides, a known runner).
- **Problem found while testing:** first prices were realistic for the photos but too high for the demo budgets ("engagement under ₹5,000" returned nothing). Repriced to a mid-premium range and re-checked: 89% of synthetic briefs are served, and the top lost-looks finding is festive kurta looks at ₹3,000–4,000.
- **Problem found while testing:** juttis were being paired with office shirts. Limited them to festive looks.
- _Your note:_

## 25 Dec — Sharper, centred product photos
- **Feedback (you):** category images weren't centred (polo sat low, shoe sole cut off) and photos looked blurry.
- **Cause:** the source photos are about 250 px, so any resize is soft. Separately, the Next.js image cache kept serving old versions of rebuilt files with the same name.
- **AI produced:** with your OK, a local 4× upscale using the open-source Real-ESRGAN model (free, no account), blended with 20% of the original to keep fabric grain. Every product is now centred in one frame with a fixed size per category; hems cut off by the original photo fade out; three shoes with cut-off heels get a plain sole edge and a floor shadow; pale kurtas are cut out on the 4× image to remove a halo. Image files are content-hashed so changes always show.
- **Also fixed:** "not stiff" is now read as relaxed, so "Client presentation, not stiff" gives smart-casual looks.
- _Your note:_

## 25 Dec — No fades, square frames, complete shoes
- **Feedback (you):** the bottom fades hid part of every product, and some shoes were half cut.
- **Cause:** the source photos themselves stop at the hem (shirts, polos, trousers, blazers) and three shoes lose their heels. Fading hid the cut but also hid the product.
- **Change:** removed all fades. Images are now square: cropped garments sit flush on the tile's bottom edge, so the crop reads as the photo frame; kurtas and shoes are whole and centred. Replaced the three shoes with cut heels (penny loafer, Chelsea, chukka) with complete photos (court sneakers, canvas plimsolls, strap sandals). Product tiles across the site are square to match.
- _Your note:_

## 25 Dec — A shoppable store and a stylist that asks about you first
- **Feedback (you):** products weren't clickable, there were no sizes and no add to cart, and Muse recommended looks without asking about the shopper. Make it feel like Glance AI.
- **Research:** Glance's onboarding asks for a selfie plus gender, body type and other basics, then fills a personal feed of shoppable looks with try-on. We keep the no-selfie rule (fictional try-on models) and ask for measurements instead.
- **Built:**
  - Product pages for all 83 products, prerendered: sizes with stock, add to bag, size guide, details, delivery, "Complete the look" in the shopper's sizes, and similar pieces.
  - Quick add on every product card, and an "Added to bag" toast.
  - Muse's four-step style profile: who, measurements, fit and skin tone, and style plus colours to avoid. Sizes come from plain bands, never AI.
  - Muse's start screen: occasion tiles, what to wear, budget chips and an optional note. Muse then builds looks that are in stock in your sizes.
  - A "For you" feed with save and skip, plus personal picks on the home page.
  - One store layout, so the header, bag, Muse and try-on work on every page.
- **Kept honest:** the profile only nudges colours and filters by size; prices, stock and totals still come from the catalogue. A woman shopping is told plainly that the store is menswear.
- _Your note:_

## 25 Dec — UX pass against an interface checklist
- **Ask (you):** make the platform much better.
- **Audit (ui-ux-pro-max checklist, most severe first):** no visible keyboard focus; 25 places with text under 12px; accent colour 4.17:1 on linen and control borders 1.5:1 (both under the minimum); size buttons about 26px tall; text characters as icons; no mobile menu or search; filter chips clipped on phones; no sort, size filter, wishlist, free-delivery progress or sticky add-to-bag; a fixed prototype pill covering product names.
- **Fixed:**
  - Focus ring on every control, skip link, pointer cursor and no tap delay.
  - Text at 12px or larger; darker accent and muted text; a stronger border colour for controls.
  - 40–48px targets; one SVG icon set replacing the text characters.
  - Header with menu (mobile), search (press "/") with live results and an "Ask Muse" fallback, profile, saved and bag counts.
  - Wrapping filter chips; sort by price; "In my size only"; hearts on products and a /saved page.
  - Product page: trust row, save button, sticky add-to-bag on phones, recently viewed.
  - Bag: free-delivery progress. The prototype switcher moved into the top strip.
- **Kept:** the visual identity. The design-system search suggested a dark-stone and gold palette with a luxury serif pairing, which is what the store already uses; its suggested "Liquid Glass" style targets Apple app chrome, so we skipped it.
- _Your note:_

## 25 Dec — Left menu panel fixed
- **Feedback (you):** the new left panel was causing problems (screen recording; macOS blocked opening the file, so the faults were reproduced in the browser).
- **Found:** choosing a category often closed the panel but never scrolled to the products (2 of 4 tries); opening the bag, Muse or the profile left the panel hanging while both panels crossed over; widening the window with the panel open froze scrolling.
- **Fixed:** the panel is removed the moment it closes, and only then does the page scroll or the next panel open. One shared helper (`lib/client/use-dialog.ts`) now runs the menu, search and drawer. The drawer's full-page blur is gone because it made the animation stutter.
- **Also fixed while re-testing:** choosing a category from a product page now keeps the filter and scrolls to it, and product pages open at the top.
- _Your note:_

## 25 Dec — Stylist brain rebuilt (step 1 of the new plan)
- **Feedback (you):** Muse is superficial. "Give me traditional wedding look" returned a black shirt and trousers.
- **Cause:** an earlier "shirt" leaked into the new request, "traditional" was only a preference, and no AI was connected. The default Gemini model was also overloaded.
- **Built:** every message becomes one checked instruction that code carries out, read by Gemini or by keyword rules with the same result. Lighter models with automatic backup. Traditional, contemporary and fusion are hard rules. Keep, change, add, premium, cheaper and "this colour" act on the look being discussed. One question when a request is vague. Size, price and stock questions are answered by code.
- **Privacy fix:** sizes and skin-tone colours were being sent to Gemini inside the brief. They no longer are, and a test guards it.
- **Checked:** the brief's example requests are permanent tests, plus live conversations. Reading the live output caught problems the tests didn't: sandals for an engagement, mid-chat greetings, unsupported comfort claims, and pieces marked "kept" that nobody asked to keep.
- _Your note:_

## 25 Dec — Personal avatar and dressing room (step 2)
- **Goal:** a figure shaped like the shopper, wearing real catalogue pieces, without a selfie and without pretending to be photorealistic try-on.
- **Cut-outs:** the old backdrop removal left shadows and ate pale garments. macOS's built-in subject lifting did all 83 on-device in 12 seconds. It also repaired the broken Ivory Kurta with Stole photo in the store.
- **Figure:** height, weight, shoulders, middle, legs, fit, skin tone, hair and beard. Garments are reshaped row by row to the body. Every product was checked on a figure.
- **Dressing room:** mix pieces, compare two looks, let Muse finish a look, save, choose sizes, add to bag. In Muse, "change the kurta" changes it on the figure too.
- **Kept honest:** labelled a style preview, not a fit prediction. Body-type labels (ectomorph and so on) left out on purpose. Profile can now be deleted.
- _Your note:_

## 25 Dec — Muse works for any merchant (step 3)
- **Goal:** Muse is Razorpay's product, so nothing in it may assume Urban Theory.
- **Built:** one settings file per merchant (voice, look, size chart, delivery, discount cap, content). About 60 places that assumed one store now ask the merchant. Addresses, saved data, Studio insights and AI voice all follow it.
- **Proof:** Tansen Row, a second fictional store made from unused photos: occasion wear, sized by chest, no shirts, its own look. The same request gives each store's own answer, and Tansen Row says plainly that it has nothing for the office.
- **Kept apart:** the server drops another merchant's products however they arrive, and tests cover each route in. A test fails if any store's name or product ID appears in Muse's code.
- **Improved for both along the way:** a named jacket and its cloth ("add a velvet jacket") are honoured even over a traditional look.
- _Your note:_

## 25 Dec — Muse Studio (step 4)
- **Goal:** a merchant dashboard with nothing decorative: every number calculated, every setting changing the live store.
- **Built:** seven pages (overview, demand, sets, catalogue, experiment, brand and rules, install) for both stores. The unused menu items are gone.
- **Settings are live:** voice, greeting, accent, discount limit, products to leave out and pause all reach the store, the widget and the server, which checks them again. Lowering the discount limit stops a set that is over it and says why.
- **Install is real:** one script tag puts Muse on a plain HTML page that shares no code with the stores, and tells that page when the bag changes.
- **Kept honest:** simulated figures say so where they appear. The first simulated experiment showed a 40% revenue lift, which nobody should believe, so the assumed effect was cut and the test lengthened. The small store correctly reads "too early to say".
- **AI mistake caught:** Gemini told a merchant their stock was "too heavy or formal". It had made that up. Code now gives it the calculated reason (price, or nothing to sell) and it may not give another.
- **Also fixed:** follow-up messages were counted as new shoppers, and Muse's first screen opened slightly scrolled down.
- _Your note:_

## 25 Dec — The figure becomes a person, and Muse gets its own look
- **Your list:** show the bag on the figure, straighten the feet, see every side, set Muse apart from the store, review and fix fit, say that own-photo try-on is not in the demo, make the figure less like a cartoon.
- **Figure:** rebuilt in 3D from a free, public-domain human body, with a face, hair, hands and feet that point forward. Clothes wrap around the body instead of being stretched over a drawing.
- **Fit:** tests dress every build from thin to heavy, both sexes and three fits, and fail if the body shows through. They found a crash on short, light people and trousers that cut into a tall, slim one. Both fixed.
- **Caught by eye:** one kurta's print smeared across the hips. The automatic cut-out had punched holes where its pale motifs matched the backdrop. Holes are now filled, and a test checks every top.
- **Bag:** adding anything offers "See it on my figure". The bag stands beside a figure wearing it. Missing pieces are borrowed and named as not in the bag.
- **Muse's look:** navy, blue and a small lit sphere in every store, while the stores keep their own style.
- **Real steps, not a timer:** Muse used to show made-up progress messages. The server now sends each step as it happens, with real counts (pieces checked, outfits compared).
- **Removed:** the "AI photo version". It needed a paid image model, so it could only fail. The site now says own-photo try-on belongs to the full product.
- **Kept honest:** sides and backs are rebuilt from front photos and labelled so.
- _Your note:_

## 25 Dec — Both sides of Muse work together
- **Goal:** what a merchant changes in Studio must reach the shopper, and what a shopper does must reach Studio.
- **Shopper side:** optional profile, inspiration pictures, whole looks with swap, keep, remove, compare and undo, a budget that is checked by code, and try-on with a 3D figure or the shopper's own photo.
- **Studio:** eleven pages. New ones cover analytics with reports, insights with one-click actions, product editing, CSV import, widget design with a live preview, setup, and plan and usage.
- **Checked end to end:** one test order in the store raised Studio's orders by one and revenue by the exact amount. A price change, a sold-out size, a left-out category, a renamed assistant and try-on switched off all showed up in the store.
- **Bugs found by using it:** after a swap, a look still described the old shirt. The dark theme leaked into the bag. The CSV check promised five products and added three. An upgrade rewrote old bills. Saving stock could wipe an earlier price edit. The production build failed on pages with a date bar. All fixed; the CSV and billing fixes have tests.
- **Kept honest:** made-up visits, simulated connections and invented prices are labelled where they appear. AI try-on pictures need a paid model, so that code has never been run.
- _Your note:_

## 26 Dec — Merchants can make their own sets
- **Goal:** until now a set could only come from a suggestion in Insights.
- **Built:** "Create a set" in the Sets tab: name, occasion, pieces and discount. Own sets can be edited later.
- **Same checks as a suggestion:** in stock, on sale, not left out in settings, one piece per slot, within the discount limit. Suggested sets were always full outfits, so an own set also needs a top, bottoms and shoes.
- **Checked:** a set made in Studio led the matching shopper's results at the merchant's price, and took the discount off in the bag. Lowering the limit below its discount stopped it and said why.
- _Your note:_
