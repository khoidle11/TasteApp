import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";

import { findDemoCard, MvpExperiencePage } from "../../../src/mvp-experience";

export const dynamic = "force-dynamic";

export default async function RestaurantDishDetailPage({
  params
}: {
  params: Promise<{ restaurantDishId: string }>;
}) {
  const { restaurantDishId } = await params;
  const card = findDemoCard(restaurantDishId);
  if (!card) notFound();
  const { userId } = await auth();

  return <MvpExperiencePage page="detail" detailCard={card} signedIn={Boolean(userId)} />;
}
