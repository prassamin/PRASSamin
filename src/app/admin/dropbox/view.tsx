"use client";

import React, { useState, useCallback, useEffect } from "react";
import { Vault } from "@redenv/e2ee";
import { toast } from "@heroui/react";
import {
  LuEye,
  LuEyeOff,
  LuLoaderCircle,
  LuPlus,
  LuShieldCheck,
} from "react-icons/lu";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/providers/confirm-provider";
import {
  createDropVault,
  unlockDropVault,
  decryptDropMeta,
  decryptDropFile,
  decryptDropChunks,
} from "@/lib/dropbox/crypto";
import { createZipBlob, type ZipEntryInput } from "@/lib/dropbox/zip";
import { detectTypeFromBlob } from "@/lib/file-type";
import {
  createDropVaultAction,
  relinkDropVaultAction,
  resetDropVaultAction,
  deleteDropAction,
  deleteDropsBulkAction,
  type DropRecord,
  type DropVaultRecord,
} from "./actions";
import type { DecryptedDropItem, DropPreviewState } from "./types";
import { DropsHeader } from "./components/drops-header";
import { CreateVaultModal } from "./components/create-vault-modal";
import { DropMasonryGrid } from "./components/drop-masonry-grid";
import { DropMasonrySkeleton } from "./components/drop-masonry-skeleton";
import { DropPreviewModal } from "./components/drop-preview-modal";
import { DropShareModal } from "./components/drop-share-modal";
import { detectCodeLanguage } from "./components/drop-shiki-code";

interface DropsViewProps {
  initialVault: DropVaultRecord | null;
  initialAdminPassphrase: string | null;
  initialDrops: DropRecord[];
}

type VaultStatus =
  | "uninitialized"
  | "unlocking"
  | "decrypting"
  | "ready"
  | "unavailable";

export const DropsView: React.FC<DropsViewProps> = ({
  initialVault,
  initialAdminPassphrase,
  initialDrops,
}) => {
  const router = useRouter();
  const { confirm } = useConfirm();

  const [vaultRecord, setVaultRecord] = useState<DropVaultRecord | null>(
    initialVault,
  );
  const [drops, setDrops] = useState<DropRecord[]>(initialDrops);
  const [unlockedVault, setUnlockedVault] = useState<Vault | null>(null);
  const [decryptedItems, setDecryptedItems] = useState<DecryptedDropItem[]>([]);
  const [vaultStatus, setVaultStatus] = useState<VaultStatus>(() => {
    if (!initialVault) return "uninitialized";
    if (!initialAdminPassphrase) return "unavailable";
    return "unlocking";
  });

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [recoveryPassphrase, setRecoveryPassphrase] = useState("");
  const [showRecoveryPassphrase, setShowRecoveryPassphrase] = useState(false);
  const [isRelinking, setIsRelinking] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [copiedItemId, setCopiedItemId] = useState<string | null>(null);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<DropPreviewState | null>(
    null,
  );
  const [shareItem, setShareItem] = useState<DecryptedDropItem | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [isBulkDownloading, setIsBulkDownloading] = useState(false);

  useEffect(() => {
    setVaultRecord(initialVault);
    if (!initialVault) {
      setUnlockedVault(null);
      setDecryptedItems([]);
      setVaultStatus("uninitialized");
    } else if (!initialAdminPassphrase) {
      setUnlockedVault(null);
      setDecryptedItems([]);
      setVaultStatus("unavailable");
    }
  }, [initialVault, initialAdminPassphrase]);

  useEffect(() => {
    setDrops(initialDrops);
  }, [initialDrops]);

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
  }, [vaultRecord, initialAdminPassphrase, unlockedVault]);

  const decryptAllDrops = useCallback(
    async (activeVault: Vault, records: DropRecord[]) => {
      const items = await Promise.all(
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
      );
      return items;
    },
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
  }, [unlockedVault, drops, decryptAllDrops]);

  // Revoke in-memory object URL on preview close/unmount
  useEffect(() => {
    return () => {
      if (previewState?.url) {
        URL.revokeObjectURL(previewState.url);
      }
    };
  }, [previewState]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const handleCreateVault = async (
    passphrase: string,
    confirmPassphrase: string,
  ) => {
    if (isCreating) return;

    if (passphrase.length < 6) {
      toast.danger("Master passphrase must be at least 6 characters.");
      return;
    }
    if (passphrase !== confirmPassphrase) {
      toast.danger("Passphrases do not match.");
      return;
    }

    setIsCreating(true);
    try {
      const { vault, vaultMetadata, authHash } =
        await createDropVault(passphrase);
      const saved = await createDropVaultAction({
        vaultMetadata,
        authHash,
        passphrase,
      });

      setVaultRecord(saved);
      setUnlockedVault(vault);
      setVaultStatus("ready");
      setIsCreateModalOpen(false);
      router.refresh();
    } catch (err: any) {
      console.error("Create vault error:", err);
      toast.danger(err?.message || "Failed to create Drop Vault.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleRelinkVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultRecord || isRelinking) return;

    if (!recoveryPassphrase) {
      setRecoveryError("Enter your master passphrase.");
      return;
    }

    setIsRelinking(true);
    setRecoveryError(null);
    try {
      const vault = await unlockDropVault(
        recoveryPassphrase,
        vaultRecord.vaultMetadata,
      );
      await relinkDropVaultAction(recoveryPassphrase);

      setUnlockedVault(vault);
      setRecoveryPassphrase("");
      setVaultStatus("decrypting");
      toast.success("Vault re-linked with current server key.");
      router.refresh();
    } catch (err: any) {
      setRecoveryError(err?.message || "Incorrect master passphrase.");
    } finally {
      setIsRelinking(false);
    }
  };

  const handleResetVault = () => {
    confirm({
      title: "Reset Drop Vault?",
      description:
        "This permanently deletes the vault configuration, all encrypted drops, and all stored encrypted blobs. This cannot be undone.",
      isDanger: true,
      confirmText: "Reset Vault",
      onConfirm: async () => {
        try {
          await resetDropVaultAction();
          if (previewState?.url) {
            URL.revokeObjectURL(previewState.url);
          }
          setPreviewState(null);
          setUnlockedVault(null);
          setDecryptedItems([]);
          setVaultRecord(null);
          setDrops([]);
          setVaultStatus("uninitialized");
          router.refresh();
        } catch (err: any) {
          toast.danger(err?.message || "Failed to reset vault.");
        }
      },
    });
  };

  const handleDeleteDrop = (item: DecryptedDropItem) => {
    const label =
      item.meta?.title || item.meta?.fileName || "this encrypted drop";
    confirm({
      title: "Delete Drop?",
      description: `Permanently delete "${label}" from the database and storage?`,
      isDanger: true,
      confirmText: "Delete",
      onConfirm: async () => {
        try {
          const chunkIds = item.meta?.chunks?.map((c) => c.publicId);
          await deleteDropAction(item.record.id, chunkIds);
          setDrops((prev) => prev.filter((d) => d.id !== item.record.id));
          router.refresh();
        } catch (err: any) {
          toast.danger(err?.message || "Failed to delete drop.");
        }
      },
    });
  };

  const fetchAndDecryptFileBlob = async (item: DecryptedDropItem) => {
    const fileKeyHex = item.meta?.fileKeyHex;
    const mimeType = item.meta?.mimeType || "application/octet-stream";

    if (!fileKeyHex) {
      throw new Error("Missing file decryption key.");
    }

    const chunks = item.meta?.chunks;
    if (chunks && chunks.length > 0) {
      const ordered = [...chunks].sort((a, b) => a.index - b.index);
      const encryptedParts = await Promise.all(
        ordered.map(async (chunk) => {
          const res = await fetch(chunk.url);
          if (!res.ok) {
            throw new Error(`Failed to fetch slice #${chunk.index + 1}.`);
          }
          return res.arrayBuffer();
        }),
      );
      return decryptDropChunks(encryptedParts, fileKeyHex, mimeType);
    }

    if (!item.record.fileUrl) {
      throw new Error("Missing storage URL.");
    }

    const res = await fetch(item.record.fileUrl);
    if (!res.ok) {
      throw new Error("Failed to fetch encrypted blob from storage.");
    }
    const buffer = await res.arrayBuffer();
    return decryptDropFile(buffer, fileKeyHex, mimeType);
  };

  const handlePreviewFile = async (item: DecryptedDropItem) => {
    setBusyFileId(item.record.id);
    try {
      let blob = await fetchAndDecryptFileBlob(item);
      let resolvedMime =
        item.meta?.mimeType || blob.type || "application/octet-stream";

      if (!resolvedMime || resolvedMime === "application/octet-stream") {
        const detected = await detectTypeFromBlob(blob, item.meta?.fileName);
        if (detected.mime && detected.mime !== "application/octet-stream") {
          resolvedMime = detected.mime;
          blob = new Blob([blob], { type: resolvedMime });
        }
      }

      const url = URL.createObjectURL(blob);
      setPreviewState((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return {
          title: item.meta?.title || item.meta?.fileName || "File",
          mimeType: resolvedMime,
          url,
          fileName: item.meta?.fileName,
          fileSize: item.meta?.fileSize ?? item.record.fileBytes ?? undefined,
        };
      });
    } catch (err: any) {
      toast.danger(err?.message || "Failed to decrypt file.");
    } finally {
      setBusyFileId(null);
    }
  };

  const handleDownloadFile = async (item: DecryptedDropItem) => {
    setBusyFileId(item.record.id);
    try {
      const blob = await fetchAndDecryptFileBlob(item);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = item.meta?.fileName || `drop-${item.record.id}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.danger(err?.message || "Failed to download decrypted file.");
    } finally {
      setBusyFileId(null);
    }
  };

  const handleCopyText = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedItemId(id);
    setTimeout(() => {
      setCopiedItemId((cur) => (cur === id ? null : cur));
    }, 1800);
  };

  const selectedItems = decryptedItems.filter((item) =>
    selectedIds.has(item.record.id),
  );
  const downloadableSelected = selectedItems.filter(
    (item) =>
      (item.record.hasFile && Boolean(item.meta?.fileKeyHex)) ||
      (!item.record.hasFile && Boolean(item.meta?.text)),
  );
  const allSelected =
    decryptedItems.length > 0 && selectedItems.length === decryptedItems.length;

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
    setIsSelectionMode(false);
  };

  const handleToggleSelectionMode = () => {
    if (isSelectionMode || selectedIds.size > 0) {
      handleClearSelection();
    } else {
      setIsSelectionMode(true);
    }
  };

  const handleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(decryptedItems.map((i) => i.record.id)));
      setIsSelectionMode(true);
    }
  };

  const handleBulkDelete = () => {
    if (selectedItems.length === 0) return;
    const count = selectedItems.length;
    confirm({
      title: `Delete ${count} Drop${count > 1 ? "s" : ""}?`,
      description: `Permanently delete ${count} selected drop${count > 1 ? "s" : ""} from the database and storage? This cannot be undone.`,
      isDanger: true,
      confirmText: `Delete ${count}`,
      onConfirm: async () => {
        try {
          const payload = selectedItems.map((item) => ({
            id: item.record.id,
            extraPublicIds: item.meta?.chunks?.map((c) => c.publicId),
          }));
          const deletedSet = new Set(payload.map((p) => p.id));
          await deleteDropsBulkAction(payload);
          setDrops((prev) => prev.filter((d) => !deletedSet.has(d.id)));
          handleClearSelection();
          toast.success(`Deleted ${count} drop${count > 1 ? "s" : ""}.`);
          router.refresh();
        } catch (err: any) {
          toast.danger(err?.message || "Failed to delete selected drops.");
        }
      },
    });
  };

  const LANG_EXTENSION_MAP: Record<string, string> = {
    json: "json",
    cpp: "cpp",
    c: "c",
    rust: "rs",
    go: "go",
    java: "java",
    tsx: "tsx",
    typescript: "ts",
    jsx: "jsx",
    javascript: "js",
    python: "py",
    sql: "sql",
    html: "html",
    css: "css",
    bash: "sh",
  };

  const handleBulkDownload = async () => {
    if (downloadableSelected.length === 0 || isBulkDownloading) return;
    setIsBulkDownloading(true);
    try {
      const encoder = new TextEncoder();
      const entries: ZipEntryInput[] = [];
      for (const item of downloadableSelected) {
        setBusyFileId(item.record.id);
        try {
          if (item.record.hasFile && item.meta?.fileKeyHex) {
            const blob = await fetchAndDecryptFileBlob(item);
            entries.push({
              name: item.meta?.fileName || `drop-${item.record.id}`,
              data: blob,
            });
          } else if (item.meta?.text) {
            const lang = detectCodeLanguage(item.meta.text);
            const ext = (lang && LANG_EXTENSION_MAP[lang]) || "txt";
            const rawBase =
              item.meta.title?.trim() ||
              (item.meta.kind === "link" ? "link" : "note") +
                `-${item.record.id.slice(-6)}`;
            const safeBase =
              rawBase.replace(/[\\/:*?"<>|]+/g, "_").trim() ||
              `note-${item.record.id.slice(-6)}`;
            const fileName = safeBase.endsWith(`.${ext}`)
              ? safeBase
              : `${safeBase}.${ext}`;
            entries.push({
              name: fileName,
              data: encoder.encode(item.meta.text),
            });
          }
        } catch {
          toast.danger(
            `Failed to decrypt ${item.meta?.fileName || item.meta?.title || item.record.id}.`,
          );
        }
      }

      if (entries.length === 0) {
        return;
      }

      const zipBlob = await createZipBlob(entries);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dropbox-${new Date().toISOString().slice(0, 10)}.zip`;
      a.rel = "noopener";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 60_000);

      toast.success(
        `Zipped & downloaded ${entries.length} item${entries.length > 1 ? "s" : ""}.`,
      );
    } finally {
      setBusyFileId(null);
      setIsBulkDownloading(false);
    }
  };

  const handleSharesChanged = useCallback((dropId: string, count: number) => {
    setDecryptedItems((prev) =>
      prev.map((item) =>
        item.record.id === dropId && item.record.activeShareCount !== count
          ? {
              ...item,
              record: { ...item.record, activeShareCount: count },
            }
          : item,
      ),
    );
  }, []);

  return (
    <div className="space-y-6 sm:space-y-7 w-full">
      <DropsHeader
        hasVault={Boolean(vaultRecord)}
        isRefreshing={isRefreshing}
        canSelect={vaultStatus === "ready" && decryptedItems.length > 0}
        isSelectionMode={isSelectionMode || selectedIds.size > 0}
        selectedCount={selectedItems.length}
        downloadableCount={downloadableSelected.length}
        allSelected={allSelected}
        isBulkDownloading={isBulkDownloading}
        onOpenCreate={() => setIsCreateModalOpen(true)}
        onRefresh={handleRefresh}
        onResetVault={handleResetVault}
        onToggleSelectionMode={handleToggleSelectionMode}
        onSelectAll={handleSelectAll}
        onBulkDownload={handleBulkDownload}
        onBulkDelete={handleBulkDelete}
      />

      {vaultStatus === "uninitialized" && (
        <div className="py-10 flex items-center justify-center">
          <div className="relative w-full max-w-md rounded-[26px] border border-white/6 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden">
            {/* Specular Top Hairline Reflection */}
            <div
              className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
              aria-hidden="true"
            />

            {/* Top Window Bar */}
            <div className="flex items-center justify-between px-4 pt-3.5 pb-2 select-none">
              <span className="text-xs font-medium text-neutral-400 font-inter">
                Drop Vault Setup
              </span>
              <span className="text-[11px] text-neutral-500">
                End-to-end encrypted
              </span>
            </div>

            {/* Inner Inset Card */}
            <div className="mx-2 mb-2 p-6 rounded-3xl bg-neutral-800/50 border border-white/5 text-center space-y-5">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-neutral-200">
                <LuShieldCheck className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xl font-bold font-rethink text-white tracking-tight">
                  No drop vault yet
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
                  Set a master passphrase to start receiving end-to-end
                  encrypted drops without logging in on public devices.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
              >
                <LuPlus className="w-4 h-4" />
                <span>Create Vault</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <CreateVaultModal
        isOpen={isCreateModalOpen}
        isCreating={isCreating}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateVault}
      />

      {(vaultStatus === "unlocking" || vaultStatus === "decrypting") && (
        <DropMasonrySkeleton drops={drops} />
      )}

      {vaultStatus === "unavailable" && (
        <div className="py-10 flex items-center justify-center">
          <div className="relative w-full max-w-md rounded-[26px] border border-white/6 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden">
            {/* Specular Top Hairline Reflection */}
            <div
              className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
              aria-hidden="true"
            />

            {/* Inner Inset Content Card */}
            <form
              onSubmit={handleRelinkVault}
              className="m-2 p-4 sm:p-5 rounded-3xl bg-neutral-800/50 border border-white/5 flex flex-col gap-5"
            >
              <div className="space-y-1.5">
                <h3 className="text-xl font-bold font-rethink text-white tracking-tight leading-snug">
                  Re-link Drop Vault
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
                  Enter your master passphrase once to restore access to your{" "}
                  {drops.length} {drops.length === 1 ? "drop" : "drops"}.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="relink-vault-passphrase"
                  className="block text-xs font-medium text-neutral-300"
                >
                  Master Passphrase
                </label>
                <div className="relative">
                  <input
                    id="relink-vault-passphrase"
                    type={showRecoveryPassphrase ? "text" : "password"}
                    value={recoveryPassphrase}
                    onChange={(e) => {
                      setRecoveryPassphrase(e.target.value);
                      if (recoveryError) setRecoveryError(null);
                    }}
                    placeholder="Enter master passphrase"
                    autoComplete="current-password"
                    autoFocus
                    disabled={isRelinking}
                    className="h-10 w-full rounded-xl border border-white/8 bg-black/30 px-3.5 pr-10 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none transition-all focus:border-white/25 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRecoveryPassphrase((v) => !v)}
                    aria-label={
                      showRecoveryPassphrase
                        ? "Hide passphrase"
                        : "Show passphrase"
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-white cursor-pointer"
                  >
                    {showRecoveryPassphrase ? (
                      <LuEyeOff className="w-4 h-4" />
                    ) : (
                      <LuEye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {recoveryError && (
                  <p className="text-xs text-red-400 pt-0.5">{recoveryError}</p>
                )}
              </div>

              {/* Bottom Actions Row */}
              <div className="flex items-center justify-end pt-2">
                <button
                  type="submit"
                  disabled={isRelinking}
                  className="rounded-full px-6 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
                >
                  {isRelinking && (
                    <LuLoaderCircle className="size-4 animate-spin" />
                  )}
                  <span>Unlock</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {vaultStatus === "ready" && (
        <DropMasonryGrid
          items={decryptedItems}
          busyFileId={busyFileId}
          copiedItemId={copiedItemId}
          selectionMode={isSelectionMode || selectedIds.size > 0}
          selectedIds={selectedIds}
          onToggleSelect={handleToggleSelect}
          onPreviewFile={handlePreviewFile}
          onPreviewText={setPreviewState}
          onDownloadFile={handleDownloadFile}
          onCopyText={handleCopyText}
          onShareDrop={setShareItem}
          onDeleteDrop={handleDeleteDrop}
        />
      )}

      <DropPreviewModal
        previewState={previewState}
        onClose={() => setPreviewState(null)}
      />

      <DropShareModal
        item={shareItem}
        vault={unlockedVault}
        onClose={() => setShareItem(null)}
        onSharesChanged={handleSharesChanged}
      />
    </div>
  );
};

export default DropsView;
