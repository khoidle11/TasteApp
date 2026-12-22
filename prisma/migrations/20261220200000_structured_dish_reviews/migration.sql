-- CreateTable
CREATE TABLE "review_contributors" (
    "id" UUID NOT NULL,
    "tasteAppUserId" UUID,

    CONSTRAINT "review_contributors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dish_reviews" (
    "id" UUID NOT NULL,
    "contributorId" UUID NOT NULL,
    "submissionId" UUID NOT NULL,
    "restaurantDishId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "taste" INTEGER NOT NULL,
    "value" INTEGER NOT NULL,
    "portion" INTEGER NOT NULL,
    "temperature" INTEGER NOT NULL,
    "ingredientQuality" INTEGER NOT NULL,
    "note" TEXT,
    "verificationState" "VerificationState" NOT NULL DEFAULT 'unverified',
    "rankingEligible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dish_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "review_contributors_tasteAppUserId_key" ON "review_contributors"("tasteAppUserId");

-- CreateIndex
CREATE INDEX "dish_reviews_restaurantDishId_locationId_contributorId_crea_idx" ON "dish_reviews"("restaurantDishId", "locationId", "contributorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "dish_reviews_contributorId_submissionId_key" ON "dish_reviews"("contributorId", "submissionId");

-- AddForeignKey
ALTER TABLE "review_contributors" ADD CONSTRAINT "review_contributors_tasteAppUserId_fkey" FOREIGN KEY ("tasteAppUserId") REFERENCES "tasteapp_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dish_reviews" ADD CONSTRAINT "dish_reviews_contributorId_fkey" FOREIGN KEY ("contributorId") REFERENCES "review_contributors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dish_reviews" ADD CONSTRAINT "dish_reviews_restaurantDishId_locationId_fkey" FOREIGN KEY ("restaurantDishId", "locationId") REFERENCES "restaurant_dish_locations"("restaurantDishId", "locationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Keep all required Food Quality Signals within their approved range.
ALTER TABLE "dish_reviews" ADD CONSTRAINT "dish_review_food_quality_range" CHECK ("taste" BETWEEN 1 AND 5 AND "value" BETWEEN 1 AND 5 AND "portion" BETWEEN 1 AND 5 AND "temperature" BETWEEN 1 AND 5 AND "ingredientQuality" BETWEEN 1 AND 5);
