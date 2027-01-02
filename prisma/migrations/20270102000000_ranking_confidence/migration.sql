CREATE TABLE "ranking_confidence" (
    "restaurantDishId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "startedAt" TIMESTAMP(3),
    "count" INTEGER NOT NULL,
    "ageChecked" BOOLEAN NOT NULL,
    "established" BOOLEAN NOT NULL,
    CONSTRAINT "ranking_confidence_pkey" PRIMARY KEY ("restaurantDishId","locationId"),
    CONSTRAINT "ranking_confidence_restaurantDishId_locationId_fkey"
        FOREIGN KEY ("restaurantDishId","locationId")
        REFERENCES "restaurant_dish_locations"("restaurantDishId","locationId")
        ON DELETE CASCADE ON UPDATE CASCADE
);
