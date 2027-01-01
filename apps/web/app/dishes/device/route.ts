import { DeviceAreaInputSchema, DeviceAreaResponseSchema } from "@tasteapp/contracts";
async function resolveArea(input: unknown) {
  const parsed = DeviceAreaInputSchema.safeParse(input);
  if (!parsed.success) return null;
  try {
    const response = await fetch(
      `${process.env.TASTEAPP_API_URL ?? "http://127.0.0.1:4000"}/v1/discovery/device-area`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5000)
      }
    );
    if (!response.ok) return null;
    const result = DeviceAreaResponseSchema.parse(await response.json());
    return result.status === "resolved" && parsed.data.status === "granted"
      ? { miles: result.area.miles }
      : null;
  } catch {
    return null;
  }
}
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (
    process.env.NODE_ENV === "production" ||
    new URL(request.url).search ||
    request.headers.get("content-type") !== "application/json"
  )
    return Response.json(null, { headers, status: 404 });
  const area = await resolveArea(await request.json().catch(() => null));
  return Response.json(area, { headers, status: area ? 200 : 400 });
}
