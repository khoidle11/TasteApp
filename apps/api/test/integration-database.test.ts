import { expect, it } from "vitest";
import { integrationEnabled } from "./integration-database.js";

it("refuses accidental integration writes outside the local test database", () => {
  const enabled = (url?: string) =>
    integrationEnabled({ DATABASE_URL: url, TASTEAPP_RUN_DB_INTEGRATION_TESTS: "1" });
  expect(integrationEnabled({})).toBe(false);
  expect(enabled("postgresql://127.0.0.1:12345/tasteapp_test?schema=public")).toBe(true);
  for (const url of [
    undefined,
    "postgres://localhost/tasteapp_dev",
    "postgres://remote.example/tasteapp_test",
    "postgres://localhost/tasteapp_test?host=remote.example"
  ]) {
    expect(() => enabled(url)).toThrow();
  }
});
