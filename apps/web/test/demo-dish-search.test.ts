import { expect, it } from "vitest";
import { filterDemoDishes } from "../src/demo-dish-search";

it("matches dish names and returns an empty result for missing dishes", () => {
  const cards = [{ name: "Spicy tonkotsu ramen" }, { name: "Dumplings" }];
  expect(filterDemoDishes(cards, " RAMEN ")).toEqual([cards[0]]);
  expect(filterDemoDishes(cards, "biryani")).toEqual([]);
  expect(filterDemoDishes(cards, "")).toEqual(cards);
});
