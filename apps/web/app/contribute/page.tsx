import { auth } from "@clerk/nextjs/server";
import { MenuItemContributionForm } from "../../src/menu-item-form";
import { MvpExperiencePage } from "../../src/mvp-experience";
export const dynamic = "force-dynamic";
export default async function ContributePage({
  searchParams
}: {
  searchParams: Promise<{ restaurant?: string; name?: string; location?: string; dish?: string }>;
}) {
  const { userId } = await auth();
  const context = await searchParams;
  return (
    <MvpExperiencePage
      page="contribute"
      signedIn={Boolean(userId)}
      contributionForm={
        <MenuItemContributionForm
          restaurantHandle={context.restaurant}
          restaurantName={context.name}
          locationName={context.location}
          dishName={context.dish}
        />
      }
    />
  );
}
