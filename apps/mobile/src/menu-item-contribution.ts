import { menuItemContributionClient } from "@tasteapp/contracts";

export function createMobileMenuItemClient(
  apiUrl: string | undefined,
  getToken: (() => Promise<string | null>) | undefined,
  fetchRequest: typeof fetch = fetch
) {
  return menuItemContributionClient(async (path, body) => {
    if (!apiUrl) throw new Error("TasteApp API URL is not configured.");
    const token = await getToken?.();
    if (!token) throw new Error("Sign in before contributing.");
    const response = await fetchRequest(`${apiUrl.replace(/\/$/, "")}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    if (!response.ok) throw new Error("Catalog request failed.");
    return response.json() as Promise<unknown>;
  });
}
