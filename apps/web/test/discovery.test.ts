import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Discovery } from "./discovery";
const screen = (scene: string) => renderToStaticMarkup(createElement(Discovery, { scene }));
it("lets signed-out visitors find dishes before choosing an area or suggest a missing dish", () => {
  expect(screen("search")).toContain("Tonkotsu ramen");
  expect(screen("search")).not.toContain("Change area");
  expect(screen("missing")).toContain("No dishes found");
  expect(screen("missing")).toContain("Suggest a missing dish");
  expect(screen("area")).toContain("Choose an area");
});

it("separates distance from area and labels the unranked and unknown distance cases", () => {
  const html = screen("convenience");
  for (const label of [
    "King County",
    "Fremont",
    "Food Quality #2",
    "Convenience #1",
    "Distance unavailable",
    "Not yet ranked",
    "Emerging"
  ])
    expect(html).toContain(label);
  expect(screen("origin")).toContain("Where should we measure distance from?");
  expect(screen("empty")).toContain("Suggest a missing place");
});
it("keeps prior results until map refresh and separates empty filters from empty areas", () => {
  const changed = screen("changed");
  for (const text of ["Area changed", "Search this area", "Menya Musashi"])
    expect(changed).toContain(text);
  expect(screen("filtered")).toContain("Clear filters");
  expect(screen("filters")).toMatch(/Menya Musashi.*Food Quality #1/);
  expect(screen("filters")).not.toContain("Bowl House");
  expect(screen("signin")).toContain("Sign in to continue");
});
it("withholds distances and convenience ranks until an origin is available", async () => {
  const { entries } = await import("./examples");
  expect(entries("King County", "", true).every((item) => item.miles === undefined)).toBe(true);
  expect(screen("search")).not.toContain("King County");
});
it("keeps pins tied to current results until map refresh", () => {
  const html = screen("map");
  expect(html).toContain("<span>Kizuki Ramen &amp; Izakaya</span>");
  expect(html).toContain("<span>Noodle Bar</span>");
});
