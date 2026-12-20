import { expect, it } from "vitest";
import { routeRequest } from "../src/http.js";

it("requires sign-in to create a Menu Item", async () => {
  const response = await routeRequest("POST", "/v1/catalog/menu-items", { body: {} });
  expect(response.statusCode).toBe(401);
});

it("requires sign-in to suggest Menu Items or submit Location facts", async () => {
  expect((await routeRequest("GET", "/v1/catalog/menu-items/suggestions?q=ramen")).statusCode).toBe(
    401
  );
  expect(
    (
      await routeRequest(
        "POST",
        "/v1/catalog/menu-items/00000000-0000-4000-8000-000000000001/locations"
      )
    ).statusCode
  ).toBe(401);
});
