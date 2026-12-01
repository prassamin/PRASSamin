"use client";

import React from "react";
import {
  LuArrowLeft,
  LuSave,
  LuLoaderCircle,
  LuArrowRight,
  LuFileText,
} from "react-icons/lu";
import { Tabs } from "@heroui/react";
import { useShallow } from "zustand/react/shallow";
import { useMdxStudio } from "../mdx-studio-context";
import { useMdxStudioStore } from "../store/use-mdx-studio-store";
import { AnimatePresence, motion } from "framer-motion";
import { DraftStatus } from "./draft-status";

export const StudioHeader: React.FC = React.memo(() => {
  const {
    isSaving,
    save,
    closeStudio,
    activeTab,
    goToTab,
    hasInformationTab,
    saveButton,
    draftId,
    hasDraftSupport,
    isSavingDraft,
    saveDraft,
  } = useMdxStudio(
    useShallow((s) => ({
      isSaving: s.isSaving,
      save: s.save,
      closeStudio: s.closeStudio,
      activeTab: s.activeTab,
      goToTab: s.goToTab,
      hasInformationTab: s.hasInformationTab,
      saveButton: s.saveButton,
      draftId: s.draftId,
      hasDraftSupport: s.hasDraftSupport,
      isSavingDraft: s.isSavingDraft,
      saveDraft: s.saveDraft,
    })),
  );

  const isContinue = hasInformationTab && activeTab === "details";

  return (
    <header className="h-16 shrink-0 px-4 sm:px-6 flex items-center justify-between gap-4 z-40 select-none">
      {/* Left: Back button */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={closeStudio}
          className="flex items-center gap-2 p-2 sm:px-3 sm:py-1.5 rounded-xl bg-white/4 border border-white/8 text-xs font-medium text-neutral-300 hover:text-white hover:bg-white/8 transition-colors cursor-pointer shrink-0"
        >
          <LuArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Back</span>
        </button>
      </div>

      {/* Center: Stage Stepper (Only when an Information tab is provided) */}
      {hasInformationTab && (
        <Tabs
          className="w-full max-w-md"
          onSelectionChange={(s) => goToTab(s as any)}
          selectedKey={activeTab}
        >
          <Tabs.ListContainer className="bg-muted">
            <Tabs.List aria-label="Studio Navigation">
              {[
                { id: "details", title: "Information" },
                { id: "builder", title: "Content" },
              ].map((tab) => (
                <Tabs.Tab
                  key={tab.id}
                  id={tab.id}
                  className="text-muted-foreground data-selected:text-white"
                >
                  {tab.title}
                  <Tabs.Indicator className="bg-background/50" />
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>
      )}

      {/* Right: Draft status/action + Save & Return button */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {hasDraftSupport &&
          (draftId ? (
            <DraftStatus />
          ) : (
            <button
              type="button"
              disabled={isSavingDraft || isSaving}
              onClick={() => void saveDraft()}
              title="Save current work as a draft"
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-neutral-200 hover:text-white hover:bg-white/10 font-medium text-xs sm:text-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {isSavingDraft ? (
                <LuLoaderCircle className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LuFileText className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Save as Draft</span>
            </button>
          ))}

        {saveButton ? (
          typeof saveButton === "function" ? (
            saveButton(useMdxStudioStore.getState())
          ) : (
            saveButton
          )
        ) : (
          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              if (isContinue) {
                return goToTab("builder");
              }
              save();
            }}
            className="flex items-center gap-2 px-4 sm:px-5 py-1.5 rounded-xl bg-accent text-neutral-950 font-semibold text-xs sm:text-sm hover:bg-accent/90 transition-all shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isContinue ? "continue" : isSaving ? "saving" : "save"}
                initial={{ opacity: 0, x: -6, scale: 0.85 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 6, scale: 0.85 }}
                transition={{
                  duration: 0.18,
                  ease: "easeOut",
                }}
                className="flex items-center gap-2"
              >
                {isContinue ? (
                  <>
                    <LuArrowRight className="w-4 h-4" />
                    <span>Continue</span>
                  </>
                ) : isSaving ? (
                  <>
                    <LuLoaderCircle className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <LuSave className="w-4 h-4" />
                    <span>Save</span>
                  </>
                )}
              </motion.span>
            </AnimatePresence>
          </button>
        )}
      </div>
    </header>
  );
});
StudioHeader.displayName = "StudioHeader";

export default StudioHeader;
