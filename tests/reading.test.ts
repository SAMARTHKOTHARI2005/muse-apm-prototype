// How often each reader gets a shopper's occasion and budget right. The product note quotes this result.
// Skipped unless asked for, because it uses the free Gemini quota: npm run test:live
import { expect, it } from "vitest";
import { interpret } from "@/lib/ai/stylist";
import { readMove } from "@/lib/stylist";
import type { Move, TurnContext } from "@/lib/turn";

// The expected answers were written before running either reader.
const CASES: [string, string, number][] = [
  ["mere bhai ki shaadi hai, 5 hazaar tak kuch achha dikhao", "engagement", 5000],
  ["first day at my new job on monday, nothing flashy, 6k total", "office", 6000],
  ["flatmate is getting married in jaipur, I have max five thousand", "engagement", 5000],
  ["anniversary dinner on saturday, keep it under 4.5k", "date", 4500],
  ["client pitch tomorrow, need to look like I know what I'm doing. 5500", "office", 5500],
  ["Ganpati at home, something I can sit on the floor in, ~3500", "festive", 3500],
  ["beach trip with college friends, three thousand is all I've got", "casual", 3000],
  ["nikah of a close friend, elegant, budget 6000", "engagement", 6000],
  ["office mein presentation hai, 4000 ke andar", "office", 4000],
  ["taking someone out for dinner for the first time, don't want to look like I tried too hard, 4k", "date", 4000],
  ["karva chauth puja with family, 5k", "festive", 5000],
  ["sunday brunch with the boys, two and a half thousand max", "casual", 2500],
];
const NOTHING_YET: TurnContext = { previous: null, looks: [], focus: 0, viewing: null };
const right = (m: Move, occasion: string, budget: number) => (m.occasion ?? m.dress?.occasion) === occasion && m.budget === budget;

it.skipIf(!process.env.MUSE_LIVE)("Gemini reads shoppers better than keyword rules", async () => {
  let [ai, rules] = [0, 0];
  for (let i = 0; i < CASES.length; i += 4) {
    await Promise.all(
      CASES.slice(i, i + 4).map(async ([message, occasion, budget]) => {
        if (right(readMove(message, NOTHING_YET), occasion, budget)) rules++;
        if (right((await interpret(message, NOTHING_YET)).move, occasion, budget)) ai++;
      }),
    );
  }
  console.log(`Occasion and budget both right, of ${CASES.length}: Gemini ${ai}, keyword rules ${rules}`);
  expect(ai).toBeGreaterThan(rules);
}, 90_000);
