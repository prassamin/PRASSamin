import type { VaultMetadata } from "@redenv/e2ee";
import { db } from "@/lib/db";
import { metatag } from "@/lib/metatag";
import { DropView } from "./view";

export const dynamic = "force-dynamic";

export const generateMetadata = () => {
  return metatag({
    title: "Encrypted Drop",
    description: "End-to-end encrypted drop box.",
    robots: "noindex, nofollow",
  });
};

async function getPublicVaultMetadata(): Promise<VaultMetadata | null> {
  try {
    const vaultRow = await db.dropVault.findUnique({
      where: { id: "default" },
      select: { vaultMetadata: true },
    });

    const raw = vaultRow?.vaultMetadata as Record<string, unknown> | undefined;
    const salt = typeof raw?.salt === "string" ? raw.salt : "";
    const encryptedMasterKey =
      typeof raw?.encryptedMasterKey === "string" ? raw.encryptedMasterKey : "";

    if (!salt || !encryptedMasterKey) return null;
    return { salt, encryptedMasterKey };
  } catch (error) {
    console.error("Failed to load drop vault metadata:", error);
    return null;
  }
}

export default async function DropPage() {
  const vaultMetadata = await getPublicVaultMetadata();

  return <DropView vaultMetadata={vaultMetadata} />;
}
