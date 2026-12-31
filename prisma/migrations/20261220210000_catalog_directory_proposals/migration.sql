-- CreateTable
CREATE TABLE "catalog_directory_proposals" (
    "id" UUID NOT NULL,
    "restaurantId" UUID NOT NULL,
    "contributorId" UUID,
    "kind" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "verificationState" "VerificationState" NOT NULL DEFAULT 'unverified',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalog_directory_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "catalog_directory_proposals_restaurantId_verificationState_idx" ON "catalog_directory_proposals"("restaurantId", "verificationState");

-- AddForeignKey
ALTER TABLE "catalog_directory_proposals" ADD CONSTRAINT "catalog_directory_proposals_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_directory_proposals" ADD CONSTRAINT "catalog_directory_proposals_contributorId_fkey" FOREIGN KEY ("contributorId") REFERENCES "tasteapp_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
