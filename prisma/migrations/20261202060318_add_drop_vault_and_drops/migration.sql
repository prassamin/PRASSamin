-- CreateTable
CREATE TABLE "drop_vaults" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "vault_metadata" JSONB NOT NULL,
    "auth_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "drop_vaults_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drops" (
    "id" TEXT NOT NULL,
    "encrypted_meta" TEXT NOT NULL,
    "has_file" BOOLEAN NOT NULL DEFAULT false,
    "file_public_id" TEXT,
    "file_url" TEXT,
    "file_bytes" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "drops_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "drops_created_at_idx" ON "drops"("created_at");
