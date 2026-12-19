import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";

import { config } from "../proxy";

describe("Clerk middleware route matching", () => {
  it.each([
    "/",
    "/dishes?q=ramen",
    "/account",
    "/api/private",
    "/api/private.js",
    "/trpc/account",
    "/trpc/account.css",
    "/__clerk/client",
    "/__clerk/client.js"
  ])("runs on %s", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
  });

  it.each(["/_next/static/chunk.js", "/images/ramen.webp", "/styles/site.css", "/favicon.ico"])(
    "skips static asset %s",
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    }
  );
});
