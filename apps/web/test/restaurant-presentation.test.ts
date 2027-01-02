import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { filterRestaurantCards, findDemoCard, MvpExperiencePage } from "../src/mvp-experience";

describe("restaurant presentation", () => {
  it("only lists dishes for the selected restaurant and location", () => {
    const html = renderToStaticMarkup(createElement(MvpExperiencePage, { page: "restaurant" }));
    expect(html).toContain('href="/restaurant-dishes/restaurant-dish-kizuki-ramen"');
    expect(html).toContain("Kizuki Ramen &amp; Izakaya · Fremont");
    expect(html).not.toContain("Menya Musashi");
    expect(html).not.toContain("Ramen Danbo");
  });

  it("requires both a matching restaurant and a matching location", () => {
    const selected = findDemoCard("restaurant-dish-kizuki-ramen");
    const otherRestaurant = findDemoCard("restaurant-dish-menya-musashi");
    if (!selected || !otherRestaurant) throw new Error("Missing restaurant examples");
    const otherLocation = { ...selected, id: "other-location", locationLabel: "Ballard" };
    const sameLocation = { ...otherRestaurant, locationLabel: selected.locationLabel };

    expect(
      filterRestaurantCards(
        [selected, otherLocation, sameLocation],
        selected.restaurantName,
        selected.locationLabel
      )
    ).toEqual([selected]);
  });

  it("hides decorative fallback art from assistive technology", () => {
    const html = renderToStaticMarkup(createElement(MvpExperiencePage, { page: "restaurant" }));
    expect(html).toMatch(/<div class="fallback-art" aria-hidden="true">/);
    expect(html).toContain("Known dishes");
  });
});

it("identifies a chain without claiming only one location", () => {
  const html = renderToStaticMarkup(
    createElement(MvpExperiencePage, {
      page: "restaurant",
      restaurantContext: {
        id: "r",
        name: "Noodles",
        urlHandle: "noodles",
        location: { name: "Central" },
        chainCandidate: true
      }
    })
  );
  expect(html).toContain("Multiple nearby locations");
  expect(html).not.toContain("1 location");
});

it("does not infer the branch count from a negative chain flag", () => {
  const html = renderToStaticMarkup(
    createElement(MvpExperiencePage, {
      page: "restaurant",
      restaurantContext: {
        id: "r",
        name: "Noodles",
        urlHandle: "noodles",
        location: { name: "Central" },
        chainCandidate: false
      }
    })
  );
  expect(html).not.toContain("1 location");
});
