import { afterEach, expect, it, vi } from "vitest";
import { resolveReviewTarget, submitReview } from "../app/reviews/new/actions";

const state = vi.hoisted((): { token: string | null } => ({ token: "fixture-token" }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: () => Promise.resolve({ getToken: () => Promise.resolve(state.token) })
}));
const id = "00000000-0000-4000-8000-000000000001";
const target = { restaurantDishId: id, locationId: id };
const details = {
  ...target,
  name: "Classic Tonkotsu",
  restaurant: "Ramen House",
  location: "Downtown",
  locations: [{ id, name: "Downtown" }]
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  state.token = "fixture-token";
});
it("resolves the selected serving Location and posts all five ratings with the same draft identifier", async () => {
  const input = {
    ...target,
    submissionId: id,
    taste: 5,
    value: 4,
    portion: 3,
    ingredientQuality: 5,
    temperature: 4,
    note: "Rich broth"
  };
  const review = {
    ...input,
    id,
    authorName: "Diner",
    createdAt: "2026-12-01T12:00:00.000Z",
    updatedAt: "2026-12-01T12:00:00.000Z"
  };
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(JSON.stringify({ target: details })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ review }), { status: 201 }));
  vi.stubGlobal("fetch", request);
  vi.stubEnv("TASTEAPP_API_URL", "https://api.example.test");
  expect(await resolveReviewTarget(target)).toEqual(details);
  expect(await submitReview(input)).toMatchObject(target);
  expect(request.mock.calls[1]?.[1]).toMatchObject({
    method: "POST",
    headers: { authorization: "Bearer fixture-token" },
    body: JSON.stringify(input)
  });
  state.token = null;
  await expect(submitReview(input)).rejects.toThrow("Sign in");
  expect(request).toHaveBeenCalledTimes(2);
});

it("reports a conflicting retry separately from a saved review", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 409 }))
  );
  expect(
    await submitReview({
      ...target,
      submissionId: id,
      taste: 5,
      value: 4,
      portion: 3,
      temperature: 4,
      ingredientQuality: 5
    })
  ).toBeNull();
});
