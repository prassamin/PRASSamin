"use server";

import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { LinkTarget } from "~/generated/prisma/enums";
import { SESSION_COOKIE_NAME } from "@/config";
import { AUTH_PUBLIC_KEY } from "@/config/env";
import { db } from "@/lib/db";
import { extractGoCode, fetchAdminSocialLinks } from "./queries";
import type { AdminSocialLink, LinkTargetType } from "./types";

const SLUG_REGEX = /^[a-zA-Z0-9_-]{2,48}$/;

async function requireAdminSession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) throw new Error("Unauthorized.");
  try {
    jwt.verify(token, AUTH_PUBLIC_KEY);
  } catch {
    throw new Error("Unauthorized.");
  }
}

function revalidateLinksCache(): void {
  updateTag("site-links");
  revalidatePath("/admin/social-links");
  revalidatePath("/admin/shortener");
  revalidatePath("/links");
  revalidatePath("/", "layout");
}

function isHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isValidLinkUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (isHttpUrl(trimmed)) return true;
  try {
    return new URL(trimmed).protocol === "mailto:";
  } catch {
    return false;
  }
}

function slugifyLabel(label: string): string {
  const cleaned = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return cleaned.length >= 2 ? cleaned : `link-${Date.now().toString(36)}`;
}

async function resolveUniqueShortCode(
  baseSlug: string,
  ignoreCode?: string | null,
): Promise<string> {
  let candidate = baseSlug;
  let suffix = 2;
  while (true) {
    if (ignoreCode && candidate === ignoreCode) {
      return candidate;
    }
    const existing = await db.shortLink.findUnique({
      where: { code: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
    candidate = `${baseSlug}-${suffix++}`;
  }
}

export async function listAdminLinksAction(): Promise<AdminSocialLink[]> {
  await requireAdminSession();
  return fetchAdminSocialLinks();
}

function sanitizeIconValue(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "link";
  if (!trimmed.startsWith("<svg")) {
    return trimmed.slice(0, 64);
  }
  const cleaned = trimmed
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<(iframe|object|embed)[\s\S]*?>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|iframe|object|embed|foreignObject)[^>]*\/?>/gi, "")
    .replace(/([\s/])on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "$1")
    .replace(/javascript:/gi, "");

  if (!cleaned.startsWith("<svg") || !cleaned.endsWith("</svg>")) {
    throw new Error("Invalid SVG icon markup.");
  }
  if (cleaned.length > 32_768) {
    throw new Error("SVG icon markup is too large.");
  }
  return cleaned;
}

export async function saveSocialLinkAction(params: {
  id?: string;
  label: string;
  username?: string | null;
  url: string;
  shortCode?: string | null;
  icon: string;
  isActive: boolean;
  targets: LinkTargetType[];
}): Promise<{ id: string }> {
  await requireAdminSession();

  const label = params.label.trim();
  const rawUrl = params.url.trim();
  const username = params.username?.trim() || null;
  const icon = sanitizeIconValue(params.icon || "link");

  if (!label) throw new Error("Label is required.");
  if (!isValidLinkUrl(rawUrl)) {
    throw new Error("Enter a valid https://, http://, mailto:, or / path URL.");
  }

  const validTargets = Array.from(
    new Set(
      params.targets.filter(
        (t): t is LinkTarget => t === "GLOBAL" || t === "LINK_IN_BIO",
      ),
    ),
  );

  // If external http(s) URL, auto-create/sync a ShortLink and store `/go/<code>` on SocialLink.
  const shouldUseShortener = isHttpUrl(rawUrl);
  const customSlug = params.shortCode?.trim() || "";
  if (shouldUseShortener && customSlug && !SLUG_REGEX.test(customSlug)) {
    throw new Error(
      "Short slug must be 2–48 characters (letters, numbers, - or _).",
    );
  }

  if (params.id) {
    const existing = await db.socialLink.findUnique({
      where: { id: params.id },
      include: { placements: true },
    });
    if (!existing) throw new Error("Link not found.");

    const oldCode = extractGoCode(existing.url);
    let finalUrl = rawUrl;

    if (shouldUseShortener) {
      let targetCode: string;
      if (customSlug) {
        if (customSlug !== oldCode) {
          const conflict = await db.shortLink.findUnique({
            where: { code: customSlug },
            select: { id: true },
          });
          if (conflict) {
            throw new Error(`Short slug "${customSlug}" is already in use.`);
          }
        }
        targetCode = customSlug;
      } else {
        targetCode =
          oldCode || (await resolveUniqueShortCode(slugifyLabel(label)));
      }

      const oldShort = oldCode
        ? await db.shortLink.findUnique({
            where: { code: oldCode },
            select: { id: true },
          })
        : null;

      finalUrl = `/go/${targetCode}`;

      const existingMap = new Map(
        existing.placements.map((p) => [p.target, p.order]),
      );

      const maxOrders = await Promise.all(
        validTargets.map(async (target) => {
          if (existingMap.has(target)) {
            return [target, existingMap.get(target)!] as const;
          }
          const agg = await db.linkPlacement.aggregate({
            where: { target },
            _max: { order: true },
          });
          return [target, (agg._max.order ?? -1) + 1] as const;
        }),
      );

      await db.$transaction([
        oldShort
          ? db.shortLink.update({
              where: { id: oldShort.id },
              data: {
                code: targetCode,
                targetUrl: rawUrl,
                title: label,
                isActive: Boolean(params.isActive),
              },
            })
          : db.shortLink.create({
              data: {
                code: targetCode,
                targetUrl: rawUrl,
                title: label,
                isActive: Boolean(params.isActive),
              },
            }),
        db.socialLink.update({
          where: { id: params.id },
          data: {
            label,
            username,
            url: finalUrl,
            icon,
            isActive: Boolean(params.isActive),
          },
        }),
        db.linkPlacement.deleteMany({
          where: {
            socialLinkId: params.id,
            target: { notIn: validTargets },
          },
        }),
        ...maxOrders
          .filter(([target]) => !existingMap.has(target))
          .map(([target, order]) =>
            db.linkPlacement.create({
              data: {
                socialLinkId: params.id!,
                target,
                order,
              },
            }),
          ),
      ]);

      revalidateLinksCache();
      return { id: params.id };
    }

    const existingMap = new Map(
      existing.placements.map((p) => [p.target, p.order]),
    );

    const maxOrders = await Promise.all(
      validTargets.map(async (target) => {
        if (existingMap.has(target)) {
          return [target, existingMap.get(target)!] as const;
        }
        const agg = await db.linkPlacement.aggregate({
          where: { target },
          _max: { order: true },
        });
        return [target, (agg._max.order ?? -1) + 1] as const;
      }),
    );

    await db.$transaction([
      ...(oldCode
        ? [db.shortLink.deleteMany({ where: { code: oldCode } })]
        : []),
      db.socialLink.update({
        where: { id: params.id },
        data: {
          label,
          username,
          url: finalUrl,
          icon,
          isActive: Boolean(params.isActive),
        },
      }),
      db.linkPlacement.deleteMany({
        where: {
          socialLinkId: params.id,
          target: { notIn: validTargets },
        },
      }),
      ...maxOrders
        .filter(([target]) => !existingMap.has(target))
        .map(([target, order]) =>
          db.linkPlacement.create({
            data: {
              socialLinkId: params.id!,
              target,
              order,
            },
          }),
        ),
    ]);

    revalidateLinksCache();
    return { id: params.id };
  }

  let finalUrl = rawUrl;
  let targetCodeToCreate: string | null = null;
  if (shouldUseShortener) {
    if (customSlug) {
      const conflict = await db.shortLink.findUnique({
        where: { code: customSlug },
        select: { id: true },
      });
      if (conflict) {
        throw new Error(`Short slug "${customSlug}" is already in use.`);
      }
      targetCodeToCreate = customSlug;
    } else {
      targetCodeToCreate = await resolveUniqueShortCode(slugifyLabel(label));
    }

    finalUrl = `/go/${targetCodeToCreate}`;
  }

  const placementsToCreate = await Promise.all(
    validTargets.map(async (target) => {
      const agg = await db.linkPlacement.aggregate({
        where: { target },
        _max: { order: true },
      });
      return {
        target,
        order: (agg._max.order ?? -1) + 1,
      };
    }),
  );

  const created = await db.$transaction(async (tx) => {
    if (targetCodeToCreate) {
      await tx.shortLink.create({
        data: {
          code: targetCodeToCreate,
          targetUrl: rawUrl,
          title: label,
          isActive: Boolean(params.isActive),
        },
      });
    }

    return tx.socialLink.create({
      data: {
        label,
        username,
        url: finalUrl,
        icon,
        isActive: Boolean(params.isActive),
        placements: {
          create: placementsToCreate,
        },
      },
      select: { id: true },
    });
  });

  revalidateLinksCache();
  return { id: created.id };
}

export async function toggleSocialLinkActiveAction(
  id: string,
  isActive: boolean,
): Promise<{ success: boolean }> {
  await requireAdminSession();
  const updated = await db.socialLink.update({
    where: { id },
    data: { isActive: Boolean(isActive) },
    select: { url: true },
  });

  const code = extractGoCode(updated.url);
  if (code) {
    await db.shortLink.updateMany({
      where: { code },
      data: { isActive: Boolean(isActive) },
    });
  }

  revalidateLinksCache();
  return { success: true };
}

export async function deleteSocialLinkAction(
  id: string,
): Promise<{ success: boolean }> {
  await requireAdminSession();
  const existing = await db.socialLink.findUnique({
    where: { id },
    select: { url: true },
  });

  await db.socialLink.delete({ where: { id } });

  const code = existing ? extractGoCode(existing.url) : null;
  if (code) {
    await db.shortLink.deleteMany({ where: { code } });
  }

  revalidateLinksCache();
  return { success: true };
}

export async function reorderPlacementsAction(
  target: LinkTargetType,
  orderedLinkIds: string[],
): Promise<{ success: boolean }> {
  await requireAdminSession();
  if (target !== "GLOBAL" && target !== "LINK_IN_BIO") {
    throw new Error("Invalid placement target.");
  }

  await db.$transaction(
    orderedLinkIds.map((socialLinkId, index) =>
      db.linkPlacement.updateMany({
        where: { socialLinkId, target },
        data: { order: index },
      }),
    ),
  );

  revalidateLinksCache();
  return { success: true };
}