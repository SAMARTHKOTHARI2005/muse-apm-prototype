# AI build log: Razorpay Muse

**Samarth Kothari, 2023A7PS0646P.** Razorpay AI APM assignment, Track 1: Recover and Grow with AI. Built 25 to 27 December 2026.

Live prototype: https://muse-apm-prototype.vercel.app

This page answers the five questions in the brief. The [day-by-day log](#day-by-day-log) below has the detail. "I" and "my" mean Samarth. "AI" means Claude, unless another tool is named.

## 1. AI tools and models

| Tool | Model | Used for |
|---|---|---|
| Claude Code | Claude Opus 5.5, then Opus 5.6 | Research, product critique, code, tests, drafts of the note, deck and financial model |
| Gemini API, free tier, inside the product | `gemini-3.5-flash-lite`, with `gemini-3.1-flash-lite` as backup | Reading what a shopper types or a picture they share, and writing short notes about a look |
| ChatGPT | Not recorded | A second opinion on the deck and business model, outside this project |
| Real-ESRGAN, run on my laptop | `realesrgan-x4plus` | Sharpening small product photos |
| macOS subject lifting, run on my laptop | Built in | Cutting garments out of their backgrounds |

I paid for no AI API. Realistic AI try-on pictures need a paid model, so that code exists but has never been run.

## 2. Key prompts, workflow and setup

**Workflow.** I gave Claude Code a master brief and asked for a critique before any code. I then worked one step at a time: I set the goal, AI built it, I used the result, and my feedback set the next step.

**Setup.**
- One Claude Code project with a file of project rules (`AGENTS.md`) and saved notes of my decisions, so they carried over between sessions.
- An interface checklist (`ui-ux-pro-max`) for the usability review.
- Automated tests for every rule AI must not break, such as budgets, stock, discount limits and what may be sent to Gemini.

**Prompts that changed the product**, as I typed them (shortened where marked):

| Prompt | What came of it |
|---|---|
| "The prototype does not work end to end. There are a huge amount of things that are still left to do. […] there's no option to select the sizes, and the items are not clickable." | Product pages, sizes, bag and a style profile |
| "Start step 1 Rebuild the stylist and outfit rules, using the lighter models with backups" | The stylist described in section 3 |
| "in the sets tab in the merchant muse platform, how do we add a set […]?" | Merchants can create their own sets in Studio |
| "the product note is supposed to have Problem, solution, key decisions, and success metrics - on one page. Sharp, honest, scannable" | The final product note |
| "do something that the reviewers do not miss it any how." (about the merchant side) | The welcome screen and the switch between shopper store and Merchant Studio |

**How AI works inside Muse.** Gemini turns a message into one small, checked instruction. Plain code then picks products and works out prices, sizes, stock and discounts. Gemini may describe the finished look, but its words may not contain numbers. If Gemini is busy, keyword rules take over.

## 3. An AI output I rejected, and why

**What AI gave me.** I typed "Give me traditional wedding look" and Muse returned a black shirt and trousers.

**Why I rejected it.** The stylist was superficial. A shopper who gets this wrong an answer will not ask twice, and the merchant would learn nothing true about demand.

**What was wrong.** A "shirt" from an earlier message had leaked into the new request. "Traditional" was treated as a preference that could be ignored. No AI model was connected yet.

**What changed.** I had the stylist rebuilt before any new feature. Every message now becomes one checked instruction, and traditional, contemporary and fusion are hard rules. The example requests from my brief are now permanent tests. The rebuild also exposed a privacy fault: sizes and skin-tone colours were being sent to Gemini. They no longer are, and a test guards it.

**Two more corrections**
- Gemini told a merchant their stock was "too heavy or formal". It had made that up. Code now supplies the reason, and Gemini may not give another.
- I rejected the first pitch deck as childish, then asked for every claim to be checked before a redesign. Of 100 claims, 24 were verified, 41 needed qualifying, 11 were unsupported and 24 were wrong.

## 4. What AI did, and what I decided or did myself

| AI did | I decided or did |
|---|---|
| Wrote the code and the tests | Chose the product: a stylist for shoppers linked to a studio for merchants, with the merchant approving every set |
| Pointed out that the assignment rewards helping the merchant act, and proposed the merchant loop | Approved that change, and kept virtual try-on as a must-have |
| Proposed a demo model, then built the 3D figure | Ruled out needing a selfie, and listed what was wrong with the figure: feet, side views, clothes from the bag, cartoon look |
| Cut out, sharpened and catalogued the photos | Supplied 181 product photos, and sent the results back until they were centred, sharp and complete |
| Drafted the note, deck, script and financial model | Set the structure and standard of each one, rejected several versions, set the plan prices, and chose which case the deck leads with |
| Prepared the upload | Ran the Vercel account and added the Gemini key, so AI never displayed it |

I did not write the code by hand. My work was the product decisions, the photos, testing by use, and deciding what was good enough.

## 5. Limitations, risks and checks

**Known limitations**
- Urban Theory and Tansen Row are fictional. Visits, orders, revenue and the experiment in Studio are simulated and labelled.
- Nothing connects to Razorpay, a real merchant or real payments.
- No merchant has been interviewed and no real shopper has used Muse. The money figures are planning cases, not results.
- There are no accounts or database. Studio changes stay in one browser.
- The 3D figure is a style preview, not a fit prediction. Its sides and back are rebuilt from front photos.

**Main risks**
- **Discounts:** an approved set can reach a shopper who would have paid full price. The pilot is designed to measure this.
- **Uplift:** the business case depends on usage and extra sales that are not yet proven.
- **Free Gemini limits:** heavy use can push Muse to its simpler keyword rules.

**How the work was checked**
- 167 automated tests pass, covering budgets, stock, sizes, discount limits, privacy, and keeping one merchant's data away from another.
- The full shopper and merchant journey was run in a browser on desktop and phone sizes, then on the live site.
- Reading was tested on 12 messages: Gemini got occasion and budget right in 12, keyword rules in 3. AI wrote the messages, so this is a sign, not proof.
- The financial model was recalculated separately, which found one real error. It was corrected although it made the result worse.
- The code and its history were searched for keys before this repository was made public.

---

# Day-by-day log

Some files named below are earlier drafts and working papers that are not in the public repository.

## 25 Dec — Critique and reframe
- **Asked AI for:** a critique of the master brief, research on Razorpay ACE, Agent Studio, Agentic Dashboard and Glance, an MVP and build plan.
- **AI found:** the assignment PDF scores AI that helps the *merchant* decide ("start from a real signal, end in a concrete action the merchant controls"; "don't ship a chatbot"). The brief positioned Muse as a shopper chatbot.
- **My decision:** keep the B2B2C proposition but add the merchant loop (Lost looks → drafted set → approve). Keep virtual try-on, on a fictional demo model, no selfies.
- **My decision:** use a free Gemini key, not a paid API.

## 25 Dec — Engine and AI layer
- **AI produced:** ported the tested outfit engine from the earlier prototype; added a Gemini brief reader bound to a JSON schema, a stylist-notes writer that may not output numbers, and a rules fallback.
- **Guardrails in code:** products, prices, stock, budgets, totals and set discounts are never taken from AI output. Tests check this (`tests/api.test.ts`).
- **Problem found while testing:** first synthetic data made only 44% of sessions servable, which made the store look broken rather than showing a specific gap. Raised synthetic budgets so the gaps stand out (80% served).
- **Problem found while testing:** the first set-pricing rule aimed at the median lost budget, which often needed more than the 15% cap. Changed to "lowest budget the best look can reach within the cap", which serves the most shoppers.

## 25 Dec — Shopper journey and Studio
- **AI produced:** conversational Muse drawer (editable brief chips, look boards, swaps with price deltas, size picker, bag, simulated checkout), try-on scaffold, Muse Studio (KPIs, Lost looks, approve/pause sets, guardrails, live activity).
- **Verified in a browser:** brief → 3 looks → swap → sizes → bag → simulated checkout. Studio approve → the same sangeet brief that got "nothing fits ₹4,000" now gets the approved set first.
- **Real:** outfit engine, budget limits, swaps, stock checks, set pricing, replay analysis. **Simulated:** checkout, orders and revenue in Studio, synthetic sessions. **Pending:** real product photos, Gemini key, try-on generation.

## 25 Dec — Real catalogue from product photos
- **My input:** 181 product photos (shirts, polos, kurtas, trousers, blazers, footwear), cut from contact sheets. Many were small (about 250 px), had slivers of neighbouring photos, grid lines or label text at the edges, and some were cut off at the hem or sole.
- **AI produced:** `scripts/cutout.cjs` finds the studio backdrop, flood-fills it, keeps only the garment, recolours the backdrop to one house tone and places every piece on the same 4:5 canvas (garments cut by the frame are anchored to that edge, shoes get a soft floor shadow). Pale garments that blend into the backdrop use a gentler crop-and-blend mode instead. `scripts/build-catalogue.cjs` turns a hand-picked table into `data/products.json` and the images.
- **Curation:** picked 83 of 181 photos. Left out near-duplicates, garments that cut out badly, and anything resembling a real brand's logo or signature design (polo emblems, three-stripe slides, a known runner).
- **Problem found while testing:** first prices were realistic for the photos but too high for the demo budgets ("engagement under ₹5,000" returned nothing). Repriced to a mid-premium range and re-checked: 89% of synthetic briefs are served, and the top lost-looks finding is festive kurta looks at ₹3,000–4,000.
- **Problem found while testing:** juttis were being paired with office shirts. Limited them to festive looks.

## 25 Dec — Sharper, centred product photos
- **My feedback:** category images weren't centred (polo sat low, shoe sole cut off) and photos looked blurry.
- **Cause:** the source photos are about 250 px, so any resize is soft. Separately, the Next.js image cache kept serving old versions of rebuilt files with the same name.
- **AI produced:** with my OK, a local 4× upscale using the open-source Real-ESRGAN model (free, no account), blended with 20% of the original to keep fabric grain. Every product is now centred in one frame with a fixed size per category; hems cut off by the original photo fade out; three shoes with cut-off heels get a plain sole edge and a floor shadow; pale kurtas are cut out on the 4× image to remove a halo. Image files are content-hashed so changes always show.
- **Also fixed:** "not stiff" is now read as relaxed, so "Client presentation, not stiff" gives smart-casual looks.

## 25 Dec — No fades, square frames, complete shoes
- **My feedback:** the bottom fades hid part of every product, and some shoes were half cut.
- **Cause:** the source photos themselves stop at the hem (shirts, polos, trousers, blazers) and three shoes lose their heels. Fading hid the cut but also hid the product.
- **Change:** removed all fades. Images are now square: cropped garments sit flush on the tile's bottom edge, so the crop reads as the photo frame; kurtas and shoes are whole and centred. Replaced the three shoes with cut heels (penny loafer, Chelsea, chukka) with complete photos (court sneakers, canvas plimsolls, strap sandals). Product tiles across the site are square to match.

## 25 Dec — A shoppable store and a stylist that asks about you first
- **My feedback:** products weren't clickable, there were no sizes and no add to cart, and Muse recommended looks without asking about the shopper. Make it feel like Glance AI.
- **Research:** Glance's onboarding asks for a selfie plus gender, body type and other basics, then fills a personal feed of shoppable looks with try-on. We keep the no-selfie rule (fictional try-on models) and ask for measurements instead.
- **Built:**
  - Product pages for all 83 products, prerendered: sizes with stock, add to bag, size guide, details, delivery, "Complete the look" in the shopper's sizes, and similar pieces.
  - Quick add on every product card, and an "Added to bag" toast.
  - Muse's four-step style profile: who, measurements, fit and skin tone, and style plus colours to avoid. Sizes come from plain bands, never AI.
  - Muse's start screen: occasion tiles, what to wear, budget chips and an optional note. Muse then builds looks that are in stock in your sizes.
  - A "For you" feed with save and skip, plus personal picks on the home page.
  - One store layout, so the header, bag, Muse and try-on work on every page.
- **Kept honest:** the profile only nudges colours and filters by size; prices, stock and totals still come from the catalogue. A woman shopping is told plainly that the store is menswear.

## 25 Dec — UX pass against an interface checklist
- **My request:** make the platform much better.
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

## 25 Dec — Left menu panel fixed
- **My feedback:** the new left panel was causing problems (screen recording; macOS blocked opening the file, so the faults were reproduced in the browser).
- **Found:** choosing a category often closed the panel but never scrolled to the products (2 of 4 tries); opening the bag, Muse or the profile left the panel hanging while both panels crossed over; widening the window with the panel open froze scrolling.
- **Fixed:** the panel is removed the moment it closes, and only then does the page scroll or the next panel open. One shared helper (`lib/client/use-dialog.ts`) now runs the menu, search and drawer. The drawer's full-page blur is gone because it made the animation stutter.
- **Also fixed while re-testing:** choosing a category from a product page now keeps the filter and scrolls to it, and product pages open at the top.

## 25 Dec — Stylist brain rebuilt (step 1 of the new plan)
- **My feedback:** Muse is superficial. "Give me traditional wedding look" returned a black shirt and trousers.
- **Cause:** an earlier "shirt" leaked into the new request, "traditional" was only a preference, and no AI was connected. The default Gemini model was also overloaded.
- **Built:** every message becomes one checked instruction that code carries out, read by Gemini or by keyword rules with the same result. Lighter models with automatic backup. Traditional, contemporary and fusion are hard rules. Keep, change, add, premium, cheaper and "this colour" act on the look being discussed. One question when a request is vague. Size, price and stock questions are answered by code.
- **Privacy fix:** sizes and skin-tone colours were being sent to Gemini inside the brief. They no longer are, and a test guards it.
- **Checked:** the brief's example requests are permanent tests, plus live conversations. Reading the live output caught problems the tests didn't: sandals for an engagement, mid-chat greetings, unsupported comfort claims, and pieces marked "kept" that nobody asked to keep.

## 25 Dec — Personal avatar and dressing room (step 2)
- **Goal:** a figure shaped like the shopper, wearing real catalogue pieces, without a selfie and without pretending to be photorealistic try-on.
- **Cut-outs:** the old backdrop removal left shadows and ate pale garments. macOS's built-in subject lifting did all 83 on-device in 12 seconds. It also repaired the broken Ivory Kurta with Stole photo in the store.
- **Figure:** height, weight, shoulders, middle, legs, fit, skin tone, hair and beard. Garments are reshaped row by row to the body. Every product was checked on a figure.
- **Dressing room:** mix pieces, compare two looks, let Muse finish a look, save, choose sizes, add to bag. In Muse, "change the kurta" changes it on the figure too.
- **Kept honest:** labelled a style preview, not a fit prediction. Body-type labels (ectomorph and so on) left out on purpose. Profile can now be deleted.

## 25 Dec — Muse works for any merchant (step 3)
- **Goal:** Muse is Razorpay's product, so nothing in it may assume Urban Theory.
- **Built:** one settings file per merchant (voice, look, size chart, delivery, discount cap, content). About 60 places that assumed one store now ask the merchant. Addresses, saved data, Studio insights and AI voice all follow it.
- **Proof:** Tansen Row, a second fictional store made from unused photos: occasion wear, sized by chest, no shirts, its own look. The same request gives each store's own answer, and Tansen Row says plainly that it has nothing for the office.
- **Kept apart:** the server drops another merchant's products however they arrive, and tests cover each route in. A test fails if any store's name or product ID appears in Muse's code.
- **Improved for both along the way:** a named jacket and its cloth ("add a velvet jacket") are honoured even over a traditional look.

## 25 Dec — Muse Studio (step 4)
- **Goal:** a merchant dashboard with nothing decorative: every number calculated, every setting changing the live store.
- **Built:** seven pages (overview, demand, sets, catalogue, experiment, brand and rules, install) for both stores. The unused menu items are gone.
- **Settings are live:** voice, greeting, accent, discount limit, products to leave out and pause all reach the store, the widget and the server, which checks them again. Lowering the discount limit stops a set that is over it and says why.
- **Install is real:** one script tag puts Muse on a plain HTML page that shares no code with the stores, and tells that page when the bag changes.
- **Kept honest:** simulated figures say so where they appear. The first simulated experiment showed a 40% revenue lift, which nobody should believe, so the assumed effect was cut and the test lengthened. The small store correctly reads "too early to say".
- **AI mistake caught:** Gemini told a merchant their stock was "too heavy or formal". It had made that up. Code now gives it the calculated reason (price, or nothing to sell) and it may not give another.
- **Also fixed:** follow-up messages were counted as new shoppers, and Muse's first screen opened slightly scrolled down.

## 25 Dec — The figure becomes a person, and Muse gets its own look
- **My list:** show the bag on the figure, straighten the feet, see every side, set Muse apart from the store, review and fix fit, say that own-photo try-on is not in the demo, make the figure less like a cartoon.
- **Figure:** rebuilt in 3D from a free, public-domain human body, with a face, hair, hands and feet that point forward. Clothes wrap around the body instead of being stretched over a drawing.
- **Fit:** tests dress every build from thin to heavy, both sexes and three fits, and fail if the body shows through. They found a crash on short, light people and trousers that cut into a tall, slim one. Both fixed.
- **Caught by eye:** one kurta's print smeared across the hips. The automatic cut-out had punched holes where its pale motifs matched the backdrop. Holes are now filled, and a test checks every top.
- **Bag:** adding anything offers "See it on my figure". The bag stands beside a figure wearing it. Missing pieces are borrowed and named as not in the bag.
- **Muse's look:** navy, blue and a small lit sphere in every store, while the stores keep their own style.
- **Real steps, not a timer:** Muse used to show made-up progress messages. The server now sends each step as it happens, with real counts (pieces checked, outfits compared).
- **Removed:** the "AI photo version". It needed a paid image model, so it could only fail. The site now says own-photo try-on belongs to the full product.
- **Kept honest:** sides and backs are rebuilt from front photos and labelled so.

## 25 Dec — Both sides of Muse work together
- **Goal:** what a merchant changes in Studio must reach the shopper, and what a shopper does must reach Studio.
- **Shopper side:** optional profile, inspiration pictures, whole looks with swap, keep, remove, compare and undo, a budget that is checked by code, and try-on with a 3D figure or the shopper's own photo.
- **Studio:** eleven pages. New ones cover analytics with reports, insights with one-click actions, product editing, CSV import, widget design with a live preview, setup, and plan and usage.
- **Checked end to end:** one test order in the store raised Studio's orders by one and revenue by the exact amount. A price change, a sold-out size, a left-out category, a renamed assistant and try-on switched off all showed up in the store.
- **Bugs found by using it:** after a swap, a look still described the old shirt. The dark theme leaked into the bag. The CSV check promised five products and added three. An upgrade rewrote old bills. Saving stock could wipe an earlier price edit. The production build failed on pages with a date bar. All fixed; the CSV and billing fixes have tests.
- **Kept honest:** made-up visits, simulated connections and invented prices are labelled where they appear. AI try-on pictures need a paid model, so that code has never been run.

## 26 Dec — Merchants can make their own sets
- **Goal:** until now a set could only come from a suggestion in Insights.
- **Built:** "Create a set" in the Sets tab: name, occasion, pieces and discount. Own sets can be edited later.
- **Same checks as a suggestion:** in stock, on sale, not left out in settings, one piece per slot, within the discount limit. Suggested sets were always full outfits, so an own set also needs a top, bottoms and shoes.
- **Checked:** a set made in Studio led the matching shopper's results at the merchant's price, and took the discount off in the bag. Lowering the limit below its discount stopped it and said why.

## 26 Dec — One-page product note
- **AI produced:** a first version that was accurate in most places but mostly paragraphs.
- **My decision:** rejected a second, poster-like version built around screenshots. A product note should be a document with four parts: problem, solution, key decisions and success metrics. The final version has exactly those, mostly in one-line rows.
- **My decision:** asked for that version to look better and say more without getting messy. It gained a header with the set itself, a chart of the three biggest gaps with the price of each suggested set, what each decision costs, how Muse learns, and how long the test would take.
- **My decision:** asked for less blank space and more about the product, since this note may decide the shortlist. The final layout uses the full width, shows real screens of Muse and Muse Studio, lists what each side can do, and adds a published result from The Bear House, marked as self-reported.
- **My decision:** kept the design but found the problem too thin. It now covers the shopper's side, the merchant's blind spot and what it costs, with two public figures: a median add-to-cart rate of 6.9% (Littledata, quoted by Shopify) and 63% of Indian shoppers who leave over one missing item (Harris Poll for Google Cloud, 2022). The Google figure and the Shopify quote were read on their own pages; Littledata's page was not opened.
- **Mistake found by capturing the real flow:** the first version said 53 shoppers "got nothing". Muse tells them nothing fits and shows the closest look, at ₹3,897. The note now says they had no outfit in budget.
- **Checked at the source:** what Razorpay's Cart Recovery agent does and what Glance already sells. Demo numbers come from Studio's own data.
- **Tested for the note:** 12 shopper messages written by the AI, with the right answers fixed before the run. Gemini got occasion and budget right in 12, keyword rules in 3 (`tests/reading.test.ts`). It is a small test on the AI's own messages, not proof.
- **Weakness found while writing:** a set's discount also reaches shoppers who would have paid full price. The note names it, and margin decides the test.

## 26 Dec — Pitch deck and video script
- **Asked AI for:** drafts of the deck and the video script to review the next morning.
- **AI produced:** a 14-slide deck in the note's style, and a 90-second script with a line for each shot.
- **Business case:** an estimate from simulated data. Three sets would add about ₹43,600 a month in the demo store, of which about ₹9,700 is left after product cost, discounts and a made-up plan price. Half-of-list product cost is an assumption, and delivery, returns and payment fees aren't counted. The slide says so.
- **Mistake caught in review:** a draft slide said real payments weren't needed to test the idea. A live pilot would need them, and the slide now says that.
- **Rehearsed on the finished build:** the script's clicks were run in a clean browser at laptop size, and the main flow at phone size. That showed the second shopper must click "Start over", or the new set appears below the old answer.
- **Found, not changed:** the Lost looks cards, the heart of the product, sit below eight other insights. Studio takes about 6 seconds to open the first time.

## 26 Dec — Pitch deck, rebuilt
- **My decision:** rejected the 14-slide deck as childish. Asked for a consultant's standard, styled after my own Instacart deck, with wireframes, value for shoppers and merchants, the case for Razorpay and a revenue model.
- **AI produced:** a new 23-slide deck with three appendix slides. From my deck it borrows the section tabs, coloured headers, personas, journey curve and numbered callouts. Real screens are from the prototype; wireframes of unbuilt ideas say so.
- **Revenue model (AI's draft, mine to defend):** about ₹6,950 per brand a month from plans, fees on extra orders and stores won. At 1,000 brands that is ₹8.3 crore a year, about 0.2% of Razorpay's FY26 revenue. It covers an assumed ₹3 crore team at about 606 brands. Plan prices, brand numbers, switching rate and team cost are assumptions; the last appendix slide lists each input and how sure we are.
- **Product decision in the model (AI's proposal):** no cut of set sales, because that would reward Muse for pushing discounts.
- **Checked against sources:** Razorpay's results as reported by Business Today, Entrackr and Inc42, its pricing page, Agent Studio and the ACE blog. Rival app prices come from search results; the listings weren't opened.
- **Mistakes caught in review:** a global comparison with no source behind it was cut, "mostly payments" became the segment name the reports use, and the rival price range was corrected.

## 26 Dec — Deck audit
- **My decision:** no redesign until every claim in the deck has been checked against its source, the code or the sums. Keep the detail, aim for under 16 slides.
- **AI produced:** `docs/deck-audit.pdf` (100 claims: 24 verified, 41 need qualifying, 11 unsupported, 24 wrong) and `docs/muse-financial-model.xlsx` with live formulas.
- **AI's own mistakes, found in the audit:** the deck said 58 products (there are 83), called 29 requests unfixable (the festive set fits all of them), and showed ₹9,700 left for the merchant without GST, returns, delivery or payment fees. It also said body details stay in the browser, when they go to Muse's own server.
- **Product flaw found:** an approved set is shown first even to shoppers who already had a full-price outfit. That can cost the merchant more than the set earns. Not changed yet.

## 26 Dec — New business model
- **My decision:** the first model made Muse look unattractive. Rethink pricing, packaging, target merchants and costs, but keep every number defensible.
- **AI proposed:** value Muse on full-price sales from the stylist, not only on discounted sets. Three plans (₹999, ₹4,999, from ₹49,999), a fee per extra conversation, photo try-on on credits. Large fashion brands already on Razorpay come first.
- **Measured, not guessed:** six messages through the prototype averaged 866 tokens in and 281 out, about 9 paise each at Google's paid prices.
- **Result:** in the base case merchants gain ₹1.70 for each ₹1 paid. Razorpay covers Muse's costs at about 650 merchants, needs up to ₹4.7 crore first, and has not earned it back within five years. The aggressive case pays back in month 36. In the conservative case merchants lose money.
- **Corrected on the way:** returns were raised from 25% to about 29% once refused deliveries were counted.
- **Weak spot:** the 3% lift leans on one study by a company that sells AI agents. No merchant has been asked.
- Files: `docs/business-model.pdf`, `docs/muse-business-model.xlsx`. The deck is unchanged.

## 26 Dec — Business model, second version
- **My decision:** keep the plans, usage charges, metered try-on and large-brand focus. Fix the pricing jumps, test the weak assumptions, and do not bend numbers to look profitable.
- **Changed:** plan bills now meet with no jump. The sales uplift falls from 3.0% to 2.5%, using two studies instead of one. The market is about 1,430 suitable stores, not all 8,575 where Razorpay is detected. Pilot cost, a support desk and unpaid bills are now counted.
- **AI got wrong:** the first version said 8.07% of visits opened the agent in the vendor study. It is the share of visitors who sent a message.
- **AI got wrong, then undid:** it trimmed the team from five to four after seeing the base case lose money, which made month 50 look profitable. The base went back to five people. The smaller team is now a separate, labelled test.
- **Result:** the base case does not cover its costs within five years. With 5% of visits starting a conversation and a second market, it turns positive in month 42 and pays back in about month 89. A Growth merchant gains ₹1.40 for each ₹1 paid.
- **Checked:** old inputs give exactly the old result, and a separate calculation matches the base case and the target plan.
- Files: `docs/business-model.pdf`, `docs/muse-business-model.xlsx`. First version kept in `docs/archive/`. The deck is unchanged.

## 26 Dec — Business model, final audit
- **My decision:** one last independent audit before the deck. AI was told not to defend its own model, and to list every issue before correcting anything.
- **Checked first:** all three five-year projections were rebuilt separately and matched. The sums in version 2 were right. The evidence, pilot design and missing costs were not.
- **AI's own mistakes, found in the audit:** it averaged two studies that measure different things, sized the pilot on orders while judging it on revenue, promised free merchant tests without costing them, left out the merchant's own costs, and leaned on an unproven second market to show a profit.
- **Changed:** base uplift falls from 2.5% to 2.0%. The ₹999 plan is on hold. Photo try-on is out of the base case. The extra Enterprise conversation rises from ₹1.50 to ₹1.75. The pilot budget is ₹1.28 crore, not ₹1.01 crore.
- **Result:** the base case loses ₹9.8 crore over five years. The recommendation is now to fund only the pilot, in two releases. If it passes, run Muse as an add-on with two extra people, which covers monthly costs from about month 51 at 5% of visits but does not pay back in five years.
- **Not verified:** suitable-store counts, merchant costs, cancellations and order-value variation in India. The workbook has not been opened in Excel.
- Files: `docs/business-model.pdf`, `docs/muse-business-model.xlsx`. Versions 1 and 2 are in `docs/archive/`. The deck is unchanged.

## 26 Dec — Financial model rebuilt from the ground up
- **My decision:** rebuild the model around ₹1,999, ₹4,999 and ₹24,999 plans, for five years and three cases. If it does not make money, rethink pricing and packaging. Do not hide costs or inflate adoption.
- **AI proposed:** price each extra styling session by the brand's average order (₹2 to ₹5), sell only to stores that should gain at least 1.5 times their full cost, and run Muse with a small team inside an existing Razorpay product.
- **Found on the way:** the old model gave no value to the outfit suggestions already in the prototype, and held store traffic flat.
- **First result was a loss:** the base case ended five years at −₹2.23 crore. AI then changed two prices, not the demand or cost inputs: a finer session price ladder, and a 4% yearly price rise to match rising costs. That moved it to +₹0.71 crore. Loosening the 1.5 times rule would also have helped, and was refused. The conservative and upside cases were redrawn too, because the first had almost no merchants and the second was implausibly large.
- **Result, base case:** covers monthly costs from month 35. In year 5: ₹8.44 crore revenue, 72% gross margin, ₹2.87 crore operating contribution. The conservative case loses ₹4.91 crore and the upside earns ₹13.16 crore.
- **Weak spots:** the base case only holds if the pilot shows 5% usage and about 3.5% more sales. At 4% usage it loses ₹1.93 crore. Large brands bring 77% of revenue. Its value today at 13% is −₹0.45 crore.
- **Checked:** a separate calculation matches all three cases to within ₹0.01 crore. The workbook has not been opened in Excel.
- Files: `docs/business-model.pdf`, `docs/muse-business-model.xlsx`. Versions 1 to 3 are in `docs/archive/`. The deck is unchanged.

## 26 Dec — Version 4 checked, one error corrected
- **My decision:** keep version 4 as the base for the deck. Check every figure, and change an input only for a real error, showing old and new values.
- **Error found:** a merchant that moved up a plan was given the traffic and bill of an average store on the next plan. Its own traffic growth was already charged, so the growth was counted twice.
- **Effect, base case:** the five-year total goes from +₹0.71 crore to −₹0.22 crore. Year 5 revenue goes from ₹8.44 to ₹7.73 crore, and operating contribution from ₹2.87 to ₹2.33 crore. Payback moves from month 58 to about month 62. No other input was changed to win this back.
- **Also corrected:** wording on the outfit test. Its page does not say what the comparison group saw, and it covers the tested product groups only.
- **Added:** a sheet that shows how unmet requests, approved sets and sales connect. It splits the existing total and adds nothing to it.
- **Still unproven:** 5% usage, 3.7% more sales, and winning half of the 40 suitable large brands on Razorpay.
- **Checked:** 277 PDF figures against the workbook, all 70,485 formulas, and 57 cases against a separate calculation. Not opened in Excel.
- Files: `docs/model-reconciliation.pdf`, `docs/business-model.pdf`, `docs/muse-business-model.xlsx` (version 4.1). The first version 4 is in `docs/archive/`. The deck is unchanged.

## 27 Dec — Final pitch deck, 15 slides
- **My decision:** at most 15 slides, dense but organised, in Claude slides instead of PowerPoint. Version 4.1 of the workbook is the only source for money figures.
- **AI built:** cover, summary, problem, opportunity, shopper journey, Studio, Urban Theory case, architecture, adoption, merchant case, business model, projections, strategic fit, pilot, decision. The product screens are captures from the running prototype.
- **Labels:** each slide's footer says whether it holds verified facts, prototype features, synthetic data, planning projections or proposals.
- **Kept in, although it weakens the pitch:** the base case ends five years at −₹0.22 crore, Glance AI is live and free, Muse has no merchants, and the prototype can show a discounted set when a full-price look already fits.
- **Checked:** money figures against the workbook, and every slide for overlaps, cut-off text and text that is too small.
- Files: `docs/pitch-deck.pdf`, `docs/pitch-deck.html`. The 26-slide version is in `docs/archive/pitch-deck-26-slides/`.

## 27 Dec — Merchant edition of the deck, and one set of prices everywhere
- **My decision:** the deck said too little about the merchant side. Add one or two slides in a copy, leave the first deck alone, and make Studio and the product note agree with the deck.
- **Added to the copy:** a slide on all eleven Studio pages and what a merchant can do with each, and a slide on how Studio helps recover lost sales and grow orders. The round Muse logo is on every slide.
- **Studio:** plans are now Starter ₹1,999, Growth ₹4,999 and Enterprise from ₹24,999. Only styling sessions past the allowance cost extra, ₹2 to ₹5 by the store's average order. The Experiment page starts from the store's own plan price; it used to assume ₹15,000.
- **Product note:** corrected two things. It described an older pilot, and it said body measurements stay in the browser. They go to Muse's own server for sizing, and never to Gemini. The README had the same mistake.
- **Checked:** 164 automated tests, the money figures on the new slides against the workbook, and every slide for overlaps and cut-off text.
- Files: `docs/pitch-deck-merchant.pdf` (17 slides), `docs/pitch-deck-merchant.html`, `docs/product-note.pdf`. The 15-slide deck is unchanged.

## 27 Dec — Prototype online, and a bug the live test caught
- **My decision:** put the prototype on Vercel, on my own free account. I add the Gemini key myself.
- **Live at:** https://muse-apm-prototype.vercel.app. Keys, documents and source photos are left out of the upload (`.vercelignore`).
- **Bug found on the live site:** a request started from the store page ("Ask Muse", the suggested requests, "Style it with Muse") opened Muse but was never sent. Taking the request off the queue cancelled the timer that would send it. Typing inside Muse worked, so earlier checks missed it.
- **Fix:** the request is now taken only at the moment it is sent (`components/muse/muse-chat.tsx`). Checked from the home page, a suggested request and a product page, then again on the live site.
- **Gemini connected:** I added the key in Vercel and redeployed. On the live site, Gemini read three test requests across both stores, wrote the look notes and described a test picture. The key does not appear in the public pages or scripts checked.

## 27 Dec — Made the merchant side hard to miss
- **Problem I raised:** reviewers could miss Muse Studio, because the only way in was a small link at the top right of the store.
- **Welcome screen:** the first visit opens on "Muse has two sides", with the shopper and merchant sides shown equally, using one example.
- **Switch:** a bar at the top of every store and Studio page moves between Shopper store and Merchant Studio, on phones too.
- **Inside Muse:** when nothing fits the budget, a note labelled as part of the demo opens the matching suggestion in Studio. It never shows in the widget merchants install.
- **Studio Overview:** now starts with the shoppers who left without an outfit and the set that would have served them.
- **Checked:** 167 automated tests, including one that holds the welcome screen's prices to the real engine. Then the full journey on desktop and phone sizes, and on the live site.

## 27 Dec — Pitch deck now leads with the success case
- **My decision:** lead the deck with the case where Muse succeeds, and keep the base and conservative cases next to it. The earlier version led with the base case, which ends five years ₹0.22 crore short.
- **What changed:** the summary, business model, projections and closing slides now lead with the workbook's upside case, called the success case. It covers monthly costs from month 26, pays back in month 41 and ends five years ₹10.70 crore ahead.
- **What it assumes:** 6% of visits use Muse, store sales rise 5.0% and 206 merchants are active in year 5. The slides say so.
- **What did not change:** no assumption or formula in the workbook. The base case (payback near month 62) and the conservative case (not paid back) stay in the comparison table.
- **Checked:** the yearly and monthly totals add up again from the workbook, and the changed slides were looked at one by one.
