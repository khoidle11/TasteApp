import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { MvpExperiencePage } from "../src/mvp-experience";

it("offers a missing-place suggestion only for an empty search when enabled", () => {
  const render = (searchQuery: string, missingPlaceEnabled: boolean) =>
    renderToStaticMarkup(
      createElement(MvpExperiencePage, {
        page: "search",
        searchQuery,
        missingPlaceEnabled
      })
    );
  expect(render("biryani", true)).toContain('name="q"');
  expect(render("biryani", true)).toContain('href="/suggest-place"');
  expect(render("biryani", false)).not.toContain('href="/suggest-place"');
  expect(render("ramen", true)).not.toContain('href="/suggest-place"');
  expect(render("biryani", true)).not.toContain("Kizuki Ramen");
});
