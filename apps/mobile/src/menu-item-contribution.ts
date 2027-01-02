import { menuItemContributionClient, type MenuItemTarget } from "@tasteapp/contracts";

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

export function placeOptions(restaurant: MenuItemTarget) {
  const heading = restaurant.chainCandidate
    ? `${restaurant.name} · Multiple nearby locations`
    : undefined;
  return {
    heading,
    choices: restaurant.locations.map((location) => ({
      location,
      label: [
        heading ? undefined : restaurant.name,
        location.name,
        heading ? location.address : undefined,
        location.distanceMiles === undefined ? undefined : `${location.distanceMiles.toFixed(1)} mi`
      ]
        .filter(Boolean)
        .join(" · ")
    }))
  };
}
