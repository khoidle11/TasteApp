import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Comparison } from "./ramen";

it("identifies the still illustration and keeps reviews accessible", () => {
  const html = renderToStaticMarkup(createElement(Comparison, { mode: "Still" }));
  expect(html).toContain("Dish illustration");
  expect(html).toContain("Dish Reviews");
  expect(html).not.toContain("Rotate left");
});

it("offers button rotation and leaves diagonal or vertical gestures to scrolling", async () => {
  const { dragAngle } = await import("./ramen");
  expect(dragAngle(21, 22)).toBe(0);
  expect(dragAngle(8, 9)).toBe(0);
  expect(dragAngle(90, 4)).toBe(90);
  expect(renderToStaticMarkup(createElement(Comparison, { mode: "Drag" }))).toContain(
    "Rotate left"
  );
});

it("limits scroll travel and keeps the combined treatment still with reduced motion", async () => {
  const { scrollOffset } = await import("./ramen");
  expect(scrollOffset("Combined", 400, false)).toBe(14);
  expect(scrollOffset("Scroll", 100, false)).toBe(6);
  expect(scrollOffset("Drag", 100, false)).toBe(0);
  expect(scrollOffset("Combined", 400, true)).toBe(0);
  expect(
    renderToStaticMarkup(createElement(Comparison, { mode: "Combined", reduced: true }))
  ).not.toContain("Rotate left");
});
