import { cache } from "react";
import { unstable_cache } from "next/cache";
import { LinkTarget } from "~/generated/prisma/enums";
import { db } from "@/lib/db";

export interface SiteLinkItem {
  id: string;
  label: string;
  username: string | null;
  url: string;
  targetUrl: string;
  icon: string;
  clicks: number;
  order: number;
}

function extractGoCode(url: string): string | null {
  if (!url.startsWith("/go/")) return null;
  const code = url.slice(4).split(/[?#]/)[0]?.trim();
  return code || null;
}

const fetchLinksByTarget = unstable_cache(
  async (target: LinkTarget): Promise<SiteLinkItem[]> => {
    try {
      const rows = await db.linkPlacement.findMany({
        where: {
          target,
          socialLink: { isActive: true },
        },
        orderBy: [{ order: "asc" }, { socialLink: { createdAt: "desc" } }],
        select: {
          order: true,
          socialLink: {
            select: {
              id: true,
              label: true,
              username: true,
              url: true,
              icon: true,
              clicks: true,
            },
          },
        },
      });

      const codes = Array.from(
        new Set(
          rows
            .map((r) => extractGoCode(r.socialLink.url))
            .filter((c): c is string => Boolean(c)),
        ),
      );

      const shortLinks =
        codes.length > 0
          ? await db.shortLink.findMany({
              where: { code: { in: codes } },
              select: { code: true, targetUrl: true },
            })
          : [];

      const shortMap = new Map(shortLinks.map((s) => [s.code, s.targetUrl]));

      return rows.map((row) => {
        const code = extractGoCode(row.socialLink.url);
        return {
          ...row.socialLink,
          targetUrl: (code && shortMap.get(code)) || row.socialLink.url,
          order: row.order,
        };
      });
    } catch (error) {
      console.error(`Failed to load site links for ${target}:`, error);
      return [];
    }
  },
  ["site-links"],
  { tags: ["site-links"] },
);

export const getSiteLinks = cache(
  async (target: LinkTarget, limit?: number): Promise<SiteLinkItem[]> => {
    const links = await fetchLinksByTarget(target);
    if (typeof limit === "number" && limit > 0) {
      return links.slice(0, limit);
    }
    return links;
  },
);
