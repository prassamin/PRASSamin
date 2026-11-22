-- CreateTable
CREATE TABLE "drop_shares" (
    "id" TEXT NOT NULL,
    "drop_id" TEXT NOT NULL,
    "encrypted_data" TEXT NOT NULL,
    "burn_after_read" BOOLEAN NOT NULL DEFAULT false,
    "burn_token_hash" TEXT,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "drop_shares_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "drop_shares_drop_id_idx" ON "drop_shares"("drop_id");

-- CreateIndex
CREATE INDEX "drop_shares_expires_at_idx" ON "drop_shares"("expires_at");
