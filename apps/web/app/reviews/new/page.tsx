import { auth } from "@clerk/nextjs/server";
import { DishReviewTargetSchema } from "@tasteapp/contracts";
import Link from "next/link";
import { MvpExperiencePage } from "../../../src/mvp-experience";
import { ReviewWizard } from "../../../src/review-wizard";

export const dynamic = "force-dynamic";
export default async function NewReviewPage({
  searchParams
}: {
  searchParams: Promise<{ restaurantDishId?: string; locationId?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) return <MvpExperiencePage page="review" signedIn={false} />;
  const { restaurantDishId, locationId } = await searchParams;
  const target = DishReviewTargetSchema.safeParse({ restaurantDishId, locationId });
  return (
    <main className="mvp-shell">
      <header className="site-nav">
        <Link href="/" className="brand">
          TasteApp
        </Link>
        <Link href="/dishes">Search dishes</Link>
      </header>
      <div className="mvp-container">
        <ReviewWizard initialTarget={target.success ? target.data : undefined} />
      </div>
    </main>
  );
}
