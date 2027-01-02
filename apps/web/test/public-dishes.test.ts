import { createElement } from "react";
import { RankingResults } from "../src/dish-rankings";
import DishRankingsPage, {
  generateMetadata
} from "../app/dishes/[canonicalDishSlug]/rankings/page";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import DishesPage, { metadata } from "../app/dishes/page";

vi.mock("@clerk/nextjs/server", () => ({
  auth: () => Promise.resolve({ userId: null })
}));
const dish = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Tonkotsu ramen",
  verificationState: "verified"
};
afterEach(() => vi.unstubAllGlobals());

it("gives search its own metadata and links guests to verified dish rankings", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        dishes: [dish, { ...dish, name: "Hidden", verificationState: "unverified" }]
      })
    )
  );
  const html = renderToStaticMarkup(
    await DishesPage({ searchParams: Promise.resolve({ q: "ramen" }) })
  );
  expect(html).toContain('href="/dishes/' + dish.id + '/rankings"');
  expect(html).toContain(dish.name);
  expect(html).not.toContain("Hidden");
  expect(metadata.title).toContain("Search dishes");
  expect(metadata.description).toContain("rankings");
});

const props = { params: Promise.resolve({ canonicalDishSlug: dish.id }) };

it("names the selected dish in ranking metadata and offers guests an area choice", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(() => Promise.resolve(Response.json({ dishes: [dish] })))
  );
  const page = await generateMetadata(props);
  expect(page.title).toContain(dish.name);
  expect(page.description).toContain(dish.name);
  const html = renderToStaticMarkup(await DishRankingsPage(props));
  expect(html).toContain("Choose an area");
  expect(html).toContain(dish.name);
});

it("keeps missing or unverified dishes out of search-engine results", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(Response.json({ dishes: [{ ...dish, verificationState: "unverified" }] }))
  );
  const page = await generateMetadata(props);
  expect(page.title).not.toContain(dish.name);
  expect(page).toMatchObject({ robots: { index: false } });
});

it("does not de-index a public dish on a temporary outage and offers a retry path", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  expect(await generateMetadata(props)).not.toMatchObject({ robots: { index: false } });
  const html = renderToStaticMarkup(await DishRankingsPage(props));
  expect(html).toContain("Dish search is unavailable");
  expect(html).toContain('href="/dishes"');
});

it("shows the first ten results from one filtered ranking in absolute rank order", () => {
  const point = { latitude: 40, longitude: -75 };
  const ranked = Array.from({ length: 11 }, (_, index) => ({
    restaurantDishId: dish.id,
    locationId: String(index),
    point,
    name: "Tonkotsu ramen",
    restaurant: "Noodle House",
    location: "Market " + String(index + 1),
    rank: index + 1,
    count: 6,
    miles: 1,
    average: 4
  }));
  const html = renderToStaticMarkup(
    createElement(RankingResults, {
      input: { canonicalDishId: dish.id, area: { point, miles: 5 }, menuItem: "Tonkotsu" },
      result: {
        status: "results",
        label: "Within 5 miles",
        origin: point,
        incomplete: false,
        ranked,
        unranked: []
      },
      pending: false,
      search: () => Promise.reject(new Error("Paging must reuse the current results"))
    })
  );
  expect(html.match(/<article/g)).toHaveLength(10);
  expect(html).toMatch(/Food Quality #1 ·.*Food Quality #10 ·/);
  expect(html).not.toContain("Market 11");
  expect(html).toContain("Next page");
  expect(html).toContain('value="Tonkotsu"');
  expect(html).toContain('value="5" selected');
});
