"use client";

import React from "react";
import { Spinner, cn, toast } from "@heroui/react";
import {
  LuCheck,
  LuCopy,
  LuDownload,
  LuExternalLink,
  LuFile,
  LuFileAudio,
  LuFileText,
  LuImage,
  LuLink,
  LuShare2,
  LuShieldCheck,
  LuTrash2,
  LuVideo,
} from "react-icons/lu";
import { IoPlayOutline } from "react-icons/io5";
import { Tooltip } from "@/components/ui/tooltip";
import {
  detectTypeFromBlob,
  formatItemTypeLabel,
  isAudioMime,
  isImageMime,
  isVideoMime,
} from "@/lib/file-type";
import { formatBytes, formatDate, type DecryptedDropItem } from "../types";
import { DropCardThumbnail } from "./drop-card-thumbnail";
import { useShallow } from "zustand/react/shallow";
import { useDropboxStore } from "../store/use-dropbox-store";
import { deleteDropAction } from "../actions";
import { useConfirm } from "@/providers/confirm-provider";
import { useRouter } from "next/navigation";
import {
  fetchAndDecryptDropBlob,
  triggerBrowserDownload,
} from "@/lib/dropbox/bulk-export";

export const DropMasonryGrid = () => {
  const {
    items,
    busyFileId,
    copiedItemId,
    isSelectionMode,
    selectedIds,
    onToggleSelect,
    removeDrops,
    onShareDrop,
    setBusyFileId,
    setCopiedItemId,
    setPreviewState,
  } = useDropboxStore(
    useShallow((s) => ({
      items: s.decryptedItems,
      busyFileId: s.busyFileId,
      copiedItemId: s.copiedItemId,
      isSelectionMode: s.isSelectionMode,
      selectedIds: s.selectedIds,
      onToggleSelect: s.toggleSelect,
      setCopiedItemId: s.setCopiedItemId,
      setBusyFileId: s.setBusyFileId,
      setPreviewState: s.setPreviewState,
      removeDrops: s.removeDrops,
      onShareDrop: s.setShareItem,
    })),
  );
  const { confirm } = useConfirm();
  const router = useRouter();
  const selectionMode = isSelectionMode || selectedIds.size > 0;

  const onDeleteDrop = (item: DecryptedDropItem) => {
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
          removeDrops(new Set([item.record.id]));
          router.refresh();
        } catch (err: any) {
          toast.danger(err?.message || "Failed to delete drop.");
        }
      },
    });
  };

  const onPreviewFile = async (item: DecryptedDropItem) => {
    setBusyFileId(item.record.id);
    try {
      let blob = await fetchAndDecryptDropBlob(item);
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
      setPreviewState({
        title: item.meta?.title || item.meta?.fileName || "File",
        mimeType: resolvedMime,
        url,
        fileName: item.meta?.fileName,
        fileSize: item.meta?.fileSize ?? item.record.fileBytes ?? undefined,
      });
    } catch (err: any) {
      toast.danger(err?.message || "Failed to decrypt file.");
    } finally {
      setBusyFileId(null);
    }
  };

  const onDownloadFile = async (item: DecryptedDropItem) => {
    setBusyFileId(item.record.id);
    try {
      const blob = await fetchAndDecryptDropBlob(item);
      triggerBrowserDownload(
        blob,
        item.meta?.fileName || `drop-${item.record.id}`,
      );
    } catch (err: any) {
      toast.danger(err?.message || "Failed to download decrypted file.");
    } finally {
      setBusyFileId(null);
    }
  };

  const onCopyText = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedItemId(id);
    setTimeout(() => {
      setCopiedItemId((cur) => (cur === id ? null : cur));
    }, 1800);
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-muted/20 py-16 px-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-accent/10 text-accent flex items-center justify-center mb-4">
          <LuShieldCheck className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-white font-rethink">
          No drops yet
        </h3>
        <p className="text-xs sm:text-sm text-neutral-400 font-inter mt-1.5 max-w-sm mx-auto leading-relaxed">
          Open /dropbox from any device to send encrypted notes, links, or files
          here.
        </p>
      </div>
    );
  }

  return (
    <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-3.5">
      {items.map((item) => {
        const { record, meta, decryptError } = item;
        const isBusy = busyFileId === record.id;
        const isCopied = copiedItemId === record.id;
        const isSelected = selectedIds.has(record.id);
        const mime = meta?.mimeType || "";
        const isVideo = isVideoMime(mime, meta?.fileName);
        const isAudio = isAudioMime(mime, meta?.fileName);
        const isImage =
          meta?.kind === "image" || isImageMime(mime, meta?.fileName);

        const iconTone = isImage
          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
          : isVideo
            ? "bg-purple-500/10 border-purple-500/20 text-purple-400"
            : isAudio
              ? "bg-pink-500/10 border-pink-500/20 text-pink-400"
              : meta?.kind === "link"
                ? "bg-sky-500/10 border-sky-500/20 text-sky-400"
                : record.hasFile
                  ? "bg-white/5 border-white/10 text-neutral-300"
                  : "bg-amber-500/10 border-amber-500/20 text-amber-400";

        let linkHost = "";
        if (meta?.kind === "link" && meta.text) {
          try {
            linkHost = new URL(meta.text).hostname.replace(/^www\./, "");
          } catch {
            linkHost = "";
          }
        }

        const handleCardClick = () => {
          if (selectionMode) {
            onToggleSelect(record.id);
            return;
          }
          if (decryptError) return;
          if (record.hasFile && meta?.fileKeyHex) {
            if (!isBusy) onPreviewFile(item);
            return;
          }
          if (meta?.text && meta.kind !== "link") {
            setPreviewState({
              title: meta.title || "Decrypted Note",
              mimeType: "text/plain",
              textContent: meta.text,
            });
          }
        };

        const showInlineThumb =
          record.hasFile &&
          !decryptError &&
          !meta?.chunks?.length &&
          Boolean(record.fileUrl) &&
          Boolean(meta?.fileKeyHex) &&
          (isImage || isVideo || !mime || mime === "application/octet-stream");

        const hasVisualThumb = Boolean(
          !decryptError && (meta?.thumbDataUrl || showInlineThumb),
        );

        const KindIcon = isImage
          ? LuImage
          : isVideo
            ? LuVideo
            : isAudio
              ? LuFileAudio
              : mime === "application/pdf"
                ? LuFileText
                : LuFile;

        const typeBadge = formatItemTypeLabel(meta?.mimeType, meta?.fileName);

        return (
          <div
            key={record.id}
            onClick={handleCardClick}
            className={cn(
              "group relative break-inside-avoid mb-3.5 rounded-2xl border bg-neutral-900/60 hover:bg-neutral-900/90 transition-all duration-200 overflow-hidden flex flex-col",
              isSelected
                ? "border-accent/70 ring-2 ring-accent/35 bg-neutral-900/90"
                : "border-white/8 hover:border-white/18",
              (selectionMode ||
                ((record.hasFile || (meta?.text && meta.kind !== "link")) &&
                  !decryptError)) &&
                "cursor-pointer",
            )}
          >
            {/* Selection Checkbox */}
            <button
              type="button"
              aria-label={isSelected ? "Deselect drop" : "Select drop"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect(record.id);
              }}
              className={cn(
                "absolute top-2.5 left-2.5 z-10 w-6 h-6 rounded-lg border flex items-center justify-center transition-all cursor-pointer",
                isSelected
                  ? "bg-accent border-accent text-neutral-950 opacity-100 scale-100"
                  : selectionMode
                    ? "bg-black/75 border-white/25 text-transparent hover:border-white/50 opacity-100"
                    : "bg-black/75 border-white/25 text-transparent hover:border-white/50 opacity-0 group-hover:opacity-100",
              )}
            >
              <LuCheck className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
            {/* Low-res decrypted thumbnail (instant from encrypted metadata, or fallback for single-part) */}
            {!decryptError && meta?.thumbDataUrl ? (
              <div className="relative w-full bg-black/40 border-b border-white/6 overflow-hidden">
                <img
                  src={meta.thumbDataUrl}
                  alt={meta.title || meta.fileName || "Encrypted preview"}
                  className="w-full max-h-60 object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                {isVideo && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <div className="w-9 h-9 rounded-full bg-black/65 text-white flex items-center justify-center backdrop-blur-sm">
                      <IoPlayOutline className="w-4 h-4 translate-x-px" />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              showInlineThumb &&
              meta && (
                <DropCardThumbnail
                  record={record}
                  meta={meta}
                  isVideo={isVideo}
                />
              )
            )}

            {/* Card Body */}
            <div className={cn((!record.hasFile || !hasVisualThumb) && "p-4")}>
              {decryptError && (
                <p className="text-xs text-red-400">{decryptError}</p>
              )}

              {/* File Info Row (for PDFs, archives, audio, and files without an inline thumbnail) */}
              {!decryptError && record.hasFile && !hasVisualThumb && (
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "w-9 h-9 rounded-xl border flex items-center justify-center shrink-0",
                      iconTone,
                    )}
                  >
                    {isBusy ? (
                      <Spinner size="sm" color="current" />
                    ) : (
                      <KindIcon className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs sm:text-sm font-medium text-white wrap-break-word leading-snug">
                      {meta?.title || meta?.fileName || "Encrypted File"}
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/5 border border-white/8 text-neutral-300">
                        {typeBadge}
                      </span>
                      <span className="text-[11px] text-neutral-400 font-mono">
                        {formatBytes(meta?.fileSize ?? record.fileBytes)}
                      </span>
                      {meta?.chunks && meta.chunks.length > 1 && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-accent/10 border border-accent/20 text-accent">
                          {meta.chunks.length} parts
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Note / Text Content */}
              {!decryptError && meta?.text && meta.kind !== "link" && (
                <div className="space-y-1.5">
                  {meta.title && (
                    <p className="text-sm font-semibold text-white leading-snug">
                      {meta.title}
                    </p>
                  )}
                  <p className="text-xs sm:text-[13px] text-neutral-200 font-inter whitespace-pre-wrap wrap-break-word leading-relaxed line-clamp-14">
                    {meta.text}
                  </p>
                </div>
              )}

              {/* Link Card */}
              {!decryptError && meta?.kind === "link" && meta.text && (
                <a
                  href={meta.text}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/30 border border-white/8 hover:border-white/20 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        "w-8 h-8 rounded-lg border flex items-center justify-center shrink-0",
                        iconTone,
                      )}
                    >
                      <LuLink className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">
                        {meta.title || linkHost || "Saved Link"}
                      </p>
                      <p className="text-[11px] text-neutral-400 truncate">
                        {meta.text}
                      </p>
                    </div>
                  </div>
                  <LuExternalLink className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                </a>
              )}
            </div>

            {/* Footer: Date + Compact Actions */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="px-3.5 py-2 border-t border-white/5 bg-white/1.5 flex items-center justify-between gap-2"
            >
              <span className="text-[10px] text-neutral-500 truncate">
                {formatDate(record.createdAt)}
              </span>

              <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                {meta?.text && (
                  <Tooltip
                    content={isCopied ? "Copied" : "Copy"}
                    placement="top"
                    noDelay
                  >
                    <button
                      type="button"
                      aria-label="Copy"
                      onClick={() => onCopyText(record.id, meta.text || "")}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <LuCheck className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <LuCopy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </Tooltip>
                )}

                {record.hasFile && meta?.fileKeyHex && (
                  <Tooltip content="Download" placement="top" noDelay>
                    <span className="inline-flex">
                      <button
                        type="button"
                        aria-label="Download"
                        disabled={isBusy}
                        onClick={() => onDownloadFile(item)}
                        className="p-1.5 rounded-lg text-accent hover:bg-accent/15 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <LuDownload className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  </Tooltip>
                )}

                {meta && (
                  <Tooltip
                    content={
                      (record.activeShareCount ?? 0) > 0
                        ? `${record.activeShareCount} active share link${record.activeShareCount === 1 ? "" : "s"}`
                        : "Share"
                    }
                    placement="top"
                    noDelay
                  >
                    <button
                      type="button"
                      onClick={() => onShareDrop(item)}
                      aria-label="Share drop"
                      className={cn(
                        "relative p-1.5 rounded-lg transition-colors cursor-pointer",
                        (record.activeShareCount ?? 0) > 0
                          ? "text-emerald-400 hover:bg-emerald-500/15"
                          : "text-neutral-400 hover:text-accent hover:bg-accent/15",
                      )}
                    >
                      <LuShare2 className="w-3.5 h-3.5" />
                      {(record.activeShareCount ?? 0) > 0 && (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-400 ring-1 ring-neutral-900" />
                      )}
                    </button>
                  </Tooltip>
                )}

                <Tooltip content="Delete" placement="top" noDelay>
                  <button
                    type="button"
                    onClick={() => onDeleteDrop(item)}
                    aria-label="Delete drop"
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-red-500/15 transition-colors cursor-pointer"
                  >
                    <LuTrash2 className="w-3.5 h-3.5" />
                  </button>
                </Tooltip>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
