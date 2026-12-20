import { auth } from "@clerk/nextjs/server";

import { MenuItemContributionForm } from "../../src/menu-item-form";

import { MvpExperiencePage } from "../../src/mvp-experience";

export const dynamic = "force-dynamic";

export default async function ContributePage() {
  const { userId } = await auth();

  return (
    <MvpExperiencePage
      page="contribute"
      signedIn={Boolean(userId)}
      contributionForm={<MenuItemContributionForm />}
    />
  );
}
