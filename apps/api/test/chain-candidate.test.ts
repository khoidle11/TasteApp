import { expect, it } from "vitest";
import { isChainCandidate } from "../src/chain-candidate.js";

const origin = { id: "first", verificationState: "verified", latitude: 0, longitude: 0 };
function east(miles: number) {
  return { ...origin, id: "second", longitude: (miles / 3958.8) * (180 / Math.PI) };
}

it("flags any distinct pair at or within 50 miles without rounding", () => {
  const far = { ...east(200), id: "third" };
  expect(isChainCandidate([far, origin, east(49.999)])).toBe(true);
  expect(isChainCandidate([origin, east(50)])).toBe(true);
  expect(isChainCandidate([origin, east(50.001)])).toBe(false);
});

it("ignores repeated, hidden and ungeocoded Locations", () => {
  expect(isChainCandidate([origin, origin])).toBe(false);
  expect(isChainCandidate([origin, { ...east(4), verificationState: "unverified" }])).toBe(false);
  expect(isChainCandidate([origin, { ...east(4), latitude: null }])).toBe(false);
});
