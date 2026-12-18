export function integrationEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.TASTEAPP_RUN_DB_INTEGRATION_TESTS !== "1") return false;
  const url = new URL(env.DATABASE_URL ?? "file:///missing");
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.pathname !== "/tasteapp_test" ||
    (url.search && url.search !== "?schema=public")
  ) {
    throw new Error("Integration tests require local tasteapp_test. Run pnpm uat.");
  }
  return true;
}
