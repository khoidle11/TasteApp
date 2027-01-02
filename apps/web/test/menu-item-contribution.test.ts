import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { MvpExperiencePage } from "../src/mvp-experience";
import { MenuItemContributionForm, PlaceResults } from "../src/menu-item-form";
import { createMenuItemContribution, findRestaurants } from "../app/contribute/menu-item-actions";

const state = vi.hoisted<{ token: string | null }>(() => ({ token: "fixture-token" }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: () => Promise.resolve({ getToken: () => Promise.resolve(state.token) })
}));
const restaurantId = "00000000-0000-4000-8000-000000000001";
const canonicalDishId = "00000000-0000-4000-8000-000000000002";
const id = "00000000-0000-4000-8000-000000000003";
const restaurantDishId = "00000000-0000-4000-8000-000000000004";
const input = { restaurantId, canonicalDishId, name: "Spicy Tonkotsu" };
const item = { ...input, id, restaurantDishId, verificationState: "unverified", locations: [] };
afterEach(() => {
  state.token = "fixture-token";
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("shows live contribution controls only to signed-in visitors", () => {
  const contributionForm = createElement(MenuItemContributionForm);
  const signedOut = renderToStaticMarkup(
    createElement(MvpExperiencePage, { page: "contribute", signedIn: false, contributionForm })
  );
  expect(signedOut).toContain("Sign in before a contribution");
  expect(signedOut).not.toContain("Where did you eat?");
  const signedIn = renderToStaticMarkup(
    createElement(MvpExperiencePage, { page: "contribute", signedIn: true, contributionForm })
  );
  expect(signedIn).toContain("Where did you eat?");
  expect(signedIn).toContain("Search restaurant or location");
  expect(signedIn).not.toContain("Design preview using sample data");
});

it("sends the contributor's Clerk token to the configured backend and refuses guest writes", async () => {
  vi.stubEnv("TASTEAPP_API_URL", "https://api.example.test");
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({ restaurants: [{ id: restaurantId, name: "Ramen house", locations: [] }] })
      )
    )
    .mockResolvedValueOnce(new Response(JSON.stringify({ menuItem: item }), { status: 201 }));
  vi.stubGlobal("fetch", request);
  expect(await findRestaurants("Ramen house")).toHaveLength(1);
  expect(await createMenuItemContribution(input)).toEqual(item);
  expect(request.mock.calls[0]?.[0]).toBe(
    "https://api.example.test/v1/catalog/menu-items/targets?q=Ramen%20house"
  );
  expect(request.mock.calls[1]?.[1]).toMatchObject({
    method: "POST",
    headers: { authorization: "Bearer fixture-token" },
    body: JSON.stringify(input)
  });
  state.token = null;
  await expect(createMenuItemContribution(input)).rejects.toThrow("Sign in");
  expect(request).toHaveBeenCalledTimes(2);
});

it("uses a discreet add-dish entry on search and keeps directory edits separate", () => {
  const search = renderToStaticMarkup(
    createElement(MvpExperiencePage, { page: "search", searchQuery: "Tonkotsu ramen" })
  );
  expect(search).toContain("Something tasty missing?");
  expect(search).toContain("/contribute?dish=Tonkotsu%20ramen");
  const restaurant = renderToStaticMarkup(
    createElement(MvpExperiencePage, { page: "restaurant", restaurantHandle: "kizuki" })
  );
  expect(restaurant).toContain("restaurant=kizuki");
  expect(restaurant).toContain("/contribute/directory?");
});

it("shows one Restaurant heading with nearest-first Location choices for a Chain Candidate", () => {
  const restaurant = {
    id: restaurantId,
    name: "Ramen house",
    chainCandidate: true,
    locations: [
      { id, name: "Wharf", address: "Main St", distanceMiles: 1 },
      { id: restaurantDishId, name: "Airport", address: null, distanceMiles: 8 }
    ]
  };
  const html = renderToStaticMarkup(
    createElement(PlaceResults, {
      restaurant,
      selectedId: restaurantDishId,
      onChoose: vi.fn()
    })
  );
  expect(html.match(/Ramen house/g)).toHaveLength(1);
  expect(html).toMatch(/Multiple nearby locations.*Wharf.*Main St.*1.0 mi.*Airport.*8.0 mi/);
  expect(html).toMatch(/aria-pressed="true"[^>]*>.*Airport/);
});
