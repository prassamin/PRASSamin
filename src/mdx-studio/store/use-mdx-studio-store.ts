"use client";

import React from "react";
import { create } from "zustand";
import { stringify } from "yaml";
import { toast } from "@heroui/react";
import { OpenStudioOptions, MdxStudioContextValue, StudioTab } from "../types";
import { MdxBlockType } from "../builder/types";

function computeFrontmatter(
  customFrontmatter: string | null,
  includeMetadata: boolean,
  metadata: Record<string, any>,
  getMetadata: (() => Record<string, any>) | null,
): string {
  if (customFrontmatter !== null) return customFrontmatter;
  if (!includeMetadata) return "";
  const meta = getMetadata
    ? getMetadata()
    : Object.keys(metadata).length > 0
      ? metadata
      : {};
  if (!meta || Object.keys(meta).length === 0) return "";
  return `---\n${stringify(meta, {
    lineWidth: 80,
    defaultStringType: "QUOTE_DOUBLE",
    defaultKeyType: "PLAIN",
  })}---`;
}

function normalizeUploadLocation(loc?: string): string {
  if (!loc || !loc.trim()) return "pras/portfolio/images";
  const trimmed = loc.trim().replace(/^\/+|\/+$/g, "");
  if (trimmed.startsWith("pras/portfolio")) return trimmed;
  return `pras/portfolio/${trimmed}`;
}

let currentInsertBlockListener:
  | ((type: MdxBlockType, props?: Record<string, any>) => void)
  | null = null;

export interface MdxStudioStoreState extends MdxStudioContextValue {
  informationSlot:
    | React.ReactNode
    | ((controller: MdxStudioContextValue) => React.ReactNode)
    | null;
  includeMetadata: boolean;
  onSaveCallback: ((mdx: string) => Promise<void> | void) | null;
  onSaveDraftCallback:
    | ((payload: {
        draftId: string | null;
        mdx: string;
        metadata: Record<string, any>;
      }) => Promise<string | void> | string | void)
    | null;
  onCloseCallback: (() => void) | null;
  getMetadataCallback: (() => Record<string, any>) | null;
  onMetadataChangeCallback: ((metadata: Record<string, any>) => void) | null;
  registerInsertBlockListener: (
    fn: ((type: MdxBlockType, props?: Record<string, any>) => void) | null,
  ) => void;
}

export const useMdxStudioStore = create<MdxStudioStoreState>((set, get) => ({
  isOpen: false,
  title: "MDX Studio",
  documentName: undefined,
  activeTab: "builder",
  hasInformationTab: false,
  informationSlot: null,
  saveButton: null,
  mdx: "",
  isSaving: false,
  frontmatter: "",
  uploadLocation: "pras/portfolio/images",
  customFrontmatter: null as unknown as any,
  metadata: {},
  includeMetadata: false,
  draftId: null,
  hasDraftSupport: false,
  isSavingDraft: false,
  hasUnsavedDraftChanges: false,
  lastDraftSavedAt: null,
  draftSaveError: null,
  draftAutoSaveIntervalMs: 5000,
  onSaveCallback: null,
  onSaveDraftCallback: null,
  onCloseCallback: null,
  getMetadataCallback: null,
  onMetadataChangeCallback: null,

  setMdx: (mdx: string) => {
    const state = get();
    if (state.mdx === mdx) return;
    set({
      mdx,
      ...(state.hasDraftSupport ? { hasUnsavedDraftChanges: true } : {}),
    });
  },

  goToTab: (tab: StudioTab) => {
    set({ activeTab: tab });
  },

  setFrontmatter: (fm: string) => {
    const state = get();
    set({
      frontmatter: fm,
      ...(state.hasDraftSupport ? { hasUnsavedDraftChanges: true } : {}),
    });
  },

  setCustomFrontmatter: (fm: string | null) => {
    const state = get();
    set({
      frontmatter: computeFrontmatter(
        fm,
        state.includeMetadata,
        state.metadata,
        state.getMetadataCallback,
      ),
      ...(state.hasDraftSupport ? { hasUnsavedDraftChanges: true } : {}),
    });
  },

  setMetadata: (
    metaOrUpdater:
      | Record<string, any>
      | ((prev: Record<string, any>) => Record<string, any>),
  ) => {
    const state = get();
    const nextMeta =
      typeof metaOrUpdater === "function"
        ? metaOrUpdater(state.metadata)
        : metaOrUpdater;
    set({
      metadata: nextMeta,
      frontmatter: computeFrontmatter(
        null,
        state.includeMetadata,
        nextMeta,
        state.getMetadataCallback,
      ),
      ...(state.hasDraftSupport ? { hasUnsavedDraftChanges: true } : {}),
    });
  },

  onMetadataChange: (meta: Record<string, any>) => {
    const state = get();
    set({
      metadata: meta,
      ...(state.hasDraftSupport ? { hasUnsavedDraftChanges: true } : {}),
    });
    state.onMetadataChangeCallback?.(meta);
  },

  registerInsertBlockListener: (fn) => {
    currentInsertBlockListener = fn;
  },

  insertBlock: (type: MdxBlockType, props?: Record<string, any>) => {
    currentInsertBlockListener?.(type, props);
  },

  openStudio: (options: OpenStudioOptions) => {
    const initialMeta =
      options.initialMetadata ??
      (options.getMetadata ? options.getMetadata() : {});
    const includeMeta = Boolean(options.includeMetadata);
    const getMeta = options.getMetadata || null;
    const fm = computeFrontmatter(null, includeMeta, initialMeta, getMeta);

    set({
      isOpen: true,
      title: options.title || "MDX Studio",
      documentName: options.documentName,
      mdx: options.initialMdx || "",
      metadata: initialMeta,
      includeMetadata: includeMeta,
      frontmatter: fm,
      informationSlot: options.informationSlot ?? null,
      hasInformationTab: Boolean(options.informationSlot),
      saveButton:
        typeof options.saveButton === "function" || options.saveButton
          ? options.saveButton
          : null,
      onSaveCallback: options.onSave,
      onSaveDraftCallback: options.onSaveDraft || null,
      onCloseCallback: options.onClose || null,
      getMetadataCallback: getMeta,
      onMetadataChangeCallback: options.onMetadataChange || null,
      isSaving: false,
      draftId: options.draftId ?? null,
      hasDraftSupport: Boolean(options.onSaveDraft),
      isSavingDraft: false,
      hasUnsavedDraftChanges: false,
      lastDraftSavedAt: null,
      draftSaveError: null,
      draftAutoSaveIntervalMs: options.draftAutoSaveIntervalMs ?? 5000,
      activeTab: options.informationSlot ? "details" : "builder",
      uploadLocation: normalizeUploadLocation(options.uploadLocation),
    });
  },

  closeStudio: () => {
    const state = get();
    const onClose = state.onCloseCallback;

    if (
      state.draftId &&
      state.hasUnsavedDraftChanges &&
      state.onSaveDraftCallback &&
      !state.isSavingDraft
    ) {
      const latestMeta = state.getMetadataCallback
        ? state.getMetadataCallback()
        : state.metadata;
      void Promise.resolve(
        state.onSaveDraftCallback({
          draftId: state.draftId,
          mdx: state.mdx,
          metadata: latestMeta,
        }),
      ).catch((err) => {
        console.error("Failed to flush draft on close:", err);
      });
    }

    set({
      isOpen: false,
      informationSlot: null,
      hasInformationTab: false,
      saveButton: null,
      onSaveCallback: null,
      onSaveDraftCallback: null,
      onCloseCallback: null,
      includeMetadata: false,
      getMetadataCallback: null,
      onMetadataChangeCallback: null,
      frontmatter: "",
      metadata: {},
      draftId: null,
      hasDraftSupport: false,
      isSavingDraft: false,
      hasUnsavedDraftChanges: false,
      lastDraftSavedAt: null,
      draftSaveError: null,
      draftAutoSaveIntervalMs: 5000,
      uploadLocation: "pras/portfolio/images",
    });
    currentInsertBlockListener = null;
    onClose?.();
  },

  saveDraft: async (options?: { silent?: boolean }) => {
    const state = get();
    if (!state.onSaveDraftCallback || state.isSavingDraft) {
      return state.draftId;
    }

    const snapshotMdx = state.mdx;
    const snapshotMetaRef = state.metadata;
    const latestMeta = state.getMetadataCallback
      ? state.getMetadataCallback()
      : state.metadata;

    set({ isSavingDraft: true, draftSaveError: null });
    try {
      const result = await state.onSaveDraftCallback({
        draftId: state.draftId,
        mdx: snapshotMdx,
        metadata: latestMeta,
      });

      const nextDraftId =
        typeof result === "string" && result.trim().length > 0
          ? result.trim()
          : state.draftId;

      const latest = get();
      const unchangedDuringSave =
        latest.mdx === snapshotMdx && latest.metadata === snapshotMetaRef;

      set({
        draftId: nextDraftId,
        lastDraftSavedAt: Date.now(),
        draftSaveError: null,
        hasUnsavedDraftChanges: unchangedDuringSave
          ? false
          : latest.hasUnsavedDraftChanges,
      });

      if (!options?.silent) {
        toast.success("Draft saved");
      }

      return nextDraftId;
    } catch (err: any) {
      console.error("Studio draft save error:", err);
      const message = err?.message || "Failed to save draft";
      set({ draftSaveError: message });
      if (!options?.silent) {
        toast.danger(message);
      }
      return state.draftId;
    } finally {
      set({ isSavingDraft: false });
    }
  },

  save: async () => {
    const state = get();
    if (!state.onSaveCallback) return;
    set({ isSaving: true });
    try {
      let compiled = state.mdx;
      const hasFm = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.test(compiled);
      if (!hasFm && state.frontmatter) {
        compiled = `${state.frontmatter}\n\n${compiled}`;
      }
      await state.onSaveCallback(compiled);
      get().closeStudio();
    } catch (err: any) {
      console.error("Studio save error:", err);
      toast.danger(err.message || "Failed to save content");
    } finally {
      set({ isSaving: false });
    }
  },
}));
