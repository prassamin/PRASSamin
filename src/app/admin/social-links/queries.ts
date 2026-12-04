import { db } from "@/lib/db";
import type { AdminSocialLink, LinkTargetType } from "./types";

export function extractGoCode(url: string): string | null {
  if (!url.startsWith("/go/")) return null;
  const code = url.slice(4).split(/[?#]/)[0]?.trim();
  return code || null;
}

export async function fetchAdminSocialLinks(): Promise<AdminSocialLink[]> {
  const rows = await db.socialLink.findMany({
    orderBy: [{ createdAt: "desc" }],
    include: {
      placements: {
        orderBy: [{ target: "asc" }, { order: "asc" }],
      },
    },
  });

  const codes = Array.from(
    new Set(
      rows
        .map((r) => extractGoCode(r.url))
        .filter((c): c is string => Boolean(c)),
    ),
  );

  const shortLinks =
    codes.length > 0
      ? await db.shortLink.findMany({
          where: { code: { in: codes } },
          select: { code: true, targetUrl: true, totalClicks: true },
        })
      : [];

  const shortMap = new Map(shortLinks.map((s) => [s.code, s]));

  return rows.map((row) => {
    const shortCode = extractGoCode(row.url);
    const matchedShort = shortCode ? shortMap.get(shortCode) : undefined;

    return {
      id: row.id,
      label: row.label,
      username: row.username,
      url: row.url,
      shortCode: matchedShort ? shortCode : null,
      targetUrl: matchedShort?.targetUrl ?? null,
      icon: row.icon,
      isActive: row.isActive,
      clicks: matchedShort ? matchedShort.totalClicks : row.clicks,
      placements: row.placements.map((p) => ({
        id: p.id,
        target: p.target as LinkTargetType,
        order: p.order,
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });
}
