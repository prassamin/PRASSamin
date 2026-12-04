-- CreateEnum
CREATE TYPE "LinkTarget" AS ENUM ('GLOBAL', 'LINK_IN_BIO');

-- CreateTable
CREATE TABLE "social_links" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "username" TEXT,
    "url" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "link_placements" (
    "id" TEXT NOT NULL,
    "social_link_id" TEXT NOT NULL,
    "target" "LinkTarget" NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "link_placements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "social_links_is_active_idx" ON "social_links"("is_active");

-- CreateIndex
CREATE INDEX "link_placements_target_order_idx" ON "link_placements"("target", "order");

-- CreateIndex
CREATE UNIQUE INDEX "link_placements_social_link_id_target_key" ON "link_placements"("social_link_id", "target");

-- AddForeignKey
ALTER TABLE "link_placements" ADD CONSTRAINT "link_placements_social_link_id_fkey" FOREIGN KEY ("social_link_id") REFERENCES "social_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;
