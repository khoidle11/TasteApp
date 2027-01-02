import { cache } from "react";
import { auth } from "@clerk/nextjs/server";
import { SiteNav } from "../../../../src/mvp-experience";
import { publicDishes } from "../../../../src/public-dishes";
import { DishRankings } from "../../../../src/dish-rankings";
import Link from "next/link";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ canonicalDishSlug: string }> };

const lookupDish = cache(async (id: string) => {
  const dishes = await publicDishes(id, true);
  return dishes === null ? null : dishes.find((dish) => dish.id === id);
});

export async function generateMetadata({ params }: Props) {
  const dish = await lookupDish((await params).canonicalDishSlug);
  if (!dish)
    return {
      title: "Dish rankings | TasteApp",
      robots: dish === null ? undefined : { index: false }
    };
  return {
    title: dish.name + " rankings | TasteApp",
    description:
      "Compare " + dish.name + " by Food Quality, review count and distance in your area."
  };
}

export default async function DishRankingsPage({ params }: Props) {
  const { userId } = await auth();
  const dish = await lookupDish((await params).canonicalDishSlug);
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
              {dish !== null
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
