import { auth } from "@clerk/nextjs/server";
import { DirectoryContributionForm } from "../../../src/directory-form";
import { MvpExperiencePage } from "../../../src/mvp-experience";
export const dynamic = "force-dynamic";
export default async function DirectoryPage({
  searchParams
}: {
  searchParams: Promise<{ restaurant?: string; name?: string; location?: string }>;
}) {
  const { userId } = await auth();
  const context = await searchParams;
  return (
    <MvpExperiencePage
      page="contribute"
      signedIn={Boolean(userId)}
      contributionForm={
        <DirectoryContributionForm
          restaurantHandle={context.restaurant}
          restaurantName={context.name}
          locationName={context.location}
        />
      }
    />
  );
}
