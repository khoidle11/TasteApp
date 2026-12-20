-- CreateTable
CREATE TABLE "menu_items" (
    "id" UUID NOT NULL,
    "restaurantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "verificationState" "VerificationState" NOT NULL DEFAULT 'unverified',
    "submittedByTasteAppUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_dishes" (
    "id" UUID NOT NULL,
    "menuItemId" UUID NOT NULL,
    "canonicalDishId" UUID NOT NULL,

    CONSTRAINT "restaurant_dishes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_dish_locations" (
    "restaurantDishId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "priceMinMinor" INTEGER,
    "priceMaxMinor" INTEGER,
    "currency" TEXT,
    "lastSeenAt" TIMESTAMP(3),
    "verificationState" "VerificationState" NOT NULL DEFAULT 'unverified',
    "submittedByTasteAppUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "restaurant_dish_locations_pkey" PRIMARY KEY ("restaurantDishId","locationId")
);

-- CreateIndex
CREATE INDEX "menu_items_restaurantId_verificationState_idx" ON "menu_items"("restaurantId", "verificationState");

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_dishes_menuItemId_key" ON "restaurant_dishes"("menuItemId");

-- CreateIndex
CREATE INDEX "restaurant_dishes_canonicalDishId_idx" ON "restaurant_dishes"("canonicalDishId");

-- CreateIndex
CREATE INDEX "restaurant_dish_locations_locationId_verificationState_acti_idx" ON "restaurant_dish_locations"("locationId", "verificationState", "active");

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_submittedByTasteAppUserId_fkey" FOREIGN KEY ("submittedByTasteAppUserId") REFERENCES "tasteapp_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_dishes" ADD CONSTRAINT "restaurant_dishes_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_dishes" ADD CONSTRAINT "restaurant_dishes_canonicalDishId_fkey" FOREIGN KEY ("canonicalDishId") REFERENCES "canonical_dishes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_dish_locations" ADD CONSTRAINT "restaurant_dish_locations_restaurantDishId_fkey" FOREIGN KEY ("restaurantDishId") REFERENCES "restaurant_dishes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_dish_locations" ADD CONSTRAINT "restaurant_dish_locations_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "locations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_dish_locations" ADD CONSTRAINT "restaurant_dish_locations_submittedByTasteAppUserId_fkey" FOREIGN KEY ("submittedByTasteAppUserId") REFERENCES "tasteapp_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
