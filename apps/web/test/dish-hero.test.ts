import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { findDemoCard, MvpExperiencePage } from "../src/mvp-experience";

describe("dish hero fallback", () => {
  it("shows a silhouette and readable evidence before an image can load", () => {
    const card = findDemoCard("restaurant-dish-menya-musashi");
    if (!card) throw new Error("Missing second example");
    const html = renderToStaticMarkup(
      createElement(MvpExperiencePage, { page: "detail", detailCard: { ...card, hasAsset: true } })
    );
    expect(html).toContain("fallback-plate");
    expect(html).not.toContain("<img");
    for (const label of [
      "Spicy tonkotsu ramen",
      "Menya Musashi",
      "#2",
      "1.4 mi",
      "$$",
      "Balanced tare"
    ]) {
      expect(html).toContain(label);
    }
  });

  it("keeps unavailable information explicit without claiming evidence or a rank", () => {
    const card = findDemoCard("restaurant-dish-menya-musashi");
    if (!card) throw new Error("Missing second example");
    const html = renderToStaticMarkup(
      createElement(MvpExperiencePage, {
        page: "detail",
        detailCard: {
          ...card,
          rank: null,
          scoreLabel: null,
          highlights: [],
          distanceLabel: null,
          priceBand: null
        }
      })
    );
    expect(html).not.toContain("Sample evidence");
    expect(html).not.toContain("#2");
    for (const label of ["Distance unavailable", "Price unavailable", "Score unavailable"]) {
      expect(html).toContain(label);
    }
  });

  it("keeps thin evidence visible on the list and its corresponding detail", () => {
    const detailCard = findDemoCard("restaurant-dish-danbo");
    for (const page of ["ranking", "detail"] as const) {
      const html = renderToStaticMarkup(createElement(MvpExperiencePage, { page, detailCard }));
      expect(html).toContain("Thin data");
      expect(html).not.toContain("No asset yet");
    }
  });
});
