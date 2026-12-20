import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Showcase } from "./showcase";

const preview = () => renderToStaticMarkup(createElement(Showcase));

it("lets visitors edit a dish search and see which filters are selected", () => {
  const html = preview();
  expect(html).toContain('type="search"');
  expect(html).toMatch(/aria-pressed="true"[^>]*>Open now/);
  expect(html).toContain('aria-pressed="false"');
});

it("distinguishes both ranks, limited evidence, missing distance and unreviewed dishes", () => {
  const html = preview();
  for (const label of [
    "Food Quality #2",
    "Convenience #1",
    "Emerging",
    "3 reviews",
    "Distance unavailable",
    "Not yet ranked"
  ])
    expect(html).toContain(label);
  expect(html.split("Not yet ranked")[1]).not.toMatch(/#\d/);
});

it("offers review signals, signed-out recovery and retryable errors", () => {
  const html = preview();
  for (const label of ["Taste", "Ingredient quality", "Sign in", "Try again", 'aria-busy="true"'])
    expect(html).toContain(label);
});
