import { create } from "zustand";
import type { Vault } from "@redenv/e2ee";
import type { DropRecord, DropVaultRecord } from "../actions";
import type { DecryptedDropItem, DropPreviewState } from "../types";

export type VaultStatus =
  | "uninitialized"
  | "unavailable"
  | "unlocking"
  | "decrypting"
  | "ready";

interface DropboxState {
  hydrated: boolean;
  vaultRecord: DropVaultRecord | null;
  drops: DropRecord[];
  unlockedVault: Vault | null;
  decryptedItems: DecryptedDropItem[];
  vaultStatus: VaultStatus;

  isRefreshing: boolean;
  isCreateModalOpen: boolean;
  isCreating: boolean;
  isBulkDownloading: boolean;

  copiedItemId: string | null;
  busyFileId: string | null;
  previewState: DropPreviewState | null;
  shareItem: DecryptedDropItem | null;

  isSelectionMode: boolean;
  selectedIds: Set<string>;
}

interface DropboxActions {
  hydrate: (
    vault: DropVaultRecord | null,
    drops: DropRecord[],
    adminPassphrase: string | null,
  ) => void;
  setVaultRecord: (vault: DropVaultRecord | null) => void;
  setDrops: (drops: DropRecord[]) => void;
  setUnlockedVault: (vault: Vault | null) => void;
  setDecryptedItems: (items: DecryptedDropItem[]) => void;
  setVaultStatus: (
    status: VaultStatus | ((prev: VaultStatus) => VaultStatus),
  ) => void;

  setIsRefreshing: (val: boolean) => void;
  setIsCreateModalOpen: (val: boolean) => void;
  setIsCreating: (val: boolean) => void;
  setIsBulkDownloading: (val: boolean) => void;

  setCopiedItemId: (
    val: string | null | ((prev: string | null) => string | null),
  ) => void;
  setBusyFileId: (val: string | null) => void;
  setPreviewState: (
    val:
      | DropPreviewState
      | null
      | ((prev: DropPreviewState | null) => DropPreviewState | null),
  ) => void;
  setShareItem: (item: DecryptedDropItem | null) => void;

  toggleSelect: (id: string) => void;
  toggleSelectionMode: () => void;
  selectAll: () => void;
  clearSelection: () => void;

  updateShareCount: (dropId: string, count: number) => void;
  removeDrops: (ids: Set<string>) => void;
  resetVaultState: () => void;
  clearSensitiveMemory: () => void;
}

export type DropboxStore = DropboxState & DropboxActions;

const INITIAL_STATE: DropboxState = {
  hydrated: false,
  vaultRecord: null,
  drops: [],
  unlockedVault: null,
  decryptedItems: [],
  vaultStatus: "uninitialized",
  isRefreshing: false,
  isCreateModalOpen: false,
  isCreating: false,
  isBulkDownloading: false,
  copiedItemId: null,
  busyFileId: null,
  previewState: null,
  shareItem: null,
  isSelectionMode: false,
  selectedIds: new Set<string>(),
};

export const useDropboxStore = create<DropboxStore>((set, get) => ({
  ...INITIAL_STATE,

  hydrate: (vault, drops, adminPassphrase) =>
    set((state) => {
      if (!vault) {
        return {
          hydrated: true,
          vaultRecord: null,
          drops,
          unlockedVault: null,
          decryptedItems: [],
          vaultStatus: "uninitialized",
        };
      }
      if (!adminPassphrase) {
        return {
          hydrated: true,
          vaultRecord: vault,
          drops,
          unlockedVault: null,
          decryptedItems: [],
          vaultStatus: "unavailable",
        };
      }
      return {
        hydrated: true,
        vaultRecord: vault,
        drops,
        vaultStatus: state.unlockedVault ? state.vaultStatus : "unlocking",
      };
    }),

  setVaultRecord: (vaultRecord) => set({ vaultRecord }),
  setDrops: (drops) => set({ drops }),
  setUnlockedVault: (unlockedVault) => set({ unlockedVault }),
  setDecryptedItems: (decryptedItems) => set({ decryptedItems }),
  setVaultStatus: (status) =>
    set((state) => ({
      vaultStatus:
        typeof status === "function" ? status(state.vaultStatus) : status,
    })),

  setIsRefreshing: (isRefreshing) => set({ isRefreshing }),
  setIsCreateModalOpen: (isCreateModalOpen) => set({ isCreateModalOpen }),
  setIsCreating: (isCreating) => set({ isCreating }),
  setIsBulkDownloading: (isBulkDownloading) => set({ isBulkDownloading }),

  setCopiedItemId: (val) =>
    set((state) => ({
      copiedItemId: typeof val === "function" ? val(state.copiedItemId) : val,
    })),
  setBusyFileId: (busyFileId) => set({ busyFileId }),
  setPreviewState: (val) =>
    set((state) => {
      const next = typeof val === "function" ? val(state.previewState) : val;
      if (state.previewState?.url && state.previewState.url !== next?.url) {
        URL.revokeObjectURL(state.previewState.url);
      }
      return { previewState: next };
    }),
  setShareItem: (shareItem) => set({ shareItem }),

  toggleSelect: (id) =>
    set((state) => {
      const next = new Set(state.selectedIds);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return { selectedIds: next };
    }),

  toggleSelectionMode: () => {
    const { isSelectionMode, selectedIds } = get();
    if (isSelectionMode || selectedIds.size > 0) {
      set({ isSelectionMode: false, selectedIds: new Set() });
    } else {
      set({ isSelectionMode: true });
    }
  },

  selectAll: () =>
    set((state) => {
      const allSelected =
        state.decryptedItems.length > 0 &&
        state.selectedIds.size === state.decryptedItems.length;
      if (allSelected) {
        return { selectedIds: new Set() };
      }
      return {
        selectedIds: new Set(state.decryptedItems.map((i) => i.record.id)),
        isSelectionMode: true,
      };
    }),

  clearSelection: () =>
    set({ isSelectionMode: false, selectedIds: new Set() }),

  updateShareCount: (dropId, count) =>
    set((state) => {
      let changed = false;
      const next = state.decryptedItems.map((item) => {
        if (
          item.record.id === dropId &&
          item.record.activeShareCount !== count
        ) {
          changed = true;
          return {
            ...item,
            record: { ...item.record, activeShareCount: count },
          };
        }
        return item;
      });
      return changed ? { decryptedItems: next } : state;
    }),

  removeDrops: (ids) =>
    set((state) => ({
      drops: state.drops.filter((d) => !ids.has(d.id)),
      decryptedItems: state.decryptedItems.filter(
        (item) => !ids.has(item.record.id),
      ),
    })),

  resetVaultState: () =>
    set((state) => {
      if (state.previewState?.url) {
        URL.revokeObjectURL(state.previewState.url);
      }
      return {
        ...INITIAL_STATE,
        vaultStatus: "uninitialized",
      };
    }),

  clearSensitiveMemory: () =>
    set((state) => {
      if (state.previewState?.url) {
        URL.revokeObjectURL(state.previewState.url);
      }
      return {
        hydrated: false,
        unlockedVault: null,
        decryptedItems: [],
        previewState: null,
        shareItem: null,
        selectedIds: new Set(),
        isSelectionMode: false,
      };
    }),
}));
