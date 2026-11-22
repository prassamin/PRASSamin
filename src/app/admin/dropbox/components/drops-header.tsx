"use client";

import React from "react";
import { Button, cn } from "@heroui/react";
import { LuPlus, LuRefreshCw, LuRotateCcw } from "react-icons/lu";

interface DropsHeaderProps {
  hasVault: boolean;
  isRefreshing: boolean;
  onOpenCreate: () => void;
  onRefresh: () => void;
  onResetVault: () => void;
}

export const DropsHeader: React.FC<DropsHeaderProps> = ({
  hasVault,
  isRefreshing,
  onOpenCreate,
  onRefresh,
  onResetVault,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold font-rethink text-white tracking-tight">
          Dropbox
        </h1>
        <p className="text-xs sm:text-sm text-neutral-400 font-inter mt-1.5 leading-relaxed">
          Receive and decrypt private notes, links, and files from anywhere.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
        {!hasVault && (
          <Button
            type="button"
            onClick={onOpenCreate}
            className="bg-accent text-neutral-950 font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-xs hover:bg-accent/90 transition-all flex items-center gap-2 cursor-pointer"
          >
            <LuPlus className="w-4 h-4" />
            <span>Create Vault</span>
          </Button>
        )}

        {hasVault && (
          <>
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
        )}
      </div>
    </div>
  );
};
