export type AreaPoint = { latitude: number; longitude: number };
export type GeographicArea = {
  id: string;
  label: string;
  kind: "zip" | "city" | "county" | "state";
  center: AreaPoint | null;
};
export type AreaProvider = {
  id: string;
  resolve(
    input: { query: string } | { candidateId: string }
  ): Promise<
    | { status: "resolved"; area: GeographicArea }
    | { status: "invalid" | "unsupported" }
    | { status: "ambiguous"; candidates: { id: string; label: string }[] }
    | { status: "unavailable" }
  >;
};
export async function resolveArea(
  input: { query: string } | { candidateId: string; providerId: string },
  provider: AreaProvider,
  adjustedOrigin?: AreaPoint
) {
  if (
    !("query" in input ? input.query.trim() : input.candidateId.trim()) ||
    ("candidateId" in input && input.providerId !== provider.id) ||
    (adjustedOrigin && !validPoint(adjustedOrigin))
  )
    return { status: "invalid" as const };
  try {
    const result = await provider.resolve(
      "query" in input ? { query: input.query.trim() } : { candidateId: input.candidateId.trim() }
    );
    if (result.status === "resolved" && result.area.center && !validPoint(result.area.center))
      return { status: "unavailable" as const };
    return result.status === "resolved"
      ? { ...result, providerId: provider.id, searchLocation: adjustedOrigin ?? result.area.center }
      : result.status === "ambiguous"
        ? { ...result, providerId: provider.id }
        : result;
  } catch {
    return { status: "unavailable" as const };
  }
}

export async function areaMembership(
  area: { providerId: string; areaId: string },
  point: AreaPoint | null,
  provider: {
    id: string;
    contains(areaId: string, point: AreaPoint): Promise<"inside" | "outside" | "unknown">;
  }
): Promise<"inside" | "outside" | "unknown" | "unavailable"> {
  if (area.providerId !== provider.id) return "unavailable";
  if (!point || !validPoint(point)) return "unknown";
  try {
    return await provider.contains(area.areaId, point);
  } catch {
    return "unavailable";
  }
}

function validPoint(point: AreaPoint): boolean {
  return (
    Number.isFinite(point.latitude) &&
    point.latitude >= -90 &&
    point.latitude <= 90 &&
    Number.isFinite(point.longitude) &&
    point.longitude >= -180 &&
    point.longitude <= 180
  );
}

export function resolveDeviceArea(
  input: { status: "granted"; point: AreaPoint } | { status: "denied" | "unavailable" }
) {
  if (input.status !== "granted") return { status: "fallback" as const, reason: input.status };
  if (!validPoint(input.point))
    return { status: "fallback" as const, reason: "unavailable" as const };
  return {
    status: "resolved" as const,
    area: { kind: "radius" as const, miles: 10, center: input.point },
    searchLocation: input.point
  };
}
