/* eslint-disable @typescript-eslint/require-await -- Test providers return controlled asynchronous responses. */
import { describe, expect, it } from "vitest";
import {
  resolveArea,
  areaMembership,
  resolveDeviceArea,
  type AreaProvider
} from "../src/area-resolution.js";

describe("area resolution", () => {
  it("returns an authoritative area with its center as the distance origin", async () => {
    const provider: AreaProvider = {
      id: "a",
      resolve: () =>
        Promise.resolve({
          status: "resolved",
          area: {
            id: "city-1",
            label: "Austin, TX",
            kind: "city",
            center: { latitude: 30.2672, longitude: -97.7431 }
          }
        })
    };
    await expect(resolveArea({ query: " Austin " }, provider)).resolves.toEqual({
      status: "resolved",
      providerId: "a",
      area: {
        id: "city-1",
        label: "Austin, TX",
        kind: "city",
        center: { latitude: 30.2672, longitude: -97.7431 }
      },
      searchLocation: { latitude: 30.2672, longitude: -97.7431 }
    });
  });
  it("distinguishes invalid, ambiguous, and unavailable area input", async () => {
    expect(
      await resolveArea(
        { query: " " },
        {
          id: "a",
          resolve: () => {
            throw new Error("must not call");
          }
        }
      )
    ).toEqual({ status: "invalid" });
    expect(
      await resolveArea(
        { query: "Springfield" },
        {
          id: "a",
          resolve: async () => ({
            status: "ambiguous",
            candidates: [
              { id: "il", label: "Springfield, IL" },
              { id: "ma", label: "Springfield, MA" }
            ]
          })
        }
      )
    ).toEqual({
      status: "ambiguous",
      providerId: "a",
      candidates: [
        { id: "il", label: "Springfield, IL" },
        { id: "ma", label: "Springfield, MA" }
      ]
    });
    expect(
      await resolveArea(
        { query: "Austin" },
        {
          id: "a",
          resolve: async () => {
            throw new Error("offline");
          }
        }
      )
    ).toEqual({ status: "unavailable" });
    expect(
      await resolveArea(
        { query: "unknown" },
        { id: "a", resolve: async () => ({ status: "invalid" }) }
      )
    ).toEqual({
      status: "invalid"
    });
  });
  it("uses authoritative membership and preserves unknown coverage", async () => {
    const provider = {
      id: "a",
      contains: async (_id: string, point: { latitude: number; longitude: number }) =>
        point.latitude === 1 ? ("inside" as const) : ("unknown" as const)
    };
    expect(
      await areaMembership(
        { providerId: "a", areaId: "city-1" },
        { latitude: 1, longitude: 1 },
        provider
      )
    ).toBe("inside");
    expect(
      await areaMembership(
        { providerId: "a", areaId: "city-1" },
        { latitude: 2, longitude: 2 },
        provider
      )
    ).toBe("unknown");
    expect(await areaMembership({ providerId: "a", areaId: "city-1" }, null, provider)).toBe(
      "unknown"
    );
    expect(
      await areaMembership(
        { providerId: "a", areaId: "city-1" },
        { latitude: 1, longitude: 1 },
        {
          id: "a",
          contains: async () => {
            throw new Error("offline");
          }
        }
      )
    ).toBe("unavailable");
  });
  it("reports a missing center without fabricating a distance origin", async () => {
    expect(
      await resolveArea(
        { query: "Texas" },
        {
          id: "a",
          resolve: async () => ({
            status: "resolved",
            area: { id: "tx", label: "Texas", kind: "state", center: null }
          })
        }
      )
    ).toEqual({
      status: "resolved",
      providerId: "a",
      area: { id: "tx", label: "Texas", kind: "state", center: null },
      searchLocation: null
    });
  });
  it("allows an adjusted distance origin without changing the selected area", async () => {
    const area = {
      id: "zip-1",
      label: "78701",
      kind: "zip" as const,
      center: { latitude: 30, longitude: -97 }
    };
    expect(
      await resolveArea(
        { query: "78701" },
        { id: "a", resolve: async () => ({ status: "resolved", area }) },
        { latitude: 31, longitude: -98 }
      )
    ).toEqual({
      status: "resolved",
      providerId: "a",
      area,
      searchLocation: { latitude: 31, longitude: -98 }
    });
  });
  it("rejects invalid coordinates instead of forwarding them", async () => {
    expect(
      await resolveArea(
        { query: "Austin" },
        {
          id: "a",
          resolve: async () => ({
            status: "resolved",
            area: { id: "a", label: "Austin", kind: "city", center: { latitude: 91, longitude: 0 } }
          })
        }
      )
    ).toEqual({ status: "unavailable" });
    expect(
      await resolveArea(
        { query: "Austin" },
        { id: "a", resolve: async () => ({ status: "invalid" }) },
        { latitude: NaN, longitude: 0 }
      )
    ).toEqual({ status: "invalid" });
    expect(
      await areaMembership(
        { providerId: "a", areaId: "a" },
        { latitude: 0, longitude: 181 },
        { id: "a", contains: async () => "inside" }
      )
    ).toBe("unknown");
  });
  it("lets a caller select an unambiguous provider-scoped candidate", async () => {
    const provider = {
      id: "provider-a",
      resolve: async (input: { query: string } | { candidateId: string }) =>
        "candidateId" in input
          ? {
              status: "resolved" as const,
              area: {
                id: input.candidateId,
                label: "Springfield",
                kind: "city" as const,
                center: null
              }
            }
          : {
              status: "ambiguous" as const,
              candidates: [
                { id: "il", label: "Springfield, IL" },
                { id: "ma", label: "Springfield, MA" }
              ]
            }
    };
    expect(
      await resolveArea({ candidateId: "il", providerId: "provider-a" }, provider)
    ).toMatchObject({
      status: "resolved",
      area: { id: "il" }
    });
  });
  it("does not ask another provider to interpret an area identity", async () => {
    expect(
      await areaMembership(
        { providerId: "a", areaId: "1" },
        { latitude: 1, longitude: 1 },
        { id: "b", contains: async () => "inside" }
      )
    ).toBe("unavailable");
  });
  it("rejects an ambiguous selection from a different provider", async () => {
    const original = {
      id: "original",
      resolve: async () => ({
        status: "ambiguous" as const,
        candidates: [{ id: "same", label: "Original city" }]
      })
    };
    const other = {
      id: "other",
      resolve: async () => ({
        status: "resolved" as const,
        area: { id: "same", label: "Wrong city", kind: "city" as const, center: null }
      })
    };
    const result = await resolveArea({ query: "city" }, original);
    expect(result).toEqual({
      status: "ambiguous",
      providerId: "original",
      candidates: [{ id: "same", label: "Original city" }]
    });
    if (result.status !== "ambiguous") throw new Error("expected candidates");
    expect(
      await resolveArea(
        { candidateId: result.candidates[0]?.id ?? "", providerId: result.providerId },
        other
      )
    ).toEqual({ status: "invalid" });
  });
  it("uses a granted device point as a ten-mile area and distance origin", () => {
    expect(
      resolveDeviceArea({ status: "granted", point: { latitude: 30, longitude: -97 } })
    ).toEqual({
      status: "resolved",
      area: { kind: "radius", miles: 10, center: { latitude: 30, longitude: -97 } },
      searchLocation: { latitude: 30, longitude: -97 }
    });
  });
  it("offers typed fallback when device permission is denied or unavailable and rejects invalid coordinates", () => {
    expect(resolveDeviceArea({ status: "denied" })).toEqual({
      status: "fallback",
      reason: "denied"
    });
    expect(resolveDeviceArea({ status: "unavailable" })).toEqual({
      status: "fallback",
      reason: "unavailable"
    });
    expect(resolveDeviceArea({ status: "granted", point: { latitude: 91, longitude: 0 } })).toEqual(
      { status: "fallback", reason: "unavailable" }
    );
  });
});
