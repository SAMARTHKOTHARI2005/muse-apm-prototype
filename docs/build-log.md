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
