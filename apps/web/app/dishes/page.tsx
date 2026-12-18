import { auth } from "@clerk/nextjs/server";

import { MvpExperiencePage } from "../../src/mvp-experience";

export const dynamic = "force-dynamic";

export default async function DishesPage() {
  const { userId } = await auth();

  return <MvpExperiencePage page="search" signedIn={Boolean(userId)} />;
}
