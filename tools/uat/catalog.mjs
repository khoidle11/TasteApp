import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { PrismaClient } from "@prisma/client";
import { handleRequest } from "../../apps/api/dist/http.js";

assert.match(
  process.env.DATABASE_URL ?? "",
  /^postgresql:\/\/tasteapp_test:[a-f0-9]{48}@127\.0\.0\.1:\d+\/tasteapp_test\?schema=public$/
);
const db = new PrismaClient();
const server = createServer(handleRequest);
try {
  for (const [handle, restaurant, location] of [
    ["test-noodles", "verified", "verified"],
    ["test-hidden", "unverified", "verified"],
    ["test-pending", "verified", "unverified"]
  ]) {
    await db.restaurant.create({
      data: {
        displayName: handle,
        urlHandle: handle,
        createdByKind: "SEED",
        verificationState: restaurant,
        locations: {
          create: {
            displayName: "Test kitchen",
            kind: "STANDALONE",
            createdByKind: "SEED",
            verificationState: location,
            latitude: 40,
            longitude: -75
          }
        }
      }
    });
  }
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  async function request(path, status, method = "GET") {
    const result = await fetch(base + path, { method, signal: AbortSignal.timeout(5000) });
    assert.equal(result.status, status);
    assert.match(result.headers.get("x-request-id"), /^[a-f0-9-]{36}$/);
    return result.json();
  }
  const { restaurants } = await request(
    "/v1/catalog/restaurants?searchLatitude=40&searchLongitude=-75",
    200
  );
  assert.deepEqual(
    restaurants.map((row) => row.urlHandle),
    ["test-noodles"]
  );
  assert.equal(restaurants[0].distance.miles, 0);
  await request("/v1/catalog/restaurants?searchLatitude=999&searchLongitude=0", 400);
  await request("/account/me", 401);
  await request("/v1/catalog/submissions", 401, "POST");
  console.log(
    "Catalog UAT passed. Verified visibility, distance, invalid coordinates and guest access."
  );
} finally {
  server.close();
  await db.$disconnect();
}
