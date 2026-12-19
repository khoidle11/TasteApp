import { createServer } from "node:http";
import { once } from "node:events";
import assert from "node:assert/strict";
import { PublicCatalogRestaurantListResponseSchema } from "../../packages/contracts/dist/index.js";

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

// Disposable server-rendered client. Only the guest catalog API is real.
export async function exerciseFrontend(base) {
  const frontend = createServer(async (req, res) => {
    try {
      const params = new URL(req.url, "http://localhost").searchParams;
      const response = await fetch(base + "/v1/catalog/restaurants?" + params, {
        signal: AbortSignal.timeout(5000)
      });
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      if (response.status === 400) {
        res.statusCode = 400;
        return res.end("<p>Check your search location</p>");
      }
      if (!response.ok) throw Error("Catalog unavailable");
      const { restaurants } = PublicCatalogRestaurantListResponseSchema.parse(
        await response.json()
      );
      res.end(
        "<ul>" +
          restaurants
            .map(
              (row) =>
                "<li>" + escapeHtml(row.name) + " — " + escapeHtml(row.distance.label) + "</li>"
            )
            .join("") +
          "</ul>"
      );
    } catch {
      res.statusCode = 502;
      res.end("Catalog unavailable");
    }
  });
  try {
    frontend.listen(0, "127.0.0.1");
    await once(frontend, "listening");
    const search = (latitude) =>
      fetch(
        "http://127.0.0.1:" +
          frontend.address().port +
          "/?searchLatitude=" +
          latitude +
          "&searchLongitude=-75",
        { signal: AbortSignal.timeout(7000) }
      );
    const result = await search(40);
    assert.equal(result.status, 200);
    assert.equal(await result.text(), "<ul><li>test-noodles — ~1 mi</li></ul>");
    const invalid = await search(999);
    assert.equal(invalid.status, 400);
    assert.equal(await invalid.text(), "<p>Check your search location</p>");
  } finally {
    frontend.close();
  }
}
