"use server";
import { auth } from "@clerk/nextjs/server";
import {
  menuItemContributionClient,
  type CreateMenuItemInput,
  type MenuItemLocationInput,
  type MenuItemTargetOptions,
  type DirectoryProposalInput,
  type SubmitRestaurantWithFirstLocationInput
} from "@tasteapp/contracts";
function client() {
  return menuItemContributionClient(async (path, body) => {
    const token = await (await auth()).getToken();
    if (!token) throw new Error("Sign in before contributing.");
    const response = await fetch(
      `${process.env.TASTEAPP_API_URL ?? "http://127.0.0.1:4000"}${path}`,
      {
        method: body === undefined ? "GET" : "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000)
      }
    );
    if (!response.ok) throw new Error("Catalog request failed.");
    return response.json() as Promise<unknown>;
  });
}
export async function findRestaurants(query: string, options?: MenuItemTargetOptions) {
  return client().restaurants(query, options);
}
export async function findCanonicalDishes(query: string) {
  return client().canonicalDishes(query);
}
export async function findExistingMenuItems(restaurantId: string, name: string) {
  return client().suggestions(restaurantId, name);
}
export async function createMenuItemContribution(input: CreateMenuItemInput) {
  return client().create(input);
}
export async function submitMenuItemLocationContribution(
  itemId: string,
  input: MenuItemLocationInput
) {
  return client().submitLocation(itemId, input);
}
export async function createDishType(name: string) {
  return client().createDishType(name);
}
export async function previewAddress(address: string) {
  return client().previewAddress(address);
}
export async function submitRestaurant(input: SubmitRestaurantWithFirstLocationInput) {
  return client().submitRestaurant(input);
}
export async function submitDirectoryProposal(input: DirectoryProposalInput) {
  return client().submitDirectoryProposal(input);
}
