import { describe, expect, it } from "vitest";
import { routeRequest } from "../src/http.js";
import { InMemoryTasteAppUserRepository } from "../src/identity.js";
import type { CanonicalDishRepository } from "../src/canonical-dish.js";

const auth = {
  provider: "clerk" as const,
  providerSubject: "first",
  displayName: null,
  email: null
};

describe("Canonical Dish contributions", () => {
  it("requires sign-in and validates names", async () => {
    expect((await routeRequest("POST", "/v1/catalog/canonical-dishes")).statusCode).toBe(401);
    const repository: CanonicalDishRepository = {
      create: () => {
        throw new Error("unexpected");
      },
      search: () => Promise.resolve([])
    };
    expect(
      (
        await routeRequest("POST", "/v1/catalog/canonical-dishes", {
          authContext: auth,
          accountRepository: new InMemoryTasteAppUserRepository(),
          canonicalDishRepository: repository,
          body: { name: " " }
        })
      ).statusCode
    ).toBe(400);
  });
});

it("returns suggestions only to signed-in contributors", async () => {
  const path = "/v1/catalog/canonical-dishes/suggestions?q=ramen";
  expect((await routeRequest("GET", path)).statusCode).toBe(401);
  const suggestions = [{ id: "example", name: "Ramen", verificationState: "verified" as const }];
  const repository: CanonicalDishRepository = {
    create: () => {
      throw new Error("unexpected");
    },
    search: () => Promise.resolve(suggestions)
  };
  const result = await routeRequest("GET", path, {
    authContext: auth,
    accountRepository: new InMemoryTasteAppUserRepository(),
    canonicalDishRepository: repository
  });
  expect(result).toEqual({ body: { suggestions }, statusCode: 200 });
});
