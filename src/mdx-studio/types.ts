import React from "react";
import { MdxBlockType } from "./builder/types";

export type StudioTab = "details" | "builder";

export interface OpenStudioOptions {
  title: string;
  documentName?: string;
  initialMdx?: string;
  /**
   * Optional custom component slot for the "Information" tab.
   * If omitted, the studio skips the Information tab and directly shows the MDX builder.
   */
  informationSlot?:
    | React.ReactNode
    | ((controller: MdxStudioContextValue) => React.ReactNode);
  /**
   * Optional custom save button that replaces the default Save/Continue
   * button in the studio header. Pass a React node, or a function receiving
   * the studio controller (to access save(), isSaving, closeStudio, etc.).
   */
  saveButton?:
    | React.ReactNode
    | ((controller: MdxStudioContextValue) => React.ReactNode);
  /**
   * When true, on save the studio prepends a YAML frontmatter block built
   * from `getMetadata()` to the MDX body:
   *
   *   ---
   *   <metadata>
   *   ---
   *
   *   <body>
   *
   * When false (default) the body is saved as-is.
   */
  includeMetadata?: boolean;
  /**
   * Function returning the metadata object to serialize into frontmatter.
   * Called at save time when `includeMetadata` is true (so the latest form
   * state is always used).
   */
  getMetadata?: () => Record<string, any>;
  /**
   * Optional initial metadata object (e.g. initial form state).
   */
  initialMetadata?: Record<string, any>;
  /**
   * Optional callback when metadata is edited directly inside the code editor
   * (e.g. changing title, tags, description in YAML frontmatter).
   */
  onMetadataChange?: (metadata: Record<string, any>) => void;
  /**
   * Called when user saves from the studio header or via controller.save().
   * Receives the compiled MDX string.
   */
  /**
   * Target storage folder where media uploaded in this studio session will be stored.
   * Can be a full path ('pras/portfolio/blogs') or shorthand ('blogs').
   * @default "pras/portfolio/images"
   */
  uploadLocation?: string;
  /**
   * Optional draft ID if this studio session is editing an existing draft.
   * When present (or once returned by `onSaveDraft`), changes auto-save on an interval.
   */
  draftId?: string | null;
  /**
   * Auto-save interval in milliseconds when carrying a draft.
   * @default 5000
   */
  draftAutoSaveIntervalMs?: number;
  /**
   * Optional handler to save or auto-save the current session as a draft.
   * Return the draft ID (e.g. when creating a new draft) so subsequent auto-saves
   * update the same draft record.
   */
  onSaveDraft?: (payload: {
    draftId: string | null;
    mdx: string;
    metadata: Record<string, any>;
  }) => Promise<string | void> | string | void;
  onSave: (compiledMdx: string) => Promise<void> | void;
  onClose?: () => void;
}

export interface MdxStudioContextValue {
  isOpen: boolean;
  title: string;
  documentName?: string;
  activeTab: StudioTab;
  goToTab: (tab: StudioTab) => void;
  hasInformationTab: boolean;
  mdx: string;
  setMdx: (mdx: string) => void;
  insertBlock: (type: MdxBlockType, props?: Record<string, any>) => void;
  isSaving: boolean;
  save: () => Promise<void>;
  closeStudio: () => void;
  openStudio: (options: OpenStudioOptions) => void;
  /** Current storage upload folder (e.g. 'pras/portfolio/blogs' or 'pras/portfolio/images'). */
  uploadLocation: string;
  /** Custom save button slot (node or controller function) or null for default. */
  saveButton: React.ReactNode | ((controller: MdxStudioContextValue) => React.ReactNode) | null;
  /**
   * Pre-serialized YAML frontmatter block (`---…---`) reflecting the current
   * metadata when `includeMetadata` is enabled. Empty string otherwise.
   */
  frontmatter: string;
  setFrontmatter: (frontmatter: string) => void;
  metadata: Record<string, any>;
  setMetadata: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  setCustomFrontmatter: (frontmatter: string | null) => void;
  onMetadataChange?: (metadata: Record<string, any>) => void;
  /** Active draft ID when editing or after saving as draft. */
  draftId: string | null;
  /** Whether draft saving is configured for this studio session. */
  hasDraftSupport: boolean;
  /** True while a manual or automatic draft save is in flight. */
  isSavingDraft: boolean;
  /** True when content or metadata has changed since the last draft save. */
  hasUnsavedDraftChanges: boolean;
  /** Timestamp (ms) of the last successful draft save in this session. */
  lastDraftSavedAt: number | null;
  /** Last draft save error message, if any. */
  draftSaveError: string | null;
  /** Auto-save interval in milliseconds when carrying a draft. */
  draftAutoSaveIntervalMs: number;
  /** Save or update the current session as a draft without closing the studio. */
  saveDraft: (options?: { silent?: boolean }) => Promise<string | null>;
}

export interface MdxStudioModalProps {
  informationSlot?:
    | React.ReactNode
    | ((controller: MdxStudioContextValue) => React.ReactNode)
    | null;
  insertBlockListenerRef?: React.MutableRefObject<
    ((type: MdxBlockType, props?: Record<string, any>) => void) | null
  >;
}
