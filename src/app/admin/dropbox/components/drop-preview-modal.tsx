"use client";

import React, { useMemo } from "react";
import { Modal } from "@heroui/react";
import { LuCopy, LuDownload, LuX } from "react-icons/lu";
import { formatBytes } from "../types";
import { DropShikiCode, detectCodeLanguage } from "./drop-shiki-code";
import { useDropboxStore } from "../store/use-dropbox-store";

export const DropPreviewModal: React.FC = () => {
  const previewState = useDropboxStore((s) => s.previewState);
  const onClose = () => useDropboxStore.getState().setPreviewState(null);
  const detectedLang = useMemo(() => {
    if (!previewState?.textContent) return null;
    return detectCodeLanguage(previewState.textContent);
  }, [previewState?.textContent]);

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={Boolean(previewState)}
        onOpenChange={(open) => !open && onClose()}
        variant="opaque"
        data-lenis-prevent
      >
        <Modal.Container size="lg" data-lenis-prevent>
          <Modal.Dialog
            data-lenis-prevent
            className="p-0! overflow-hidden rounded-[26px] bg-neutral-900/85 backdrop-blur-2xl border border-white/6 shadow-2xl text-foreground w-full max-w-3xl max-h-[88vh] flex flex-col mx-auto"
          >
            {previewState && (
              <>
                {/* Top Window Bar */}
                <div className="flex items-center justify-between px-4 pt-3.5 pb-2 select-none gap-3 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-medium text-neutral-300 font-inter truncate">
                      {previewState.title}
                    </span>
                    {previewState.fileSize ? (
                      <span className="text-[11px] text-neutral-500 font-mono shrink-0">
                        {formatBytes(previewState.fileSize)}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {previewState.url && (
                      <a
                        href={previewState.url}
                        download={previewState.fileName || "decrypted-file"}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-medium text-white transition-colors"
                      >
                        <LuDownload className="size-3" />
                        <span>Download</span>
                      </a>
                    )}
                    {previewState.textContent && (
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(
                            previewState.textContent || "",
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-medium text-white transition-colors cursor-pointer"
                      >
                        <LuCopy className="size-3" />
                        <span>Copy</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close"
                      className="size-6 rounded-lg text-neutral-500 hover:text-white hover:bg-white/5 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <LuX className="size-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inner Inset Preview Surface */}
                <div
                  data-lenis-prevent
                  onWheel={(e) => e.stopPropagation()}
                  className={
                    previewState.textContent
                      ? "mx-2 mb-2 p-4 rounded-3xl bg-neutral-950/70 border border-white/5 flex-1 min-h-0 max-h-[75vh] overflow-y-auto overflow-x-hidden overscroll-contain block"
                      : "mx-2 mb-2 p-4 rounded-3xl bg-neutral-950/70 border border-white/5 flex-1 min-h-0 max-h-[75vh] overflow-y-auto overflow-x-hidden overscroll-contain flex items-center justify-center"
                  }
                >
                  {previewState.textContent ? (
                    detectedLang ? (
                      <DropShikiCode
                        code={previewState.textContent}
                        lang={detectedLang}
                      />
                    ) : (
                      <pre
                        data-lenis-prevent
                        className="w-full text-[13px] text-neutral-200 font-mono whitespace-pre-wrap wrap-break-word leading-relaxed"
                      >
                        {previewState.textContent}
                      </pre>
                    )
                  ) : previewState.mimeType.startsWith("image/") &&
                    previewState.url ? (
                    <img
                      src={previewState.url}
                      alt={previewState.title}
                      className="max-w-full max-h-[68vh] rounded-xl object-contain"
                    />
                  ) : previewState.mimeType.startsWith("video/") &&
                    previewState.url ? (
                    <video
                      src={previewState.url}
                      controls
                      autoPlay
                      className="max-w-full max-h-[68vh] rounded-xl"
                    />
                  ) : previewState.mimeType.startsWith("audio/") &&
                    previewState.url ? (
                    <audio
                      src={previewState.url}
                      controls
                      autoPlay
                      className="w-full max-w-md my-6"
                    />
                  ) : previewState.mimeType === "application/pdf" &&
                    previewState.url ? (
                    <iframe
                      src={previewState.url}
                      title={previewState.title}
                      className="w-full h-[68vh] rounded-xl border border-white/8"
                    />
                  ) : (
                    <div className="text-center space-y-3 py-10">
                      <p className="text-xs text-neutral-400">
                        Preview not available for{" "}
                        <code className="text-neutral-200">
                          {previewState.mimeType}
                        </code>
                        .
                      </p>
                      {previewState.url && (
                        <a
                          href={previewState.url}
                          download={previewState.fileName || "decrypted-file"}
                          className="inline-flex items-center gap-2 rounded-full px-5 py-2 bg-white text-neutral-950 font-semibold text-xs hover:bg-neutral-200 transition-colors"
                        >
                          <LuDownload className="w-3.5 h-3.5" />
                          <span>Download File</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};
