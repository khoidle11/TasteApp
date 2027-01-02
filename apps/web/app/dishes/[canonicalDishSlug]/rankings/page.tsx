import { auth } from "@clerk/nextjs/server";
import { SiteNav } from "../../../../src/mvp-experience";
import { publicDishes } from "../../../../src/public-dishes";
import { DishRankings } from "../../../../src/dish-rankings";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function DishRankingsPage({
  params
}: {
  params: Promise<{ canonicalDishSlug: string }>;
}) {
  const { canonicalDishSlug } = await params;
  const { userId } = await auth();
  const dishes = await publicDishes(canonicalDishSlug, true);
  const dish = dishes?.find((dish) => dish.id === canonicalDishSlug);
  return (
    <main className="mvp-shell">
      <SiteNav signedIn={Boolean(userId)} />
      <div className="mvp-container">
        {dish ? (
          <DishRankings
            dish={dish}
            key={dish.id}
            missingPlaceEnabled={process.env.TASTEAPP_MISSING_PLACE_ENABLED === "true"}
          />
        ) : (
          <section className="page-section">
            <p>
              {dishes
                ? "Choose a dish from search to see rankings."
                : "Dish search is unavailable. Try again shortly."}
            </p>
            <Link href="/dishes">Search dishes</Link>
          </section>
        )}
      </div>
    </main>
  );
}
