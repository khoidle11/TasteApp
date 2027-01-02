import { RankingInputSchema, RankingResponseSchema } from "@tasteapp/contracts";

export async function POST(request: Request) {
  const headers = { "cache-control": "no-store" };
  const input = RankingInputSchema.safeParse(await request.json().catch(() => null));
  if (
    !input.success ||
    new URL(request.url).search ||
    request.headers.get("content-type") !== "application/json"
  )
    return Response.json({ status: "invalid" }, { status: 400, headers });
  try {
    const response = await fetch(
      new URL("/v1/discovery/rankings", process.env.TASTEAPP_API_URL ?? "http://127.0.0.1:4000"),
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input.data),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(12000)
      }
    );
    if (
      response.status === 400 &&
      RankingResponseSchema.parse(await response.json()).status === "invalid"
    )
      return Response.json({ status: "invalid" }, { status: 400, headers });
    if (response.ok)
      return Response.json(RankingResponseSchema.parse(await response.json()), { headers });
  } catch {
    // Keep upstream errors and request details out of the response.
  }
  return Response.json({ status: "unavailable" }, { status: 503, headers });
}
