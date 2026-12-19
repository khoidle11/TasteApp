CREATE TABLE "missing_place_suggestions" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "googleMapsUrl" TEXT NOT NULL,
  "websiteUrl" TEXT,
  "reviewState" TEXT NOT NULL DEFAULT 'pending',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "missing_place_suggestions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "missing_place_suggestions_reviewState_createdAt_idx" ON "missing_place_suggestions"("reviewState", "createdAt");
