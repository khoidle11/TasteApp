import { expect, it } from "vitest";
import { MissingPlaceInputSchema } from "../src/missing-place-suggestion.js";

it.each([
  "https://www.google.com/maps/place/Noodles",
  "https://google.com/maps?q=noodles",
  "https://maps.app.goo.gl/example"
])("accepts Maps links such as %s", (googleMapsUrl) => {
  const input = { name: "Noodles", googleMapsUrl, websiteUrl: "https://example.com" };
  expect(MissingPlaceInputSchema.parse(input)).toEqual(input);
});

it.each(["", "not a URL", "https://google.com/mapshop"])(
  "rejects invalid Maps links such as %s without throwing",
  (googleMapsUrl) => {
    expect(MissingPlaceInputSchema.safeParse({ name: "Noodles", googleMapsUrl }).success).toBe(
      false
    );
  }
);
