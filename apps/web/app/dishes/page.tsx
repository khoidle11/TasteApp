import { auth } from "@clerk/nextjs/server";

import { SiteNav } from "../../src/mvp-experience";
import { publicDishes } from "../../src/public-dishes";
import { SearchField } from "../../src/search-controls";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function DishesPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { userId } = await auth();
  const { q } = await searchParams;
  const query = Array.isArray(q) ? q[0] : q;
  const dishes = await publicDishes(query ?? "");
  return (
    <main className="mvp-shell">
      <SiteNav signedIn={Boolean(userId)} />
      <section className="mvp-container page-section stack-list">
        <h1>Search dishes</h1>
        <form action="/dishes" method="get" className="filter-row">
          <SearchField name="q" value={query} />
          <button className="button button-primary" type="submit">
            Search
          </button>
        </form>
        {dishes === null ? (
          <p>Dish search is unavailable. Try again shortly.</p>
        ) : dishes.length ? (
          dishes.map((dish) => (
            <Link
              key={dish.id}
              className="button button-secondary"
              href={"/dishes/" + dish.id + "/rankings"}
            >
              {dish.name}
            </Link>
          ))
        ) : query?.trim() ? (
          <div>
            <p>No dishes found. Try a different name.</p>
            {process.env.TASTEAPP_MISSING_PLACE_ENABLED === "true" && (
              <Link href="/suggest-place">Suggest a missing place for review</Link>
            )}
          </div>
        ) : null}
      </section>
    </main>
  );
}

export const metadata = {
  title: "Search dishes | TasteApp",
  description: "Find a dish by name and compare local rankings, review counts and distances."
};
