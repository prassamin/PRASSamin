import { cache } from "react";
import { db } from "@/lib/db";
import { metatag } from "@/lib/metatag";
import { AdminBody } from "@/app/admin/components/admin-body";
import { ShortenerView } from "./view";
import type { AdminShortLink } from "./types";

export const dynamic = "force-dynamic";

const getAdminShortLinks = cache(async (): Promise<AdminShortLink[]> => {
  try {
    const rows = await db.shortLink.findMany({
      orderBy: [{ createdAt: "desc" }],
    });

    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      targetUrl: row.targetUrl,
      title: row.title,
      isActive: row.isActive,
      expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
      maxClicks: row.maxClicks,
      totalClicks: row.totalClicks,
      uniqueClicks: row.uniqueClicks,
      lastClickedAt: row.lastClickedAt ? row.lastClickedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));
  } catch (error) {
    console.error("Failed to load short links:", error);
    return [];
  }
});

export const generateMetadata = () => {
  return metatag({
    title: "Shortener | Admin",
    robots: "noindex, nofollow",
  });
};

export default async function AdminShortenerPage() {
  const shortLinks = await getAdminShortLinks();

  return (
    <AdminBody>
      <ShortenerView initialLinks={shortLinks} />
    </AdminBody>
  );
}
