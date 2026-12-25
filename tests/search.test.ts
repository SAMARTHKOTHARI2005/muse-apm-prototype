import { expect, it } from "vitest";
import { searchProducts } from "@/lib/search";

it("finds products by name, colour, category and common synonyms", () => {
  expect(searchProducts("kurta").every((p) => p.category === "Kurtas")).toBe(true);
  expect(searchProducts("white sneakers")[0].name).toMatch(/sneaker/i);
  expect(searchProducts("shoes").every((p) => p.slot === "footwear")).toBe(true);
  expect(searchProducts("pants").length).toBeGreaterThan(0);
  expect(searchProducts("zzzz")).toHaveLength(0);
  expect(searchProducts("")).toHaveLength(0);
});
