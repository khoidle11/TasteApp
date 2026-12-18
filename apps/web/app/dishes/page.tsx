import Link from "next/link";
import { auth } from "@clerk/nextjs/server";

import { MvpExperiencePage } from "../../src/mvp-experience";

export const dynamic = "force-dynamic";

export default async function DishesPage() {
  const { userId } = await auth();

  return (
    <>
      <MvpExperiencePage page="search" signedIn={Boolean(userId)} />
      {process.env.TASTEAPP_MISSING_PLACE_ENABLED === "true" && (
        <p>
          <Link href="/suggest-place">Can’t find a place? Suggest it for review.</Link>
        </p>
      )}
    </>
  );
}
