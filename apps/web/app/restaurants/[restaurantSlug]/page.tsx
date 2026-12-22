import { auth } from "@clerk/nextjs/server";
import { PublicCatalogRestaurantListResponseSchema } from "@tasteapp/contracts";
import { MvpExperiencePage } from "../../../src/mvp-experience";
export const dynamic = "force-dynamic";
export default async function RestaurantPage({
  params
}: {
  params: Promise<{ restaurantSlug: string }>;
}) {
  const { restaurantSlug } = await params;
  const { userId } = await auth();
  let restaurant;
  try {
    const response = await fetch(
      `${process.env.TASTEAPP_API_URL ?? "http://127.0.0.1:4000"}/v1/catalog/restaurants`,
      { cache: "no-store", signal: AbortSignal.timeout(5000) }
    );
    if (response.ok) {
      const catalog = PublicCatalogRestaurantListResponseSchema.parse(await response.json());
      restaurant = catalog.restaurants.find((item) => item.urlHandle === restaurantSlug);
    }
  } catch {
    /* Preview remains available when catalog service is unavailable. */
  }
  return (
    <MvpExperiencePage
      page="restaurant"
      restaurantHandle={restaurantSlug}
      restaurantContext={restaurant}
      signedIn={Boolean(userId)}
    />
  );
}
