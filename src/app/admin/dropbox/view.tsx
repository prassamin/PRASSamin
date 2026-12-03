"use client";

import React, { useCallback, useEffect } from "react";
import { Vault } from "@redenv/e2ee";
import { useShallow } from "zustand/react/shallow";
import { unlockDropVault, decryptDropMeta } from "@/lib/dropbox/crypto";
import { type DropRecord, type DropVaultRecord } from "./actions";
import type { DecryptedDropItem } from "./types";
import { useDropboxStore } from "./store/use-dropbox-store";
import { DropsHeader } from "./components/drops-header";
import { CreateVaultModal } from "./components/create-vault-modal";
import { DropMasonryGrid } from "./components/drop-masonry-grid";
import { DropMasonrySkeleton } from "./components/drop-masonry-skeleton";
import { DropPreviewModal } from "./components/drop-preview-modal";
import { DropShareModal } from "./components/drop-share-modal";
import { VaultSetupCard } from "./components/vault-setup-card";
import { VaultRecoveryCard } from "./components/vault-recovery-card";

interface DropsViewProps {
  initialVault: DropVaultRecord | null;
  initialAdminPassphrase: string | null;
  initialDrops: DropRecord[];
}

export const DropsView: React.FC<DropsViewProps> = ({
  initialVault,
  initialAdminPassphrase,
  initialDrops,
}) => {
  const {
    hydrated,
    vaultRecord,
    drops,
    unlockedVault,
    vaultStatus,
    hydrate,
    setUnlockedVault,
    setDecryptedItems,
    setVaultStatus,
    clearSensitiveMemory,
  } = useDropboxStore(
    useShallow((s) => ({
      hydrated: s.hydrated,
      vaultRecord: s.vaultRecord,
      drops: s.drops,
      unlockedVault: s.unlockedVault,
      vaultStatus: s.vaultStatus,
      hydrate: s.hydrate,
      setUnlockedVault: s.setUnlockedVault,
      setDecryptedItems: s.setDecryptedItems,
      setVaultStatus: s.setVaultStatus,
      clearSensitiveMemory: s.clearSensitiveMemory,
    })),
  );

  useEffect(() => {
    hydrate(initialVault, initialDrops, initialAdminPassphrase);
  }, [initialVault, initialDrops, initialAdminPassphrase, hydrate]);

  useEffect(() => {
    return () => {
      clearSensitiveMemory();
    };
  }, [clearSensitiveMemory]);

  // Automatically unlock vault inside the GitHub-authenticated admin panel
  useEffect(() => {
    if (!vaultRecord || !initialAdminPassphrase || unlockedVault) return;

    let cancelled = false;
    setVaultStatus("unlocking");

    unlockDropVault(initialAdminPassphrase, vaultRecord.vaultMetadata)
      .then((vault) => {
        if (cancelled) return;
        setUnlockedVault(vault);
        setVaultStatus("decrypting");
      })
      .catch((err) => {
        console.error("Failed to auto-unlock admin vault:", err);
        if (!cancelled) setVaultStatus("unavailable");
      });

    return () => {
      cancelled = true;
    };
  }, [
    vaultRecord,
    initialAdminPassphrase,
    unlockedVault,
    setUnlockedVault,
    setVaultStatus,
  ]);

  const decryptAllDrops = useCallback(
    async (activeVault: Vault, records: DropRecord[]) =>
      Promise.all(
        records.map(async (record): Promise<DecryptedDropItem> => {
          try {
            const meta = await decryptDropMeta(
              activeVault,
              record.encryptedMeta,
            );
            return { record, meta };
          } catch {
            return {
              record,
              meta: null,
              decryptError: "Unable to decrypt with this key.",
            };
          }
        }),
      ),
    [],
  );

  useEffect(() => {
    if (!unlockedVault) {
      setDecryptedItems([]);
      return;
    }

    let cancelled = false;
    setVaultStatus((prev) => (prev === "ready" ? "ready" : "decrypting"));

    decryptAllDrops(unlockedVault, drops).then((items) => {
      if (cancelled) return;
      setDecryptedItems(items);
      setVaultStatus("ready");
    });

    return () => {
      cancelled = true;
    };
  }, [
    unlockedVault,
    drops,
    decryptAllDrops,
    setDecryptedItems,
    setVaultStatus,
  ]);

  const effectiveStatus = hydrated
    ? vaultStatus
    : !initialVault
      ? "uninitialized"
      : !initialAdminPassphrase
        ? "unavailable"
        : "unlocking";

  return (
    <div className="space-y-6 sm:space-y-7 w-full">
      <DropsHeader />

      {effectiveStatus === "uninitialized" && <VaultSetupCard />}

      <CreateVaultModal />

      {(effectiveStatus === "unlocking" ||
        effectiveStatus === "decrypting") && (
        <DropMasonrySkeleton drops={hydrated ? drops : initialDrops} />
      )}

      {effectiveStatus === "unavailable" && <VaultRecoveryCard />}

      {effectiveStatus === "ready" && <DropMasonryGrid />}

      <DropPreviewModal />
      <DropShareModal />
    </div>
  );
};

export default DropsView;
