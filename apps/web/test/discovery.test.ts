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
  const html = screen("convenience") + screen("convenience2");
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
  expect(screen("origin")).not.toContain("Where should we measure distance from?");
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

it("offers one Convenience switch while keeping Food Quality evidence in both states", () => {
  const html = screen("convenience");
  for (const scene of ["quality", "convenience"]) {
    const markup = screen(scene);
    expect(markup.match(/role="switch"/g)).toHaveLength(1);
    expect(markup).toContain(scene === "quality" ? 'aria-checked="false"' : 'aria-checked="true"');
    expect(markup).toContain('aria-label="Convenience"');
    expect(markup).not.toMatch(/Switch to|Standard/);
    expect(markup).toContain("Food Quality #2 · 4.6 / 5");
  }
  expect(html).toMatch(/Menya Musashi.*Convenience #1.*Food Quality #2/);
  expect(html).toContain("4.6 / 5");
});

it("recognizes typed ZIPs, cities, counties and states with optional mileage", async () => {
  const { resolveArea, entries } = await import("./examples");
  for (const label of ["98103", "Seattle", "King County", "Washington"])
    expect(resolveArea(label.toLowerCase())).toBe(label);
  expect(resolveArea("Seattle, WA")).toBe("Seattle");
  expect(resolveArea("???")).toBeUndefined();
  expect(entries("1 mi radius", "Fremont", true).map((row) => row.name)).toEqual([
    "Menya Musashi",
    "Noodle Bar"
  ]);
  expect(screen("area")).not.toContain("98103 center");
  expect(screen("area")).toContain('type="text"');
});

it("pages a compact list without resetting ranks", () => {
  const html = screen("quality");
  expect(html).toContain('aria-label="Ranked places"');
  expect(html).toContain("Next page");
  expect(screen("page2")).toContain("Food Quality #5");
});
it("does not substitute Fremont distances for an unsupported radius origin", async () => {
  const { entries } = await import("./examples");
  expect(entries("2 mi radius", "Tacoma", false)).toEqual([]);
  expect(entries("Seattle", "Seattle", true)[0]?.name).toBe("Juniper Noodles");
});
it("defaults to the selected area and offers a map adjustment", async () => {
  const { implicitOrigin } = await import("./examples");
  expect(implicitOrigin("98103")).toBe("98103");
  expect(implicitOrigin("Seattle")).toBe("Seattle");
  expect(screen("origin")).not.toContain("Use Fremont");
  expect(screen("changed")).toContain("Measure from this point");
});
it("offers simulated location before typed entry without requesting device data", () => {
  const location = screen("location");
  expect(location).toContain("Use your location?");
  expect(location).toContain("No location data is collected");
  expect(location).not.toContain("Choose an area");
  expect(screen("denied")).toContain("Choose an area");
  expect(screen("unavailable")).toContain("Where are you looking?");
  expect(screen("nearby")).toContain("Change area");
});
it("uses approximate distances without an extra question for every supported area type", async () => {
  const { implicitOrigin, entries } = await import("./examples");
  for (const area of ["98103", "Seattle", "King County", "Washington"]) {
    expect(implicitOrigin(area)).toBe(area);
    expect(entries(area, implicitOrigin(area), true)[0]?.miles).toBeDefined();
  }
  expect(screen("quality")).toContain("Approximate distances");
  expect(screen("quality")).toContain("Adjust on map");
  expect(screen("nearby")).toContain("Adjust on map");
});
it("preserves the eligible radius when changing only the measurement point", async () => {
  const { entries } = await import("./examples");
  expect(
    entries("1 mi radius", "Ballard", true, [], "Tonkotsu ramen", "Fremont").map((row) => row.name)
  ).toEqual(["Menya Musashi", "Noodle Bar"]);
  expect(screen("changed")).toContain("Use area default");
});
it("offers map adjustment only from the list", () => {
  expect(screen("map")).not.toContain("Adjust on map");
});
it("prompts in a labeled dialog over loading results without leaking sample places", () => {
  const html = screen("location");
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain("Loading results");
  expect(html).toContain("<dialog");
  expect(html).toContain('aria-labelledby="location-title"');
  expect(html).not.toContain("Menya Musashi");
  expect(screen("nearby")).not.toContain("<dialog");
});
