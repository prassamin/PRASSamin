-- CreateTable
CREATE TABLE "short_links" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "target_url" TEXT NOT NULL,
    "title" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "expires_at" TIMESTAMP(3),
    "max_clicks" INTEGER,
    "total_clicks" INTEGER NOT NULL DEFAULT 0,
    "unique_clicks" INTEGER NOT NULL DEFAULT 0,
    "last_clicked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "short_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "short_link_clicks" (
    "id" TEXT NOT NULL,
    "short_link_id" TEXT NOT NULL,
    "visitor_hash" TEXT NOT NULL,
    "country" TEXT,
    "city" TEXT,
    "referrer" TEXT,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "device" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "is_bot" BOOLEAN NOT NULL DEFAULT false,
    "clicked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "short_link_clicks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "short_links_code_key" ON "short_links"("code");

-- CreateIndex
CREATE INDEX "short_links_is_active_expires_at_idx" ON "short_links"("is_active", "expires_at");

-- CreateIndex
CREATE INDEX "short_link_clicks_short_link_id_clicked_at_idx" ON "short_link_clicks"("short_link_id", "clicked_at");

-- CreateIndex
CREATE INDEX "short_link_clicks_short_link_id_visitor_hash_idx" ON "short_link_clicks"("short_link_id", "visitor_hash");

-- CreateIndex
CREATE INDEX "short_link_clicks_short_link_id_country_idx" ON "short_link_clicks"("short_link_id", "country");

-- CreateIndex
CREATE INDEX "short_link_clicks_short_link_id_referrer_idx" ON "short_link_clicks"("short_link_id", "referrer");

-- AddForeignKey
ALTER TABLE "short_link_clicks" ADD CONSTRAINT "short_link_clicks_short_link_id_fkey" FOREIGN KEY ("short_link_id") REFERENCES "short_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;
