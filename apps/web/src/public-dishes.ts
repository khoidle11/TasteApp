import { CanonicalDishSchema } from "@tasteapp/contracts";

export async function publicDishes(query: string, byId = false) {
  if (!query.trim() || query.length > 120) return [];
  try {
    const url = new URL(
      "/v1/discovery/dishes",
      process.env.TASTEAPP_API_URL ?? "http://127.0.0.1:4000"
    );
    url.searchParams.set(byId ? "id" : "q", query);
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { dishes: unknown };
    return CanonicalDishSchema.array()
      .parse(body.dishes)
      .filter((dish) => dish.verificationState === "verified");
  } catch {
    return null;
  }
}
