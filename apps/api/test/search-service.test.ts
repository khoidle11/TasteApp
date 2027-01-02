import { expect, it } from "vitest";
import { routeRequest } from "../src/http.js";

const path = "/v1/discovery/dishes";
const ramen = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Tonkotsu ramen",
  verificationState: "verified" as const
};
const hidden = { ...ramen, verificationState: "unverified" as const };

it("lets a guest search by name through the public search provider and only exposes verified dishes", async () => {
  const options = {
    searchService: {
      search: (name: string) => Promise.resolve(name === "ramen" ? [ramen, hidden] : []),
      findPublic: () => Promise.resolve([])
    },
    canonicalDishRepository: {
      search: () => Promise.resolve([]),
      create: () => Promise.reject(new Error("Unexpected creation"))
    }
  };
  expect(await routeRequest("GET", path + "?q=%20ramen%20", options)).toEqual({
    statusCode: 200,
    body: { dishes: [ramen] }
  });
});

it("looks up only the selected public dish by ID without turning a private or unrelated match into a page", async () => {
  const other = { ...ramen, id: "00000000-0000-4000-8000-000000000002" };
  const options = {
    searchService: {
      search: () => Promise.resolve([]),
      findPublic: (id: string) => Promise.resolve(id === ramen.id ? [ramen, other] : [hidden])
    }
  };
  expect(await routeRequest("GET", path + "?id=" + ramen.id, options)).toEqual({
    statusCode: 200,
    body: { dishes: [ramen] }
  });
  expect(await routeRequest("GET", path + "?id=" + other.id, options)).toEqual({
    statusCode: 200,
    body: { dishes: [] }
  });
  expect(await routeRequest("GET", path + "?id=invalid", options)).toEqual({
    statusCode: 200,
    body: { dishes: [] }
  });
});

it.each(["", "   ", "x".repeat(121)])(
  "rejects invalid search names before lookup",
  async (query) => {
    expect(await routeRequest("GET", path + "?q=" + encodeURIComponent(query))).toMatchObject({
      statusCode: 400
    });
  }
);
