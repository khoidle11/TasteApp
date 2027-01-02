import {
  CanonicalDishSchema,
  CanonicalDishInputSchema,
  RankingInputSchema,
  RankingResponseSchema,
  type RankingInput,
  type RankingResponse
} from "@tasteapp/contracts";

async function request(
  api: string | undefined,
  path: string,
  send: typeof fetch,
  body?: string
): Promise<unknown> {
  if (!api) throw new Error("Missing API URL");
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, 15000);
  try {
    const response = await send(api.replace(/\/$/, "") + "/v1/discovery/" + path, {
      signal: controller.signal,
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      ...(body ? { method: "POST", headers: { "content-type": "application/json" }, body } : {})
    });
    if (!response.ok) throw new Error("Discovery unavailable");
    return (await response.json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

export async function searchDishes(api: string | undefined, query: string, send = fetch) {
  const { name } = CanonicalDishInputSchema.parse({ name: query });
  const body = (await request(api, "dishes?q=" + encodeURIComponent(name), send)) as {
    dishes: unknown;
  };
  return CanonicalDishSchema.array()
    .parse(body.dishes)
    .filter((dish) => dish.verificationState === "verified");
}

export async function loadRankings(api: string | undefined, input: RankingInput, send = fetch) {
  const body = JSON.stringify(RankingInputSchema.parse(input));
  return RankingResponseSchema.parse(await request(api, "rankings", send, body));
}

type Results = Extract<RankingResponse, { status: "results" }>;
export function rankingRows(result: Results, convenience = false) {
  const ranked = convenience ? [...result.ranked].sort((a, b) => a.miles - b.miles) : result.ranked;
  return [
    ...ranked.map((item, index) => ({
      distance: convenience
        ? `Convenience #${String(index + 1)} · ${item.miles.toFixed(1)} mi`
        : `About ${item.miles.toFixed(1)} mi`,
      item,
      quality: `Food Quality #${String(item.rank)} · ${item.average.toFixed(1)} / 5 · ${String(item.count)} ${item.count === 1 ? "review" : "reviews"}`,
      badge: item.emerging ? "Emerging" : null
    })),
    ...result.unranked.map((item) => ({
      item,
      distance: `About ${item.miles.toFixed(1)} mi`,
      quality: "Not yet ranked",
      badge: null
    }))
  ];
}
