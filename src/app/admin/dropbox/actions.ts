"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createHash, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import type { VaultMetadata } from "@redenv/e2ee";
import { Prisma } from "~/generated/prisma/client";
import { SESSION_COOKIE_NAME } from "@/config";
import { AUTH_PUBLIC_KEY } from "@/config/env";
import { db } from "@/lib/db";
import { storageServer } from "@/lib/storage/server";
import { cloudinary } from "@/lib/storage/provider";
import { wrapAdminPassphrase } from "@/lib/dropbox/server-wrap";

export interface DropVaultRecord {
  id: string;
  vaultMetadata: VaultMetadata;
  createdAt: string;
  updatedAt: string;
}

export interface DropRecord {
  id: string;
  encryptedMeta: string;
  hasFile: boolean;
  filePublicId: string | null;
  fileUrl: string | null;
  fileBytes: number | null;
  activeShareCount?: number;
  createdAt: string;
}

export async function createDropVaultAction(params: {
  vaultMetadata: VaultMetadata;
  authHash: string;
  passphrase: string;
}): Promise<DropVaultRecord> {
  const { vaultMetadata, authHash, passphrase } = params;

  if (!vaultMetadata?.salt || !vaultMetadata?.encryptedMasterKey) {
    throw new Error("Invalid vault metadata.");
  }
  if (!authHash || typeof authHash !== "string" || authHash.length < 32) {
    throw new Error("Invalid vault auth hash.");
  }
  if (!passphrase || passphrase.length < 6) {
    throw new Error("Invalid passphrase.");
  }

  const existing = await db.dropVault.findUnique({
    where: { id: "default" },
    select: { id: true },
  });

  if (existing) {
    throw new Error(
      "A Drop Vault already exists. Reset the existing vault before creating a new one.",
    );
  }

  const storedMetadata = {
    salt: vaultMetadata.salt,
    encryptedMasterKey: vaultMetadata.encryptedMasterKey,
    adminWrappedPassphrase: wrapAdminPassphrase(passphrase),
  };

  const created = await db.dropVault.create({
    data: {
      id: "default",
      vaultMetadata: storedMetadata as unknown as Prisma.InputJsonValue,
      authHash,
    },
    select: {
      id: true,
      vaultMetadata: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  revalidatePath("/admin/dropbox");

  return {
    id: created.id,
    vaultMetadata: {
      salt: vaultMetadata.salt,
      encryptedMasterKey: vaultMetadata.encryptedMasterKey,
    },
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function relinkDropVaultAction(
  passphrase: string,
): Promise<{ success: boolean }> {
  if (!passphrase || typeof passphrase !== "string") {
    throw new Error("Passphrase is required.");
  }

  const vault = await db.dropVault.findUnique({
    where: { id: "default" },
    select: { id: true, authHash: true, vaultMetadata: true },
  });

  if (!vault) {
    throw new Error("Drop vault not found.");
  }

  const candidateHash = createHash("sha256")
    .update(`drop-auth:${passphrase}`)
    .digest("hex");

  const a = Buffer.from(candidateHash, "utf8");
  const b = Buffer.from(vault.authHash, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error("Incorrect master passphrase.");
  }

  const existingMeta = (vault.vaultMetadata as Record<string, unknown>) || {};
  const updatedMetadata = {
    salt: existingMeta.salt,
    encryptedMasterKey: existingMeta.encryptedMasterKey,
    adminWrappedPassphrase: wrapAdminPassphrase(passphrase),
  };

  await db.dropVault.update({
    where: { id: "default" },
    data: {
      vaultMetadata: updatedMetadata as unknown as Prisma.InputJsonValue,
    },
  });

  revalidatePath("/admin/dropbox");
  return { success: true };
}

export async function resetDropVaultAction(): Promise<{ success: boolean }> {
  try {
    await cloudinary.api.delete_resources_by_prefix("pras/portfolio/drops/", {
      resource_type: "raw",
    });
  } catch (err) {
    console.error("Failed to purge drop files from storage:", err);
  }

  await db.$transaction([
    db.drop.deleteMany({}),
    db.dropVault.deleteMany({ where: { id: "default" } }),
  ]);

  revalidatePath("/admin/dropbox");
  return { success: true };
}

export async function deleteDropAction(
  id: string,
  extraPublicIds?: string[],
): Promise<{ success: boolean }> {
  if (!id || typeof id !== "string") {
    throw new Error("Valid drop ID is required.");
  }

  const drop = await db.drop.findUnique({
    where: { id },
    select: { id: true, hasFile: true, filePublicId: true },
  });

  if (!drop) {
    throw new Error("Drop not found.");
  }

  const toDelete = Array.from(
    new Set(
      [
        ...(drop.hasFile && drop.filePublicId ? [drop.filePublicId] : []),
        ...(Array.isArray(extraPublicIds) ? extraPublicIds : []),
      ].filter(
        (pid) =>
          typeof pid === "string" && pid.startsWith("pras/portfolio/drops/"),
      ),
    ),
  );

  if (toDelete.length > 0) {
    try {
      await storageServer.delete.files(toDelete, "raw");
    } catch (err) {
      console.error("Failed to delete drop blob(s) from storage:", err);
    }
  }

  await db.drop.delete({ where: { id } });
  revalidatePath("/admin/dropbox");
  return { success: true };
}

export async function deleteDropsBulkAction(
  items: Array<{ id: string; extraPublicIds?: string[] }>,
): Promise<{ success: boolean; deletedCount: number }> {
  await requireAdminSession();

  if (!Array.isArray(items) || items.length === 0) {
    return { success: true, deletedCount: 0 };
  }

  const ids = Array.from(
    new Set(items.map((item) => item.id).filter((id) => typeof id === "string" && id)),
  );
  if (ids.length === 0) {
    return { success: true, deletedCount: 0 };
  }

  const drops = await db.drop.findMany({
    where: { id: { in: ids } },
    select: { id: true, hasFile: true, filePublicId: true },
  });

  const extraIds = items.flatMap((item) =>
    Array.isArray(item.extraPublicIds) ? item.extraPublicIds : [],
  );

  const toDelete = Array.from(
    new Set(
      [
        ...drops.flatMap((d) =>
          d.hasFile && d.filePublicId ? [d.filePublicId] : [],
        ),
        ...extraIds,
      ].filter(
        (pid) =>
          typeof pid === "string" && pid.startsWith("pras/portfolio/drops/"),
      ),
    ),
  );

  if (toDelete.length > 0) {
    try {
      for (let i = 0; i < toDelete.length; i += 100) {
        await storageServer.delete.files(toDelete.slice(i, i + 100), "raw");
      }
    } catch (err) {
      console.error("Failed to delete bulk drop blobs from storage:", err);
    }
  }

  const result = await db.drop.deleteMany({
    where: { id: { in: ids } },
  });
  revalidatePath("/admin/dropbox");
  return { success: true, deletedCount: result.count };
}

export interface DropShareRecord {
  id: string;
  dropId: string;
  encryptedKey: string | null;
  burnAfterRead: boolean;
  expiresAt: string | null;
  createdAt: string;
}

const MAX_SHARE_PAYLOAD_CHARS = 2 * 1024 * 1024;
const MAX_SHARE_EXPIRY_HOURS = 24 * 365;
const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/i;

async function requireAdminSession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    throw new Error("Unauthorized.");
  }
  try {
    jwt.verify(token, AUTH_PUBLIC_KEY);
  } catch {
    throw new Error("Unauthorized.");
  }
}

export async function createDropShareAction(params: {
  dropId: string;
  encryptedData: string;
  encryptedKey?: string;
  burnAfterRead: boolean;
  burnTokenHash?: string;
  expiresInHours: number | null;
}): Promise<{ id: string; expiresAt: string | null }> {
  await requireAdminSession();

  const {
    dropId,
    encryptedData,
    encryptedKey,
    burnAfterRead,
    burnTokenHash,
    expiresInHours,
  } = params;

  if (!dropId || typeof dropId !== "string") {
    throw new Error("Valid drop ID is required.");
  }
  if (
    !encryptedData ||
    typeof encryptedData !== "string" ||
    encryptedData.length > MAX_SHARE_PAYLOAD_CHARS
  ) {
    throw new Error("Valid encrypted share payload is required.");
  }
  if (
    burnAfterRead &&
    (!burnTokenHash ||
      typeof burnTokenHash !== "string" ||
      !SHA256_HEX_REGEX.test(burnTokenHash))
  ) {
    throw new Error("Valid burn token hash is required for burn-after-read shares.");
  }

  const dropExists = await db.drop.findUnique({
    where: { id: dropId },
    select: { id: true },
  });
  if (!dropExists) {
    throw new Error("Drop not found.");
  }

  let expiresAt: Date | null = null;
  if (expiresInHours !== null && expiresInHours !== undefined) {
    if (
      typeof expiresInHours !== "number" ||
      !Number.isFinite(expiresInHours) ||
      expiresInHours <= 0 ||
      expiresInHours > MAX_SHARE_EXPIRY_HOURS
    ) {
      throw new Error("Invalid expiry duration.");
    }
    expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);
  }

  const created = await db.dropShare.create({
    data: {
      dropId,
      encryptedData,
      encryptedKey: encryptedKey || null,
      burnAfterRead: Boolean(burnAfterRead),
      burnTokenHash: burnAfterRead ? burnTokenHash! : null,
      expiresAt,
    },
    select: { id: true, expiresAt: true },
  });

  return {
    id: created.id,
    expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
  };
}

export async function listDropSharesAction(
  dropId: string,
): Promise<DropShareRecord[]> {
  await requireAdminSession();

  if (!dropId || typeof dropId !== "string") {
    return [];
  }

  const now = new Date();
  await db.dropShare.deleteMany({
    where: {
      dropId,
      expiresAt: { lte: now },
    },
  });

  const rows = await db.dropShare.findMany({
    where: { dropId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      dropId: true,
      encryptedKey: true,
      burnAfterRead: true,
      expiresAt: true,
      createdAt: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    dropId: row.dropId,
    encryptedKey: row.encryptedKey,
    burnAfterRead: row.burnAfterRead,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function revokeDropShareAction(
  shareId: string,
): Promise<{ success: boolean }> {
  await requireAdminSession();

  if (!shareId || typeof shareId !== "string") {
    throw new Error("Valid share ID is required.");
  }

  await db.dropShare.deleteMany({ where: { id: shareId } });
  return { success: true };
}
