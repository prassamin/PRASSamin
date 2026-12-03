import { cache } from "react";
import type { VaultMetadata } from "@redenv/e2ee";
import { db } from "@/lib/db";
import { metatag } from "@/lib/metatag";
import { AdminBody } from "@/app/admin/components/admin-body";
import { unwrapAdminPassphrase } from "@/lib/dropbox/server-wrap";
import { DropsView } from "./view";
import type { DropRecord, DropVaultRecord } from "./actions";

export const dynamic = "force-dynamic";

const getDropsData = cache(
  async (): Promise<{
    vault: DropVaultRecord | null;
    adminPassphrase: string | null;
    drops: DropRecord[];
  }> => {
    try {
      const [vaultRow, dropRows, shareCounts] = await Promise.all([
        db.dropVault.findUnique({
          where: { id: "default" },
          select: {
            id: true,
            vaultMetadata: true,
            createdAt: true,
            updatedAt: true,
          },
        }),
        db.drop.findMany({
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            encryptedMeta: true,
            hasFile: true,
            filePublicId: true,
            fileUrl: true,
            fileBytes: true,
            createdAt: true,
          },
        }),
        db.dropShare.groupBy({
          by: ["dropId"],
          where: {
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          _count: { _all: true },
        }),
      ]);

      const shareCountMap = new Map(
        shareCounts.map((row) => [row.dropId, row._count._all]),
      );

      const rawMeta = vaultRow?.vaultMetadata as
        | (VaultMetadata & { adminWrappedPassphrase?: string })
        | undefined;

      const vault: DropVaultRecord | null =
        vaultRow && rawMeta
          ? {
              id: vaultRow.id,
              vaultMetadata: {
                salt: rawMeta.salt,
                encryptedMasterKey: rawMeta.encryptedMasterKey,
              },
              createdAt: vaultRow.createdAt.toISOString(),
              updatedAt: vaultRow.updatedAt.toISOString(),
            }
          : null;

      const adminPassphrase = rawMeta?.adminWrappedPassphrase
        ? unwrapAdminPassphrase(rawMeta.adminWrappedPassphrase)
        : null;

      const drops: DropRecord[] = dropRows.map((d) => ({
        id: d.id,
        encryptedMeta: d.encryptedMeta,
        hasFile: d.hasFile,
        filePublicId: d.filePublicId,
        fileUrl: d.fileUrl,
        fileBytes: d.fileBytes,
        activeShareCount: shareCountMap.get(d.id) ?? 0,
        createdAt: d.createdAt.toISOString(),
      }));

      return { vault, adminPassphrase, drops };
    } catch (error) {
      console.error("Failed to load drops:", error);
      return { vault: null, adminPassphrase: null, drops: [] };
    }
  },
);

export const generateMetadata = () => {
  return metatag({
    title: "Dropbox | Admin",
    robots: "noindex, nofollow",
  });
};

const AdminDropsPage = async () => {
  const { vault, adminPassphrase, drops } = await getDropsData();

  return (
    <AdminBody>
      <DropsView
        initialVault={vault}
        initialAdminPassphrase={adminPassphrase}
        initialDrops={drops}
      />
    </AdminBody>
  );
};

export default AdminDropsPage;
