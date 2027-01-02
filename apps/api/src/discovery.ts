import type { RankingInput, RankingResponse } from "@tasteapp/contracts";
import {
  areaMembership,
  resolveArea,
  resolveDeviceArea,
  type AreaPoint,
  type AreaProvider
} from "./area-resolution.js";
import { exactMiles } from "./location-discovery.js";
import { initialPrior, rankCandidates, type Signals } from "./food-quality-evaluation.js";

type Entry = {
  restaurantDishId: string;
  locationId: string;
  name: string;
  restaurant: string;
  location: string;
  point: AreaPoint | null;
  reviews: Signals[];
};
export type DiscoveryRepository = {
  entries(canonicalDishId: string): Promise<Entry[]>;
};
type BoundaryProvider = AreaProvider & Parameters<typeof areaMembership>[2];

async function searchArea(input: RankingInput, provider: BoundaryProvider) {
  const { area, origin } = input;
  if ("viewport" in area) {
    const { north, south, west, east } = area.viewport;
    const crossesDateLine = west > east;
    const midpoint = (west + east) / 2 + (crossesDateLine ? 180 : 0);
    return {
      status: "ready" as const,
      label: "Map area",
      origin: {
        latitude: (north + south) / 2,
        longitude: midpoint > 180 ? midpoint - 360 : midpoint
      },
      includes: ({ latitude, longitude }: AreaPoint) => {
        const inLongitude = crossesDateLine
          ? longitude >= west || longitude <= east
          : longitude >= west && longitude <= east;
        return Promise.resolve(
          inLongitude && latitude >= south && latitude <= north
            ? ("inside" as const)
            : ("outside" as const)
        );
      }
    };
  }
  if ("point" in area) {
    const device = resolveDeviceArea({ status: "granted", point: area.point });
    if (device.status !== "resolved") return { status: "invalid" as const };
    const miles = area.miles ?? device.area.miles;
    const center = origin ?? device.searchLocation;
    return {
      status: "ready" as const,
      label: "Within " + String(miles) + " miles",
      origin: center,
      includes: (point: AreaPoint) =>
        Promise.resolve(
          exactMiles(area.point, point) <= miles ? ("inside" as const) : ("outside" as const)
        )
    };
  }
  const resolved = await resolveArea(area, provider, origin);
  if (resolved.status !== "resolved") return resolved;
  if (!resolved.searchLocation)
    return { status: "missingCenter" as const, label: resolved.area.label };
  const boundary = { providerId: resolved.providerId, areaId: resolved.area.id };
  return {
    status: "ready" as const,
    label: resolved.area.label,
    origin: resolved.searchLocation,
    includes: (point: AreaPoint) => areaMembership(boundary, point, provider)
  };
}

export async function discover(
  input: RankingInput,
  provider: BoundaryProvider,
  repository: DiscoveryRepository
): Promise<RankingResponse> {
  const area = await searchArea(input, provider);
  if (area.status !== "ready") return area;
  const entries = await repository.entries(input.canonicalDishId);
  const candidates = [];
  let incomplete = false;
  const filter = input.menuItem?.toLowerCase();
  for (const entry of entries) {
    if (filter && !entry.name.toLowerCase().includes(filter)) continue;
    if (!entry.point) {
      incomplete = true;
      continue;
    }
    const membership = await area.includes(entry.point);
    if (membership === "unavailable") return { status: "unavailable" };
    if (membership === "unknown") incomplete = true;
    if (membership !== "inside") continue;
    candidates.push({ ...entry, point: entry.point, miles: exactMiles(area.origin, entry.point) });
  }
  const ranked = rankCandidates(candidates, "taste", initialPrior, "bayesian");
  const result: Extract<RankingResponse, { status: "results" }> = {
    status: "results",
    label: area.label,
    origin: area.origin,
    ranked: [],
    unranked: [],
    incomplete
  };
  for (const {
    restaurantDishId,
    locationId,
    restaurant,
    location,
    name,
    point,
    miles,
    raw,
    rank,
    count
  } of ranked) {
    const item = { restaurantDishId, locationId, restaurant, location, name, point, miles };
    if (rank === null || raw === null) result.unranked.push(item);
    else result.ranked.push({ ...item, rank, average: raw, count });
  }
  return result;
}
