"use client";

import { motion } from "framer-motion";
import type { BundledLanguage } from "shiki";
import { LuExternalLink, LuFile, LuLoader, LuPlay } from "react-icons/lu";
import type { DropSharePayload } from "@/lib/dropbox/crypto";
import { DropShikiCode } from "@/app/admin/dropbox/components/drop-shiki-code";
import { isAudioMime, isImageMime, isVideoMime } from "@/lib/file-type";

interface ShareContentStageProps {
  payload: DropSharePayload;
  hasFile: boolean;
  canPreviewFile: boolean;
  showPreview: boolean;
  previewUrl: string | null;
  previewText: string | null;
  fileProgress: string | null;
  mime: string;
  detectedLang: BundledLanguage | null;
}

export function ShareContentStage({
  payload,
  hasFile,
  canPreviewFile,
  showPreview,
  previewUrl,
  previewText,
  fileProgress,
  mime,
  detectedLang,
}: ShareContentStageProps) {
  return (
    <section className="rounded-3xl bg-neutral-950/75 border border-white/5 p-4 sm:p-5 flex flex-col min-h-90 lg:min-h-135 max-h-[80vh] overflow-hidden">
      {hasFile ? (
        showPreview && (previewUrl || previewText !== null) ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="flex-1 min-h-0 flex items-center justify-center overflow-hidden"
          >
            {previewText !== null ? (
              <div className="w-full h-full overflow-y-auto rounded-2xl bg-black/45 border border-white/8 p-4">
                <pre className="text-xs sm:text-sm font-mono text-neutral-200 whitespace-pre-wrap wrap-break-word leading-relaxed">
                  {previewText}
                </pre>
              </div>
            ) : previewUrl && isVideoMime(mime) ? (
              <video
                src={previewUrl}
                controls
                playsInline
                className="w-full h-full max-h-[70vh] rounded-2xl object-contain bg-black shadow-2xl"
              />
            ) : previewUrl && isImageMime(mime) ? (
              <img
                src={previewUrl}
                alt={payload.fileName || "Shared image"}
                className="max-w-full max-h-[70vh] rounded-2xl object-contain shadow-2xl"
              />
            ) : previewUrl && isAudioMime(mime) ? (
              <div className="w-full max-w-md rounded-2xl bg-neutral-900/80 border border-white/10 p-6 space-y-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-white/8 border border-white/10 flex items-center justify-center mx-auto text-neutral-200">
                  <LuPlay className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-white truncate">
                  {payload.fileName || "Audio file"}
                </p>
                <audio src={previewUrl} controls className="w-full" />
              </div>
            ) : previewUrl && mime === "application/pdf" ? (
              <iframe
                src={previewUrl}
                title={payload.fileName || "PDF preview"}
                className="w-full h-full min-h-120 rounded-2xl bg-white"
              />
            ) : null}
          </motion.div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 p-6">
            {payload.thumbDataUrl ? (
              <div className="relative max-w-sm w-full rounded-2xl overflow-hidden border border-white/10 bg-black/40 shadow-xl">
                <img
                  src={payload.thumbDataUrl}
                  alt={payload.fileName || "Encrypted preview"}
                  className="w-full max-h-64 object-cover opacity-70"
                />
              </div>
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-white/6 border border-white/10 flex items-center justify-center text-neutral-200">
                {canPreviewFile ? (
                  <LuLoader className="w-6 h-6 animate-spin" />
                ) : (
                  <LuFile className="w-6 h-6" />
                )}
              </div>
            )}

            <div className="space-y-1.5 max-w-sm">
              <p className="text-sm font-medium text-white">
                {canPreviewFile
                  ? fileProgress || "Decrypting media locally..."
                  : "Encrypted file ready to download"}
              </p>
              <p className="text-xs text-neutral-400">
                {canPreviewFile
                  ? "Decryption runs completely inside your browser."
                  : "This file type cannot be previewed inline. Use Download File to save it."}
              </p>
            </div>
          </div>
        )
      ) : payload.text ? (
        detectedLang ? (
          <div className="flex-1 min-h-0 rounded-2xl overflow-y-auto -m-4 sm:-m-5 p-4">
            <DropShikiCode code={payload.text} lang={detectedLang} />
          </div>
        ) : payload.kind === "link" ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 p-6">
            <div className="w-12 h-12 rounded-2xl bg-white/6 border border-white/10 flex items-center justify-center text-neutral-200">
              <LuExternalLink className="w-5 h-5" />
            </div>
            <div className="max-w-lg w-full rounded-2xl bg-black/40 border border-white/8 p-4">
              <p className="text-xs sm:text-sm font-mono text-neutral-200 break-all">
                {payload.text}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 rounded-2xl overflow-y-auto border border-white/8 bg-black/45 p-5">
            <pre className="text-xs sm:text-sm font-mono text-neutral-200 whitespace-pre-wrap wrap-break-word leading-relaxed">
              {payload.text}
            </pre>
          </div>
        )
      ) : (
        <div className="flex-1 flex items-center justify-center text-xs text-neutral-500">
          No previewable content.
        </div>
      )}
    </section>
  );
}
