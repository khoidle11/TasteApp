import { auth } from "@clerk/nextjs/server";

import { MvpExperiencePage } from "../../../../src/mvp-experience";

export const dynamic = "force-dynamic";

export default async function DishRankingsPage() {
  const { userId } = await auth();

  return <MvpExperiencePage page="ranking" signedIn={Boolean(userId)} />;
}
