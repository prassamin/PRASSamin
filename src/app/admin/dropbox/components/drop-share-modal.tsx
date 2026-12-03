"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Switch, cn, toast } from "@heroui/react";
import type { Vault } from "@redenv/e2ee";
import { createDropShareEnvelope } from "@/lib/dropbox/crypto";
import {
  createDropShareAction,
  listDropSharesAction,
  revokeDropShareAction,
  type DropShareRecord,
} from "../actions";
import { formatDate, type DecryptedDropItem } from "../types";
import { LuX } from "react-icons/lu";

interface DropShareModalProps {
  item: DecryptedDropItem | null;
  vault: Vault | null;
  onClose: () => void;
  onSharesChanged?: (dropId: string, count: number) => void;
}

type ExpiryOption = {
  label: string;
  hours: number | null;
};

const EXPIRY_OPTIONS: ExpiryOption[] = [
  { label: "1h", hours: 1 },
  { label: "24h", hours: 24 },
  { label: "7d", hours: 168 },
  { label: "Never", hours: null },
];

export const DropShareModal: React.FC<DropShareModalProps> = ({
  item,
  vault,
  onClose,
  onSharesChanged,
}) => {
  const [expiresInHours, setExpiresInHours] = useState<number | null>(24);
  const [burnAfterRead, setBurnAfterRead] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeShares, setActiveShares] = useState<DropShareRecord[]>([]);
  const [sessionLinks, setSessionLinks] = useState<Record<string, string>>({});
  const [newShareIds, setNewShareIds] = useState<Record<string, boolean>>({});
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const onSharesChangedRef = useRef(onSharesChanged);
  useEffect(() => {
    onSharesChangedRef.current = onSharesChanged;
  }, [onSharesChanged]);

  const loadShares = useCallback(
    async (dropId: string) => {
      try {
        const shares = await listDropSharesAction(dropId);
        setActiveShares(shares);
        onSharesChangedRef.current?.(dropId, shares.length);

        if (vault) {
          const decryptedMap: Record<string, string> = {};
          await Promise.all(
            shares.map(async (share) => {
              if (!share.encryptedKey) return;
              try {
                const keyHex = await vault.decrypt(share.encryptedKey);
                decryptedMap[share.id] =
                  `${window.location.origin}/share/${share.id}#${keyHex}`;
              } catch {
                // Ignore if encrypted under an older vault
              }
            }),
          );
          setSessionLinks((prev) => ({ ...decryptedMap, ...prev }));
        }
      } catch {
        // Non-fatal: active share list is supplementary
      }
    },
    [vault],
  );

  useEffect(() => {
    if (!item) {
      setError(null);
      setShareNote("");
      setActiveShares([]);
      setNewShareIds({});
      return;
    }

    setError(null);
    setShareNote(item.meta?.note ?? "");
    setNewShareIds({});
    loadShares(item.record.id);
  }, [item, loadShares]);

  const itemLabel = item
    ? item.meta?.title ||
      item.meta?.fileName ||
      item.meta?.note ||
      `${item.meta?.kind ?? "drop"} item`
    : "Share Drop";

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!item?.meta) {
      setError("Cannot share an undecrypted item.");
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      const { meta, record } = item;
      const { encryptedData, shareKeyHex, burnTokenHash } =
        await createDropShareEnvelope(
          {
            kind: meta.kind,
            title: meta.title,
            note: shareNote.trim() || undefined,
            text: meta.text,
            fileName: meta.fileName,
            mimeType: meta.mimeType,
            fileSize: meta.fileSize,
            fileKeyHex: meta.fileKeyHex,
            fileUrl: record.fileUrl ?? undefined,
            chunks: meta.chunks,
            thumbDataUrl: meta.thumbDataUrl,
            createdAt: meta.createdAt,
          },
          burnAfterRead,
        );

      const encryptedKey = vault ? await vault.encrypt(shareKeyHex) : undefined;

      const created = await createDropShareAction({
        dropId: record.id,
        encryptedData,
        encryptedKey,
        burnAfterRead,
        burnTokenHash,
        expiresInHours,
      });

      const url = `${window.location.origin}/share/${created.id}#${shareKeyHex}`;
      setSessionLinks((prev) => ({ ...prev, [created.id]: url }));
      setNewShareIds((prev) => ({ ...prev, [created.id]: true }));
      await loadShares(record.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create share link.",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleRevoke(
    e: React.MouseEvent<HTMLButtonElement>,
    shareId: string,
  ) {
    e.stopPropagation();
    setRevokingId(shareId);
    try {
      await revokeDropShareAction(shareId);
      setActiveShares((prev) => {
        const next = prev.filter((s) => s.id !== shareId);
        if (item?.record.id) {
          onSharesChangedRef.current?.(item.record.id, next.length);
        }
        return next;
      });
      setSessionLinks((prev) => {
        if (!prev[shareId]) return prev;
        const next = { ...prev };
        delete next[shareId];
        return next;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to revoke share link.",
      );
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={Boolean(item)}
        onOpenChange={(open) => !open && !generating && onClose()}
        isDismissable={!generating}
        variant="opaque"
        data-lenis-prevent
      >
        <Modal.Container size="md" data-lenis-prevent>
          <Modal.Dialog
            data-lenis-prevent
            className="p-0! overflow-hidden rounded-[26px] bg-neutral-900/75 backdrop-blur-2xl border border-white/4 shadow-2xl text-foreground w-full max-w-lg mx-auto"
          >
            {/* Top Window Bar */}
            <div className="flex items-center justify-between px-4 pt-2.5 pb-2 select-none">
              <span className="text-xs font-medium text-neutral-400 font-inter truncate pr-4">
                {itemLabel}
              </span>
              <button
                type="button"
                onClick={onClose}
                disabled={generating}
                aria-label="Close"
                className="p-1 rounded-lg font-medium text-neutral-500 hover:text-white hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <LuX className="w-4 h-4"/>
              </button>
            </div>

            {/* Inner Inset Content Card */}
            <form
              onSubmit={handleGenerate}
              className="mx-2 mb-2 p-4 rounded-3xl bg-neutral-800/50 border border-white/5 flex flex-col gap-5 max-h-[80vh] overflow-y-auto"
            >
              <div className="space-y-1.5">
                <h3 className="text-xl sm:text-2xl font-bold font-rethink text-white tracking-tight leading-snug">
                  Share Drop
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
                  Encrypted with a fresh 256-bit key stored only in the URL
                  fragment. Revoking or burning a link keeps your original drop.
                </p>
              </div>

              <div className="space-y-3.5">
                {/* Optional recipient note */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="drop-share-note"
                    className="block text-xs font-medium text-neutral-300"
                  >
                    Note{" "}
                    <span className="text-neutral-500 font-normal">
                      (optional)
                    </span>
                  </label>
                  <textarea
                    id="drop-share-note"
                    rows={2}
                    value={shareNote}
                    onChange={(e) => setShareNote(e.target.value)}
                    disabled={generating}
                    placeholder="Add a note shown in the recipient's metadata panel..."
                    className="w-full rounded-xl border border-white/8 bg-white/4 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none transition-all focus:border-white/25 resize-none disabled:opacity-60"
                  />
                </div>

                {/* Expiry selector */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-neutral-300">
                    Expires After
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {EXPIRY_OPTIONS.map((opt) => {
                      const selected = expiresInHours === opt.hours;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          disabled={generating}
                          onClick={() => setExpiresInHours(opt.hours)}
                          className={cn(
                            "h-9 rounded-xl text-xs font-medium border transition-all cursor-pointer disabled:opacity-60",
                            selected
                              ? "bg-white/14 border-white/20 text-white"
                              : "bg-white/4 border-white/8 text-neutral-400 hover:bg-white/8 hover:text-white",
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Burn after read toggle */}
                <div
                  className={cn(
                    "w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-all",
                    burnAfterRead
                      ? "bg-amber-500/10 border-amber-500/20"
                      : "bg-white/4 border-white/8",
                  )}
                >
                  <Switch
                    size="sm"
                    isSelected={burnAfterRead}
                    isDisabled={generating}
                    onChange={setBurnAfterRead}
                    aria-label="Burn after read"
                    className="w-full"
                  >
                    <Switch.Content className="w-full justify-between">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-medium text-white">
                          Burn after read
                        </p>
                        <p className="text-[11px] text-neutral-400 mt-0.5">
                          Destroys the share link right after verified
                          decryption.
                        </p>
                      </div>
                      <Switch.Control className="[:not([data-selected])>&]:bg-neutral-600 [[data-selected]>&]:bg-amber-300">
                        <Switch.Thumb />
                      </Switch.Control>
                    </Switch.Content>
                  </Switch>
                </div>

                {error && (
                  <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                {/* Active share links */}
                {activeShares.length > 0 && (
                  <div className="space-y-2.5 pt-3 border-t border-white/6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-neutral-300">
                        Active Share Links
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/6 text-[11px] font-mono text-neutral-400">
                        {activeShares.length}
                      </span>
                    </div>

                    <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                      {activeShares.map((share) => {
                        const cachedFullUrl = sessionLinks[share.id];
                        const isNew = Boolean(newShareIds[share.id]);
                        return (
                          <div
                            key={share.id}
                            role="button"
                            tabIndex={0}
                            onClick={async () => {
                              if (!cachedFullUrl) {
                                toast.danger(
                                  "Key unavailable for this older share — generate a new link",
                                );
                                return;
                              }
                              await navigator.clipboard?.writeText(
                                cachedFullUrl,
                              );
                              toast.success("Share link copied to clipboard");
                            }}
                            onKeyDown={async (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                if (!cachedFullUrl) {
                                  toast.danger(
                                    "Key unavailable for this older share — generate a new link",
                                  );
                                  return;
                                }
                                await navigator.clipboard?.writeText(
                                  cachedFullUrl,
                                );
                                toast.success("Share link copied to clipboard");
                              }
                            }}
                            className={cn(
                              "group flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-xs transition-all cursor-pointer",
                              isNew
                                ? "bg-emerald-500/6 hover:bg-emerald-500/10 border-emerald-500/25 hover:border-emerald-500/40"
                                : "bg-white/3 hover:bg-white/6 border-white/8 hover:border-white/14",
                            )}
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1 min-w-0">
                                <span className="font-mono text-neutral-200 truncate">
                                  /share/{share.id}
                                </span>
                                {isNew && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/16 text-emerald-300 text-[10px] font-medium shrink-0">
                                    New
                                  </span>
                                )}
                                {share.burnAfterRead && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/16 text-amber-300 text-[10px] font-medium shrink-0">
                                    Burn
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                                <span>
                                  {share.expiresAt
                                    ? `Expires ${formatDate(share.expiresAt)}`
                                    : "Never expires"}
                                </span>
                                <span>·</span>
                                <span className="text-neutral-400 group-hover:text-neutral-300 transition-colors">
                                  {cachedFullUrl
                                    ? "Click to copy link"
                                    : "Key unavailable (legacy)"}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={revokingId === share.id}
                              onClick={(e) => handleRevoke(e, share.id)}
                              className="px-3 py-1.5 rounded-xl text-[11px] font-medium text-neutral-400 hover:text-red-300 hover:bg-red-500/15 border border-transparent hover:border-red-500/25 transition-all cursor-pointer disabled:opacity-50 shrink-0"
                            >
                              {revokingId === share.id
                                ? "Revoking..."
                                : "Revoke"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Actions Row (Right-Aligned) */}
              <div className="flex items-center justify-end gap-3 sm:gap-4 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={generating}
                  className="text-sm font-medium text-neutral-300 hover:text-white px-3 py-2 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  {Object.keys(newShareIds).length > 0 ? "Done" : "Cancel"}
                </button>

                <button
                  type="submit"
                  disabled={generating || !item?.meta}
                  className="rounded-full px-6 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
                >
                  <span>{generating ? "Encrypting..." : "Generate Link"}</span>
                </button>
              </div>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};
