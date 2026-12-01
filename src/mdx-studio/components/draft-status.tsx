"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LuCloud, LuCloudAlert, LuCheck } from "react-icons/lu";
import { Spinner, cn } from "@heroui/react";
import { useShallow } from "zustand/react/shallow";
import { Tooltip } from "@/components/ui/tooltip";
import { useMdxStudio } from "../mdx-studio-context";

type DraftSaveStatus = "saved" | "unsaved" | "saving" | "error";

export const DraftStatus: React.FC = () => {
  const {
    isSaving,
    isSavingDraft,
    hasUnsavedDraftChanges,
    lastDraftSavedAt,
    draftSaveError,
    saveDraft,
  } = useMdxStudio(
    useShallow((s) => ({
      isSaving: s.isSaving,
      isSavingDraft: s.isSavingDraft,
      hasUnsavedDraftChanges: s.hasUnsavedDraftChanges,
      lastDraftSavedAt: s.lastDraftSavedAt,
      draftSaveError: s.draftSaveError,
      saveDraft: s.saveDraft,
    })),
  );

  const saveStatus: DraftSaveStatus = isSavingDraft
    ? "saving"
    : draftSaveError
      ? "error"
      : hasUnsavedDraftChanges
        ? "unsaved"
        : "saved";

  const [timeAgo, setTimeAgo] = React.useState<string>("");

  React.useEffect(() => {
    if (!lastDraftSavedAt) {
      setTimeAgo("");
      return;
    }

    const update = () => {
      const elapsedSec = Math.max(
        0,
        Math.floor((Date.now() - lastDraftSavedAt) / 1000),
      );
      if (elapsedSec < 5) {
        setTimeAgo("just now");
      } else if (elapsedSec < 60) {
        setTimeAgo(`${elapsedSec}s ago`);
      } else if (elapsedSec < 3600) {
        const mins = Math.floor(elapsedSec / 60);
        const secs = elapsedSec % 60;
        setTimeAgo(secs === 0 ? `${mins}m ago` : `${mins}m ${secs}s ago`);
      } else {
        const hours = Math.floor(elapsedSec / 3600);
        const mins = Math.floor((elapsedSec % 3600) / 60);
        setTimeAgo(`${hours}h ${mins}m ago`);
      }
    };

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [lastDraftSavedAt]);

  const tooltipContent = (
    <div className="flex flex-col gap-0.5 text-left text-[11px] leading-tight select-none">
      <div className="font-semibold text-foreground">
        {saveStatus === "saving"
          ? "Saving draft to database..."
          : saveStatus === "unsaved"
            ? "Unsaved draft changes"
            : saveStatus === "error"
              ? "Draft sync error"
              : "All draft changes saved"}
      </div>
      <div className="text-[10px] text-muted-foreground">
        {saveStatus === "error"
          ? draftSaveError || "Could not save draft. Click to retry."
          : saveStatus === "unsaved"
            ? "Changes will save automatically, or click to save now"
            : timeAgo
              ? `Last saved ${timeAgo}`
              : "Draft automatically syncs to your database"}
      </div>
    </div>
  );

  return (
    <Tooltip
      delay={200}
      closeDelay={100}
      content={tooltipContent}
      contentProps={{
        className: "p-2.5 rounded-lg",
      }}
    >
      <button
        type="button"
        disabled={isSavingDraft || isSaving}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void saveDraft();
        }}
        aria-label={`Draft sync status: ${saveStatus}`}
        className={cn(
          "group relative flex h-7 items-center gap-1.5 rounded-lg px-2 text-xs transition-all duration-200 select-none disabled:opacity-70",
          saveStatus === "error"
            ? "cursor-pointer text-danger hover:bg-danger/10"
            : saveStatus === "saving"
              ? "cursor-wait text-warning hover:text-warning/80"
              : saveStatus === "unsaved"
                ? "cursor-pointer text-muted-foreground hover:text-foreground hover:bg-white/6"
                : "cursor-pointer text-emerald-400 hover:text-emerald-300 hover:bg-white/6",
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {saveStatus === "saving" && (
            <motion.div
              key="saving"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-1.5"
            >
              <Spinner size="sm" color="current" className="size-3.5" />
              <span className="hidden md:inline font-medium text-[11px]">
                Saving...
              </span>
            </motion.div>
          )}

          {saveStatus === "unsaved" && (
            <motion.div
              key="unsaved"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-1.5"
            >
              <span className="relative flex size-3.5 items-center justify-center">
                <LuCloud className="size-3.5 transition-colors" />
                <span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-accent ring-1 ring-background" />
              </span>
              <span className="hidden md:inline font-medium text-[11px] transition-colors">
                Unsaved
              </span>
            </motion.div>
          )}

          {saveStatus === "saved" && (
            <motion.div
              key="saved"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-1.5"
            >
              <span className="relative flex size-3.5 items-center justify-center">
                <LuCloud className="size-3.5 transition-colors" />
                <LuCheck className="absolute -bottom-0.5 -right-0.5 size-2 stroke-[3] rounded-full bg-background text-emerald-400" />
              </span>
              <span className="hidden md:inline font-medium text-[11px] transition-colors">
                Saved
              </span>
            </motion.div>
          )}

          {saveStatus === "error" && (
            <motion.div
              key="error"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-1.5"
            >
              <LuCloudAlert className="size-3.5" />
              <span className="hidden md:inline font-semibold text-[11px]">
                Error
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </button>
    </Tooltip>
  );
};

export default DraftStatus;
