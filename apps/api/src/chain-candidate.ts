import { exactMiles } from "./location-discovery.js";

export type Site = {
  id: string;
  verificationState: string;
  latitude: number | null;
  longitude: number | null;
};

export function isChainCandidate(locations: Site[]): boolean {
  const points: { id: string; latitude: number; longitude: number }[] = [];
  for (const { id, verificationState, latitude, longitude } of locations) {
    if (verificationState !== "verified" || latitude === null || longitude === null) continue;
    const point = { id, latitude, longitude };
    if (points.some((other) => other.id !== id && exactMiles(other, point) <= 50)) return true;
    points.push(point);
  }
  return false;
}
