// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RankingResults } from "../src/dish-rankings";

const id = "00000000-0000-4000-8000-000000000001";
const origin = { latitude: 40, longitude: -75 };
const ranked = Array.from({ length: 12 }, (_, i) => ({
  restaurantDishId: id,
  locationId: "00000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
  restaurant: "Market",
  location: "Street " + String(i + 1),
  point: origin,
  miles: 12 - i,
  name: "Soup",
  rank: i + 1,
  average: 4,
  count: 12 - i
}));
const search = vi.fn(() => Promise.resolve());
const container = document.createElement("div");
let root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(container);
  await act(() => {
    root.render(
      createElement(RankingResults, {
        result: {
          status: "results",
          label: "York",
          origin,
          ranked,
          unranked: [],
          incomplete: false
        },
        input: { canonicalDishId: id, area: { query: "York" }, menuItem: "Soup" },
        pending: false,
        search
      })
    );
    return Promise.resolve();
  });
});
afterEach(async () => {
  await act(() => {
    root.unmount();
    return Promise.resolve();
  });
  vi.unstubAllGlobals();
  search.mockClear();
});
it("defaults to Food Quality, reorders by distance across pages and restores Food Quality", async () => {
  const toggle = container.querySelector<HTMLButtonElement>('[role="switch"]');
  if (!toggle) throw new Error("Missing Convenience switch");
  const first = () => container.querySelector("article")?.textContent;
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  expect(first()).toContain("Food Quality #1 · 4.0 / 5 · 12 reviews");
  await act(() => {
    toggle.click();
    return Promise.resolve();
  });
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  expect(first()).toContain("Convenience #1 · 1.0 mi");
  expect(first()).toContain("Food Quality #12 · 4.0 / 5 · 1 review");
  const next = Array.from(container.querySelectorAll("button")).find(
    (button) => button.textContent === "Next page"
  );
  if (!next) throw new Error("Missing Next page button");
  await act(() => {
    next.click();
    return Promise.resolve();
  });
  expect(first()).toContain("Convenience #11 · 11.0 mi");
  expect(first()).toContain("Food Quality #2 · 4.0 / 5 · 11 reviews");
  await act(() => {
    toggle.click();
    return Promise.resolve();
  });
  expect(first()).toContain("Food Quality #1 · 4.0 / 5 · 12 reviews");
  expect(first()).not.toContain("Convenience");
  expect(search).not.toHaveBeenCalled();
});

it("replaces the selected area with a radius at its search point and preserves filters", async () => {
  const radius = container.querySelector("select");
  if (!radius) throw new Error("Missing radius selector");
  expect(radius.value).toEqual("");
  await act(() => {
    radius.value = "5";
    radius.dispatchEvent(new Event("change", { bubbles: true }));
    return Promise.resolve();
  });
  expect(search).toHaveBeenCalledWith({
    canonicalDishId: id,
    area: { point: origin, miles: 5 },
    menuItem: "Soup"
  });
});
