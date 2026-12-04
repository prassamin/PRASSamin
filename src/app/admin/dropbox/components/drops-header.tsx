"use client";

import { cn, toast } from "@heroui/react";
import {
  LuCheck,
  LuDownload,
  LuLoaderCircle,
  LuPlus,
  LuRefreshCw,
  LuRotateCcw,
  LuTrash2,
  LuX,
} from "react-icons/lu";
import { useShallow } from "zustand/react/shallow";
import {
  buildBulkZipFromDrops,
  isDropDownloadable,
  triggerBrowserDownload,
} from "@/lib/dropbox/bulk-export";
import { useDropboxStore } from "../store/use-dropbox-store";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/providers/confirm-provider";
import { Tooltip } from "@/components/ui/tooltip";
import { deleteDropsBulkAction, resetDropVaultAction } from "../actions";

export const DropsHeader = () => {
  const {
    hasVault,
    isRefreshing,
    isSelectionMode,
    setIsCreateModalOpen,
    toggleSelectionMode,
    selectAll,
    hydrated,
    decryptedItems,
    vaultStatus,
    isBulkDownloading,
    selectedIds,
    setIsRefreshing,
    setIsBulkDownloading,
    setBusyFileId,
    clearSelection,
    removeDrops,
    resetVaultState,
  } = useDropboxStore(
    useShallow((s) => ({
      hasVault: Boolean(s.vaultRecord),
      isRefreshing: s.isRefreshing,
      isSelectionMode: s.isSelectionMode,
      setIsCreateModalOpen: s.setIsCreateModalOpen,
      toggleSelectionMode: s.toggleSelectionMode,
      selectAll: s.selectAll,
      hydrated: s.hydrated,
      decryptedItems: s.decryptedItems,
      vaultStatus: s.vaultStatus,
      isBulkDownloading: s.isBulkDownloading,
      selectedIds: s.selectedIds,
      setIsRefreshing: s.setIsRefreshing,
      setIsBulkDownloading: s.setIsBulkDownloading,
      setBusyFileId: s.setBusyFileId,
      clearSelection: s.clearSelection,
      removeDrops: s.removeDrops,
      resetVaultState: s.resetVaultState,
    })),
  );
  const router = useRouter();
  const { confirm } = useConfirm();

  const isLoaded =
    hydrated && vaultStatus !== "unlocking" && vaultStatus !== "decrypting";

  const canSelect = vaultStatus === "ready" && decryptedItems.length > 0;
  const selectionActive = isSelectionMode || selectedIds.size > 0;
  const selectedItems = decryptedItems.filter((item) =>
    selectedIds.has(item.record.id),
  );
  const selectedCount = selectedItems.length;
  const downloadableCount = selectedItems.filter(isDropDownloadable).length;
  const allSelected =
    decryptedItems.length > 0 && selectedCount === decryptedItems.length;

  const onRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const onResetVault = () => {
    confirm({
      title: "Reset Drop Vault?",
      description:
        "This permanently deletes the vault configuration, all encrypted drops, and all stored encrypted blobs. This cannot be undone.",
      isDanger: true,
      confirmText: "Reset Vault",
      onConfirm: async () => {
        try {
          await resetDropVaultAction();
          resetVaultState();
          router.refresh();
        } catch (err: any) {
          toast.danger(err?.message || "Failed to reset vault.");
        }
      },
    });
  };

  const onBulkDelete = () => {
    const selectedItems = decryptedItems.filter((item) =>
      selectedIds.has(item.record.id),
    );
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
          removeDrops(deletedSet);
          clearSelection();
          toast.success(`Deleted ${count} drop${count > 1 ? "s" : ""}.`);
          router.refresh();
        } catch (err: any) {
          toast.danger(err?.message || "Failed to delete selected drops.");
        }
      },
    });
  };

  const onBulkDownload = async () => {
    const downloadable = decryptedItems.filter(
      (item) => selectedIds.has(item.record.id) && isDropDownloadable(item),
    );
    if (downloadable.length === 0 || isBulkDownloading) return;

    setIsBulkDownloading(true);
    try {
      const result = await buildBulkZipFromDrops(downloadable, {
        onItemStart: (id) => setBusyFileId(id),
        onItemError: (item) =>
          toast.danger(
            `Failed to decrypt ${item.meta?.fileName || item.meta?.title || item.record.id}.`,
          ),
      });
      if (!result) return;

      triggerBrowserDownload(
        result.zipBlob,
        `dropbox-${new Date().toISOString().slice(0, 10)}.zip`,
      );
      toast.success(
        `Zipped & downloaded ${result.count} item${result.count > 1 ? "s" : ""}.`,
      );
    } finally {
      setBusyFileId(null);
      setIsBulkDownloading(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-1">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-3xl font-bold font-rethink text-white tracking-tight">
          Dropbox
        </h1>
        <p className="text-xs sm:text-sm text-neutral-400 font-inter mt-1.5 leading-relaxed">
          Receive and decrypt private notes, links, and files from anywhere.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:justify-end">
        {isLoaded && !hasVault && (
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
          >
            <LuPlus className="w-4 h-4" />
            <span>Create Vault</span>
          </button>
        )}

        {isLoaded && hasVault && selectionActive ? (
          <>
            <span className="text-xs font-medium text-neutral-300 px-1 whitespace-nowrap">
              {selectedCount} selected
            </span>

            <button
              type="button"
              onClick={selectAll}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white/4 border border-white/8 text-neutral-300 hover:text-white hover:bg-white/8 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{allSelected ? "Deselect all" : "Select all"}</span>
            </button>

            {downloadableCount > 0 && (
              <button
                type="button"
                disabled={isBulkDownloading}
                onClick={onBulkDownload}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white/8 border border-white/12 text-white hover:bg-white/14 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isBulkDownloading ? (
                  <LuLoaderCircle className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <LuDownload className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{isBulkDownloading ? "Zipping..." : "Download"}</span>
              </button>
            )}

            <button
              type="button"
              disabled={selectedCount === 0 || isBulkDownloading}
              onClick={onBulkDelete}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/15 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <LuTrash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Delete</span>
            </button>

            <button
              type="button"
              onClick={toggleSelectionMode}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white text-neutral-950 border border-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <LuX className="w-3.5 h-3.5 shrink-0" />
              <span>Cancel</span>
            </button>
          </>
        ) : (
          isLoaded &&
          hasVault && (
            <>
              {canSelect && (
                <button
                  type="button"
                  onClick={toggleSelectionMode}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/4 border border-white/8 text-neutral-300 hover:text-white hover:bg-white/8 text-xs font-medium transition-colors cursor-pointer"
                >
                  <LuCheck className="w-3.5 h-3.5" />
                  <span>Select</span>
                </button>
              )}

              <Tooltip content="Refresh drops" placement="top" noDelay>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/4 border border-white/8 text-neutral-300 hover:text-white hover:bg-white/8 text-xs font-medium transition-colors cursor-pointer"
                >
                  <LuRefreshCw
                    className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")}
                  />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </Tooltip>

              <button
                type="button"
                onClick={onResetVault}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/15 text-xs font-medium transition-colors cursor-pointer"
              >
                <LuRotateCcw className="w-3.5 h-3.5" />
                <span>Reset Vault</span>
              </button>
            </>
          )
        )}
      </div>
    </div>
  );
};
