"use client";

import React from "react";
import { cn } from "@heroui/react";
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

interface DropsHeaderProps {
  hasVault: boolean;
  isRefreshing: boolean;
  canSelect?: boolean;
  isSelectionMode?: boolean;
  selectedCount?: number;
  downloadableCount?: number;
  allSelected?: boolean;
  isBulkDownloading?: boolean;
  onOpenCreate: () => void;
  onRefresh: () => void;
  onResetVault: () => void;
  onToggleSelectionMode?: () => void;
  onSelectAll?: () => void;
  onBulkDownload?: () => void;
  onBulkDelete?: () => void;
}

export const DropsHeader: React.FC<DropsHeaderProps> = ({
  hasVault,
  isRefreshing,
  canSelect = false,
  isSelectionMode = false,
  selectedCount = 0,
  downloadableCount = 0,
  allSelected = false,
  isBulkDownloading = false,
  onOpenCreate,
  onRefresh,
  onResetVault,
  onToggleSelectionMode,
  onSelectAll,
  onBulkDownload,
  onBulkDelete,
}) => {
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
        {!hasVault && (
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
          >
            <LuPlus className="w-4 h-4" />
            <span>Create Vault</span>
          </button>
        )}

        {hasVault && isSelectionMode ? (
          <>
            <span className="text-xs font-medium text-neutral-300 px-1 whitespace-nowrap">
              {selectedCount} selected
            </span>

            {onSelectAll && (
              <button
                type="button"
                onClick={onSelectAll}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white/4 border border-white/8 text-neutral-300 hover:text-white hover:bg-white/8 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{allSelected ? "Deselect all" : "Select all"}</span>
              </button>
            )}

            {downloadableCount > 0 && onBulkDownload && (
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
                <span>
                  {isBulkDownloading ? "Zipping..." : "Download"}
                </span>
              </button>
            )}

            {onBulkDelete && (
              <button
                type="button"
                disabled={selectedCount === 0 || isBulkDownloading}
                onClick={onBulkDelete}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/15 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              >
                <LuTrash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Delete</span>
              </button>
            )}

            {onToggleSelectionMode && (
              <button
                type="button"
                onClick={onToggleSelectionMode}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white text-neutral-950 border border-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <LuX className="w-3.5 h-3.5 shrink-0" />
                <span>Cancel</span>
              </button>
            )}
          </>
        ) : (
          hasVault && (
            <>
              {canSelect && onToggleSelectionMode && (
                <button
                  type="button"
                  onClick={onToggleSelectionMode}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/4 border border-white/8 text-neutral-300 hover:text-white hover:bg-white/8 text-xs font-medium transition-colors cursor-pointer"
                >
                  <LuCheck className="w-3.5 h-3.5" />
                  <span>Select</span>
                </button>
              )}

              <button
                type="button"
                onClick={onRefresh}
                title="Refresh drops"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/4 border border-white/8 text-neutral-300 hover:text-white hover:bg-white/8 text-xs font-medium transition-colors cursor-pointer"
              >
                <LuRefreshCw
                  className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")}
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>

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
