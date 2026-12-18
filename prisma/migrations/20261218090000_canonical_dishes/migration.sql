CREATE TABLE "canonical_dishes" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "verificationState" "VerificationState" NOT NULL DEFAULT 'unverified',
  "submittedByTasteAppUserId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "canonical_dishes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "canonical_dishes_verificationState_idx" ON "canonical_dishes"("verificationState");
CREATE INDEX "canonical_dishes_submittedByTasteAppUserId_idx" ON "canonical_dishes"("submittedByTasteAppUserId");
ALTER TABLE "canonical_dishes" ADD CONSTRAINT "canonical_dishes_submittedByTasteAppUserId_fkey" FOREIGN KEY ("submittedByTasteAppUserId") REFERENCES "tasteapp_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
