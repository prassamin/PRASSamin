import { cache } from "react";
import { db } from "@/lib/db";
import { metatag } from "@/lib/metatag";
import { AdminBody } from "@/app/admin/components/admin-body";
import { extractGoCode } from "@/app/admin/social-links/queries";
import { ShortenerView } from "./view";
import type { AdminShortLink } from "./types";

export const dynamic = "force-dynamic";

const getAdminShortLinks = cache(async (): Promise<AdminShortLink[]> => {
  try {
    const [rows, socialLinks] = await Promise.all([
      db.shortLink.findMany({
        orderBy: [{ createdAt: "desc" }],
      }),
      db.socialLink.findMany({
        where: { url: { startsWith: "/go/" } },
        select: { url: true, label: true },
      }),
    ]);

    const socialMap = new Map<string, string>();
    for (const s of socialLinks) {
      const code = extractGoCode(s.url);
      if (code && !socialMap.has(code)) {
        socialMap.set(code, s.label);
      }
    }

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
      linkedSocialLabel: socialMap.get(row.code) ?? null,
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
