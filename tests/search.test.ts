import { urbanTheory } from "@/lib/merchants/urban-theory";
import { expect, it } from "vitest";
import { searchProducts } from "@/lib/search";

it("finds products by name, colour, category and common synonyms", () => {
  expect(searchProducts(urbanTheory, "kurta").every((p) => p.category === "Kurtas")).toBe(true);
  expect(searchProducts(urbanTheory, "white sneakers")[0].name).toMatch(/sneaker/i);
  expect(searchProducts(urbanTheory, "shoes").every((p) => p.slot === "footwear")).toBe(true);
  expect(searchProducts(urbanTheory, "pants").length).toBeGreaterThan(0);
  expect(searchProducts(urbanTheory, "zzzz")).toHaveLength(0);
  expect(searchProducts(urbanTheory, "")).toHaveLength(0);
});
