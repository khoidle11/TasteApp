import { describe, expect, it } from "vitest";

import { findDemoCard } from "../src/mvp-experience";

describe("sample dish details", () => {
  it("resolves the second result to its own restaurant", () => {
    expect(findDemoCard("restaurant-dish-menya-musashi")?.restaurantName).toBe("Menya Musashi");
    expect(findDemoCard("restaurant-dish-kizuki-ramen")?.restaurantName).toBe(
      "Kizuki Ramen & Izakaya"
    );
  });

  it("does not substitute a sample dish for an unknown ID", () => {
    expect(findDemoCard("not-a-real-dish")).toBeUndefined();
  });
});

it("submits the home dish field directly to public search", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { MvpExperiencePage } = await import("../src/mvp-experience");
  const html = renderToStaticMarkup(
    createElement(MvpExperiencePage, { page: "home", signedIn: false })
  );
  expect(html).toMatch(/<form[^>]+action="\/dishes"[^>]*>.*name="q".*<\/form>/);
});
