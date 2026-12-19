import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MvpExperiencePage } from "../src/mvp-experience";

describe("restaurant presentation", () => {
  it("only lists dishes for the selected restaurant and location", () => {
    const html = renderToStaticMarkup(createElement(MvpExperiencePage, { page: "restaurant" }));
    expect(html).toContain("Kizuki Ramen &amp; Izakaya");
    expect(html).not.toContain("Menya Musashi");
    expect(html).not.toContain("Ramen Danbo");
  });

  it("hides decorative fallback art from assistive technology", () => {
    const html = renderToStaticMarkup(createElement(MvpExperiencePage, { page: "restaurant" }));
    expect(html).toMatch(/<div class="fallback-art" aria-hidden="true">/);
    expect(html).toContain("Known dishes");
  });
});
