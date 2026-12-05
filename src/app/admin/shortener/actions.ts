"use server";

import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { Prisma } from "~/generated/prisma/client";
import { SESSION_COOKIE_NAME } from "@/config";
import { AUTH_PUBLIC_KEY } from "@/config/env";
import { db } from "@/lib/db";
import { extractGoCode } from "@/app/admin/social-links/queries";
import type {
  AnalyticsBreakdownItem,
  ShortLinkAnalyticsData,
} from "./types";

const SLUG_REGEX = /^[a-zA-Z0-9_-]{2,48}$/;
const BASE62_ALPHABET =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

async function requireAdminSession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) throw new Error("Unauthorized.");
  try {
    jwt.verify(token, AUTH_PUBLIC_KEY);
  } catch {
    throw new Error("Unauthorized.");
  }
}

function generateShortCode(length = 6): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += BASE62_ALPHABET[bytes[i] % BASE62_ALPHABET.length];
  }
  return out;
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function saveShortLinkAction(params: {
  id?: string;
  code?: string;
  targetUrl: string;
  title?: string | null;
  isActive: boolean;
  expiresAt?: string | null;
  maxClicks?: number | null;
}): Promise<{ id: string; code: string }> {
  await requireAdminSession();

  const targetUrl = params.targetUrl.trim();
  const title = params.title?.trim() || null;
  const rawCode = params.code?.trim() || "";

  if (!isValidHttpUrl(targetUrl)) {
    throw new Error("Enter a valid https:// or http:// destination URL.");
  }

  let code = rawCode;
  if (!code) {
    code = generateShortCode(6);
  } else if (!SLUG_REGEX.test(code)) {
    throw new Error(
      "Slug must be 2–48 characters (letters, numbers, - or _).",
    );
  }

  let expiresAt: Date | null = null;
  if (params.expiresAt) {
    const parsed = new Date(params.expiresAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error("Invalid expiration date.");
    }
    expiresAt = parsed;
  }

  let maxClicks: number | null = null;
  if (params.maxClicks !== null && params.maxClicks !== undefined) {
    if (
      typeof params.maxClicks !== "number" ||
      !Number.isFinite(params.maxClicks) ||
      params.maxClicks < 1
    ) {
      throw new Error("Max clicks must be at least 1.");
    }
    maxClicks = Math.floor(params.maxClicks);
  }

  const existingByCode = await db.shortLink.findUnique({
    where: { code },
    select: { id: true },
  });

  if (existingByCode && existingByCode.id !== params.id) {
    throw new Error(`Short slug "${code}" is already in use.`);
  }

  if (params.id) {
    const updated = await db.shortLink.update({
      where: { id: params.id },
      data: {
        code,
        targetUrl,
        title,
        isActive: Boolean(params.isActive),
        expiresAt,
        maxClicks,
      },
      select: { id: true, code: true },
    });
    updateTag("site-links");
    revalidatePath("/admin/shortener");
    revalidatePath("/admin/social-links");
    revalidatePath("/", "layout");
    return updated;
  }

  const created = await db.shortLink.create({
    data: {
      code,
      targetUrl,
      title,
      isActive: Boolean(params.isActive),
      expiresAt,
      maxClicks,
    },
    select: { id: true, code: true },
  });

  updateTag("site-links");
  revalidatePath("/admin/shortener");
  revalidatePath("/admin/social-links");
  revalidatePath("/", "layout");
  return created;
}

export async function toggleShortLinkActiveAction(
  id: string,
  isActive: boolean,
): Promise<{ success: boolean }> {
  await requireAdminSession();
  await db.shortLink.update({
    where: { id },
    data: { isActive: Boolean(isActive) },
  });
  updateTag("site-links");
  revalidatePath("/admin/shortener");
  revalidatePath("/admin/social-links");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function deleteShortLinkAction(
  id: string,
): Promise<{ success: boolean }> {
  await requireAdminSession();

  const existing = await db.shortLink.findUnique({
    where: { id },
    select: { code: true },
  });
  if (!existing) {
    throw new Error("Short link not found.");
  }

  const candidates = await db.socialLink.findMany({
    where: { url: { startsWith: `/go/${existing.code}` } },
    select: { url: true, label: true },
  });

  const linkedSocial = candidates.find(
    (s) => extractGoCode(s.url) === existing.code,
  );
  if (linkedSocial) {
    throw new Error(
      `Cannot delete /go/${existing.code} because it is linked to social link "${linkedSocial.label}". Delete it from Social Links instead.`,
    );
  }

  await db.shortLink.delete({ where: { id } });
  revalidatePath("/admin/shortener");
  return { success: true };
}

function mapGroupRows(
  rows: Array<{ count: number; name: string | null }>,
  fallback: string,
): AnalyticsBreakdownItem[] {
  return rows.map((r) => ({
    name: r.name || fallback,
    count: r.count,
  }));
}

export async function getShortLinkAnalyticsAction(
  shortLinkId: string,
  days: number | null = 14,
): Promise<ShortLinkAnalyticsData> {
  await requireAdminSession();

  const since =
    typeof days === "number" && days > 0
      ? new Date(Date.now() - days * 24 * 60 * 60 * 1000)
      : undefined;

  const baseWhere = {
    shortLinkId,
    ...(since ? { clickedAt: { gte: since } } : {}),
  };

  const humanWhere = {
    ...baseWhere,
    isBot: false,
  };

  const [
    totalClicks,
    botClicks,
    uniqueGroups,
    countryGroups,
    referrerGroups,
    deviceGroups,
    browserGroups,
    osGroups,
    timelineRows,
  ] = await Promise.all([
    db.shortLinkClick.count({ where: humanWhere }),
    db.shortLinkClick.count({ where: { ...baseWhere, isBot: true } }),
    db.shortLinkClick.groupBy({
      by: ["visitorHash"],
      where: humanWhere,
    }),
    db.shortLinkClick.groupBy({
      by: ["country"],
      where: humanWhere,
      _count: { _all: true },
      orderBy: { _count: { country: "desc" } },
      take: 6,
    }),
    db.shortLinkClick.groupBy({
      by: ["referrer"],
      where: humanWhere,
      _count: { _all: true },
      orderBy: { _count: { referrer: "desc" } },
      take: 6,
    }),
    db.shortLinkClick.groupBy({
      by: ["device"],
      where: humanWhere,
      _count: { _all: true },
      orderBy: { _count: { device: "desc" } },
      take: 6,
    }),
    db.shortLinkClick.groupBy({
      by: ["browser"],
      where: humanWhere,
      _count: { _all: true },
      orderBy: { _count: { browser: "desc" } },
      take: 6,
    }),
    db.shortLinkClick.groupBy({
      by: ["os"],
      where: humanWhere,
      _count: { _all: true },
      orderBy: { _count: { os: "desc" } },
      take: 6,
    }),
    db.$queryRaw<
      Array<{ date: string; clicks: bigint; unique_count: bigint }>
    >(Prisma.sql`
      SELECT
        TO_CHAR(DATE_TRUNC('day', clicked_at), 'YYYY-MM-DD') AS date,
        COUNT(*)::bigint AS clicks,
        COUNT(DISTINCT visitor_hash)::bigint AS unique_count
      FROM short_link_clicks
      WHERE short_link_id = ${shortLinkId}
        AND is_bot = false
        ${since ? Prisma.sql`AND clicked_at >= ${since}` : Prisma.empty}
      GROUP BY DATE_TRUNC('day', clicked_at)
      ORDER BY DATE_TRUNC('day', clicked_at) ASC
    `),
  ]);

  return {
    totalClicks,
    uniqueClicks: uniqueGroups.length,
    botClicks,
    timeline: timelineRows.map((r) => ({
      date: r.date,
      clicks: Number(r.clicks),
      unique: Number(r.unique_count),
    })),
    countries: mapGroupRows(
      countryGroups.map((g) => ({ name: g.country, count: g._count._all })),
      "Unknown",
    ),
    referrers: mapGroupRows(
      referrerGroups.map((g) => ({ name: g.referrer, count: g._count._all })),
      "direct",
    ),
    devices: mapGroupRows(
      deviceGroups.map((g) => ({ name: g.device, count: g._count._all })),
      "unknown",
    ),
    browsers: mapGroupRows(
      browserGroups.map((g) => ({ name: g.browser, count: g._count._all })),
      "Unknown",
    ),
    os: mapGroupRows(
      osGroups.map((g) => ({ name: g.os, count: g._count._all })),
      "Unknown",
    ),
  };
}
