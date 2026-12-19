import { auth } from "@clerk/nextjs/server";

import { MvpExperiencePage } from "../../src/mvp-experience";

export const dynamic = "force-dynamic";

export default async function DishesPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { userId } = await auth();
  const { q } = await searchParams;
  const query = Array.isArray(q) ? q[0] : q;
  return (
    <MvpExperiencePage
      page="search"
      signedIn={Boolean(userId)}
      searchQuery={query}
      missingPlaceEnabled={process.env.TASTEAPP_MISSING_PLACE_ENABLED === "true"}
    />
  );
}
