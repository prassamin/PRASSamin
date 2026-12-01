"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "~/generated/prisma/client";
import { db } from "@/lib/db";

export type AdminDraftType = "blog" | "project" | "education" | "experience";

/**
 * Create or update a draft in the database from MDX Studio.
 * When `draftId` exists, merges the new fields into `existing.data` so
 * metadata like `targetSlug` or `slug` is preserved across auto-saves.
 */
export async function saveAdminDraftAction(params: {
  draftId?: string | null;
  type: AdminDraftType;
  data: Record<string, any>;
}): Promise<{ id: string }> {
  const { draftId, type, data } = params;

  let resolvedDraftId = draftId ?? null;

  // Match MCP revision-draft invariant: if saving a linked revision draft without
  // an explicit draftId, reuse an existing active draft for the same targetSlug/targetId.
  if (!resolvedDraftId) {
    if (
      (type === "blog" || type === "project") &&
      typeof data.targetSlug === "string" &&
      data.targetSlug.trim().length > 0
    ) {
      const existingRevision = await db.draft.findFirst({
        where: {
          type,
          status: "draft",
          data: { path: ["targetSlug"], equals: data.targetSlug.trim() },
        },
        select: { id: true },
      });
      if (existingRevision) resolvedDraftId = existingRevision.id;
    } else if (
      (type === "education" || type === "experience") &&
      typeof data.targetId === "number" &&
      data.targetId > 0
    ) {
      const existingRevision = await db.draft.findFirst({
        where: {
          type,
          status: "draft",
          data: { path: ["targetId"], equals: data.targetId },
        },
        select: { id: true },
      });
      if (existingRevision) resolvedDraftId = existingRevision.id;
    }
  }

  if (resolvedDraftId) {
    const existing = await db.draft.findUnique({
      where: { id: resolvedDraftId },
      select: { id: true, data: true },
    });

    if (existing) {
      const mergedData = {
        ...((existing.data as Record<string, any>) || {}),
        ...data,
      };

      const updated = await db.draft.update({
        where: { id: resolvedDraftId },
        data: {
          data: mergedData as Prisma.InputJsonValue,
        },
        select: { id: true },
      });

      revalidatePath(`/admin/${type}s`);
      return { id: updated.id };
    }
  }

  const created = await db.draft.create({
    data: {
      type,
      status: "draft",
      data: data as Prisma.InputJsonValue,
    },
    select: { id: true },
  });

  revalidatePath(`/admin/${type}s`);
  return { id: created.id };
}
