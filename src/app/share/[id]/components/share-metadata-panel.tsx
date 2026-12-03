"use client";

import {
  LuCheck,
  LuCopy,
  LuDownload,
  LuExternalLink,
  LuLoader,
  LuMessageSquare,
  LuShieldCheck,
} from "react-icons/lu";
import type { DropSharePayload } from "@/lib/dropbox/crypto";
import { formatBytes, formatDate } from "@/app/admin/dropbox/types";
import type { ShareMeta } from "../types";

interface ShareMetadataPanelProps {
  payload: DropSharePayload;
  shareMeta: ShareMeta | null;
  typeLabel: string;
  displayTitle: string;
  hasFile: boolean;
  mime: string;
  burned: boolean;
  fileBusy: boolean;
  fileError: string | null;
  copied: boolean;
  safeExternalUrl: string | null;
  onDownloadFile: () => void;
  onCopyText: (text: string) => void;
}

export function ShareMetadataPanel({
  payload,
  shareMeta,
  typeLabel,
  displayTitle,
  hasFile,
  mime,
  burned,
  fileBusy,
  fileError,
  copied,
  safeExternalUrl,
  onDownloadFile,
  onCopyText,
}: ShareMetadataPanelProps) {
  return (
    <aside className="not-lg:order-2 rounded-3xl bg-neutral-800/50 border border-white/5 p-5 flex flex-col justify-between gap-6">
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/6 border border-white/8 text-[11px] font-medium text-neutral-300">
            <LuShieldCheck className="w-3 h-3 text-emerald-400" />
            <span>{typeLabel}</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold font-rethink text-white tracking-tight leading-snug wrap-break-word">
            {displayTitle}
          </h1>
        </div>

        {payload.note && (
          <div className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] px-3.5 py-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">
              <LuMessageSquare className="w-3 h-3 shrink-0" />
              <span>Note</span>
            </div>
            <p className="text-xs sm:text-sm text-neutral-100 font-inter leading-relaxed whitespace-pre-wrap wrap-break-word">
              {payload.note}
            </p>
          </div>
        )}

        {/* Metadata List */}
        <div className="rounded-2xl bg-black/25 border border-white/5 divide-y divide-white/5 text-xs">
          {hasFile && payload.fileName && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="text-neutral-500 shrink-0">File</span>
              <span className="font-mono text-neutral-200 truncate text-right">
                {payload.fileName}
              </span>
            </div>
          )}

          {hasFile && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="text-neutral-500 shrink-0">Size</span>
              <span className="font-mono text-neutral-200 text-right">
                {formatBytes(payload.fileSize)}
                {payload.chunks && payload.chunks.length > 1
                  ? ` · ${payload.chunks.length} parts`
                  : ""}
              </span>
            </div>
          )}

          {hasFile && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="text-neutral-500 shrink-0">MIME</span>
              <span className="font-mono text-neutral-300 truncate text-right">
                {mime}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <span className="text-neutral-500 shrink-0">Created</span>
            <span className="text-neutral-200 text-right">
              {formatDate(payload.createdAt)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <span className="text-neutral-500 shrink-0">Expires</span>
            <span className="text-neutral-200 text-right">
              {shareMeta?.expiresAt ? formatDate(shareMeta.expiresAt) : "Never"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <span className="text-neutral-500 shrink-0">Policy</span>
            <span
              className={
                burned
                  ? "text-amber-300 font-medium text-right"
                  : shareMeta?.burnAfterRead
                    ? "text-amber-300 text-right"
                    : "text-neutral-200 text-right"
              }
            >
              {burned
                ? "Burned on server"
                : shareMeta?.burnAfterRead
                  ? "Burn after read"
                  : "Standard share"}
            </span>
          </div>
        </div>
      </div>

      {/* Left Column Actions */}
      <div className="space-y-3 pt-2 border-t border-white/5">
        {fileError && (
          <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
            {fileError}
          </p>
        )}

        {hasFile && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={fileBusy}
              onClick={onDownloadFile}
              className="w-full rounded-full py-2.5 px-5 bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 shadow-md shadow-white/10"
            >
              {fileBusy ? (
                <LuLoader className="w-4 h-4 animate-spin" />
              ) : (
                <LuDownload className="w-4 h-4" />
              )}
              <span>{fileBusy ? "Decrypting..." : "Download File"}</span>
            </button>
          </div>
        )}

        {!hasFile && payload.text && (
          <div className="flex flex-col gap-2">
            {safeExternalUrl && (
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full rounded-full py-2.5 px-5 bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-sm transition-all active:scale-95 flex items-center justify-center gap-2 shadow-md shadow-white/10"
              >
                <LuExternalLink className="w-4 h-4" />
                <span>Open Link</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => onCopyText(payload.text || "")}
              className={
                safeExternalUrl
                  ? "w-full rounded-full py-2.5 px-5 bg-white/8 hover:bg-white/14 border border-white/10 text-white font-medium text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-2"
                  : "w-full rounded-full py-2.5 px-5 bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-sm transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2 shadow-md shadow-white/10"
              }
            >
              {copied ? (
                <>
                  <LuCheck className="w-4 h-4 text-emerald-500" />
                  <span>Copied to Clipboard</span>
                </>
              ) : (
                <>
                  <LuCopy className="w-4 h-4" />
                  <span>{safeExternalUrl ? "Copy URL" : "Copy Content"}</span>
                </>
              )}
            </button>
          </div>
        )}

        {burned && (
          <p className="text-[11px] text-amber-300/80 text-center leading-relaxed pt-1">
            This link has been destroyed on the server. Keep this tab open if
            you still need the content.
          </p>
        )}
      </div>
    </aside>
  );
}
