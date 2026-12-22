-- CreateTable
CREATE TABLE "restaurant_dish_location_proposals" (
    "restaurantDishId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "contributorId" UUID NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "priceMinMinor" INTEGER,
    "priceMaxMinor" INTEGER,
    "currency" TEXT,
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "restaurant_dish_location_proposals_pkey" PRIMARY KEY ("restaurantDishId","locationId","contributorId")
);

-- CreateIndex
CREATE INDEX "restaurant_dish_location_proposals_contributorId_idx" ON "restaurant_dish_location_proposals"("contributorId");

-- AddForeignKey
ALTER TABLE "restaurant_dish_location_proposals" ADD CONSTRAINT "restaurant_dish_location_proposals_restaurantDishId_locati_fkey" FOREIGN KEY ("restaurantDishId", "locationId") REFERENCES "restaurant_dish_locations"("restaurantDishId", "locationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_dish_location_proposals" ADD CONSTRAINT "restaurant_dish_location_proposals_contributorId_fkey" FOREIGN KEY ("contributorId") REFERENCES "tasteapp_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve existing pending Location submissions as independent proposals.
INSERT INTO "restaurant_dish_location_proposals" ("restaurantDishId", "locationId", "contributorId", "active", "priceMinMinor", "priceMaxMinor", "currency", "lastSeenAt", "createdAt", "updatedAt")
SELECT "restaurantDishId", "locationId", "submittedByTasteAppUserId", "active", "priceMinMinor", "priceMaxMinor", "currency", "lastSeenAt", "createdAt", "updatedAt"
FROM "restaurant_dish_locations"
WHERE "verificationState" = 'unverified' AND "submittedByTasteAppUserId" IS NOT NULL;
