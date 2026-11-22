"use server";

import { revalidatePath } from "next/cache";
import { createHash, timingSafeEqual } from "node:crypto";
import type { VaultMetadata } from "@redenv/e2ee";
import { Prisma } from "~/generated/prisma/client";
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
