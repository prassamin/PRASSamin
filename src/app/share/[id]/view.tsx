"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  decryptDropChunks,
  decryptDropFile,
  decryptDropShareEnvelope,
  type DropSharePayload,
} from "@/lib/dropbox/crypto";
import { detectCodeLanguage } from "@/app/admin/dropbox/components/drop-shiki-code";
import {
  formatItemTypeLabel,
  isAudioMime,
  isImageMime,
  isVideoMime,
} from "@/lib/file-type";
import type { ShareApiResponse, ShareMeta } from "./types";
import { ShareTopBar } from "./components/share-top-bar";
import {
  ShareErrorCard,
  ShareLoadingCard,
} from "./components/share-status-card";
import { ShareMetadataPanel } from "./components/share-metadata-panel";
import { ShareContentStage } from "./components/share-content-stage";

interface ShareViewProps {
  shareId: string;
}

export default function ShareView({ shareId }: ShareViewProps) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shareMeta, setShareMeta] = useState<ShareMeta | null>(null);
  const [payload, setPayload] = useState<DropSharePayload | null>(null);
  const [burned, setBurned] = useState(false);
  const [copied, setCopied] = useState(false);

  const [fileBusy, setFileBusy] = useState(false);
  const [fileProgress, setFileProgress] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [decryptedBlob, setDecryptedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const burnSentRef = useRef(false);
  const autoPreviewTriggeredRef = useRef(false);

  const confirmBurn = useCallback(
    async (burnToken?: string) => {
      if (!burnToken || burnSentRef.current) return;
      burnSentRef.current = true;
      try {
        const res = await fetch(
          `/api/share/${encodeURIComponent(shareId)}/burn`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ burnToken }),
          },
        );
        if (res.ok) {
          setBurned(true);
        }
      } catch {
        // Non-fatal UI fallback
      }
    },
    [shareId],
  );

  useEffect(() => {
    let active = true;

    async function loadAndDecrypt() {
      const hashKey = window.location.hash.replace(/^#/, "").trim();
      if (!hashKey) {
        if (!active) return;
        setErrorMessage(
          "Missing decryption key in URL fragment (#key). Check that the full link was copied.",
        );
        setStatus("error");
        return;
      }

      try {
        const res = await fetch(`/api/share/${encodeURIComponent(shareId)}`, {
          cache: "no-store",
        });

        const data = (await res.json()) as ShareApiResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Unable to load shared drop.");
        }

        const decrypted = await decryptDropShareEnvelope(
          data.encryptedData,
          hashKey,
        );

        if (!active) return;

        setShareMeta({
          id: data.id,
          burnAfterRead: data.burnAfterRead,
          expiresAt: data.expiresAt,
          createdAt: data.createdAt,
        });
        setPayload(decrypted);
        setStatus("ready");

        const hasEncryptedFile = Boolean(
          decrypted.fileKeyHex &&
          (decrypted.fileUrl ||
            (decrypted.chunks && decrypted.chunks.length > 0)),
        );

        // Text/link shares burn immediately after verified decryption.
        // File shares wait until the first successful file fetch & decryption.
        if (data.burnAfterRead && decrypted.burnToken && !hasEncryptedFile) {
          await confirmBurn(decrypted.burnToken);
        }
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Decryption failed. The link may be corrupted or invalid.",
        );
        setStatus("error");
      }
    }

    loadAndDecrypt();

    return () => {
      active = false;
    };
  }, [shareId, confirmBurn]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const fetchAndDecryptFile = useCallback(async (): Promise<Blob | null> => {
    if (decryptedBlob) return decryptedBlob;
    if (!payload?.fileKeyHex) return null;

    setFileBusy(true);
    setFileError(null);
    setFileProgress(null);

    try {
      const mimeType = payload.mimeType || "application/octet-stream";
      let blob: Blob;

      if (payload.chunks && payload.chunks.length > 0) {
        const sorted = [...payload.chunks].sort((a, b) => a.index - b.index);
        const parts: ArrayBuffer[] = [];
        for (let i = 0; i < sorted.length; i++) {
          const chunk = sorted[i];
          setFileProgress(`Fetching part ${i + 1} of ${sorted.length}...`);
          const res = await fetch(chunk.url);
          if (!res.ok) {
            throw new Error(
              `Failed to fetch encrypted chunk ${chunk.index + 1}.`,
            );
          }
          parts.push(await res.arrayBuffer());
        }
        setFileProgress("Decrypting locally...");
        blob = await decryptDropChunks(parts, payload.fileKeyHex, mimeType);
      } else if (payload.fileUrl) {
        setFileProgress("Fetching encrypted payload...");
        const res = await fetch(payload.fileUrl);
        if (!res.ok) {
          throw new Error("Failed to fetch encrypted file.");
        }
        const buf = await res.arrayBuffer();
        setFileProgress("Decrypting locally...");
        blob = await decryptDropFile(buf, payload.fileKeyHex, mimeType);
      } else {
        throw new Error("No encrypted file source found.");
      }

      setDecryptedBlob(blob);

      if (shareMeta?.burnAfterRead && payload.burnToken) {
        await confirmBurn(payload.burnToken);
      }

      return blob;
    } catch (err) {
      setFileError(
        err instanceof Error ? err.message : "Failed to decrypt file.",
      );
      return null;
    } finally {
      setFileBusy(false);
      setFileProgress(null);
    }
  }, [decryptedBlob, payload, shareMeta?.burnAfterRead, confirmBurn]);

  const handleDownloadFile = useCallback(async () => {
    const blob = await fetchAndDecryptFile();
    if (!blob || !payload) return;

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = payload.fileName || "shared-file";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [fetchAndDecryptFile, payload]);

  const handlePreviewFile = useCallback(async () => {
    const blob = await fetchAndDecryptFile();
    if (!blob || !payload) return;

    const mime = payload.mimeType || blob.type || "application/octet-stream";
    if (
      mime.startsWith("text/") ||
      mime === "application/json" ||
      mime === "application/xml"
    ) {
      const text = await blob.text();
      setPreviewText(text);
    } else {
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    }
    setShowPreview(true);
  }, [fetchAndDecryptFile, payload]);

  const mime = payload?.mimeType || "application/octet-stream";
  const hasFile = Boolean(
    payload?.fileKeyHex &&
    (payload.fileUrl || (payload.chunks && payload.chunks.length > 0)),
  );
  const canPreviewFile =
    isImageMime(mime) ||
    isVideoMime(mime) ||
    isAudioMime(mime) ||
    mime === "application/pdf" ||
    mime.startsWith("text/") ||
    mime === "application/json";

  // Auto-decrypt & display preview as soon as the share opens.
  useEffect(() => {
    if (
      status !== "ready" ||
      !payload ||
      !hasFile ||
      !canPreviewFile ||
      autoPreviewTriggeredRef.current
    ) {
      return;
    }

    autoPreviewTriggeredRef.current = true;
    handlePreviewFile();
  }, [status, payload, hasFile, canPreviewFile, handlePreviewFile]);

  async function handleCopy(text: string) {
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const detectedLang = payload?.text ? detectCodeLanguage(payload.text) : null;
  const safeExternalUrl =
    payload?.kind === "link" &&
    payload.text &&
    /^https?:\/\//i.test(payload.text.trim())
      ? payload.text.trim()
      : null;

  const displayTitle =
    payload?.title ||
    payload?.fileName ||
    (payload?.kind === "link"
      ? "Shared Link"
      : detectedLang
        ? `${detectedLang.toUpperCase()} Snippet`
        : "Encrypted Drop");

  const typeLabel = payload
    ? formatItemTypeLabel(payload.kind, payload.mimeType)
    : "Encrypted";

  return (
    <main className="min-h-screen w-full px-4 py-8 sm:px-6 lg:px-8 flex items-center justify-center bg-neutral-950 text-white">
      <motion.div
        layout
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className={
          status === "ready"
            ? "w-full max-w-6xl rounded-[26px] border border-white/6 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden"
            : "w-full max-w-xl rounded-[26px] border border-white/6 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden"
        }
      >
        <ShareTopBar burned={burned} shareMeta={shareMeta} />

        <AnimatePresence mode="wait">
          {status === "loading" && <ShareLoadingCard />}

          {status === "error" && (
            <ShareErrorCard errorMessage={errorMessage} />
          )}

          {status === "ready" && payload && (
            <motion.div
              key="ready"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="mx-2 mb-2 grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-2"
            >
              <ShareMetadataPanel
                payload={payload}
                shareMeta={shareMeta}
                typeLabel={typeLabel}
                displayTitle={displayTitle}
                hasFile={hasFile}
                mime={mime}
                burned={burned}
                fileBusy={fileBusy}
                fileError={fileError}
                copied={copied}
                safeExternalUrl={safeExternalUrl}
                onDownloadFile={handleDownloadFile}
                onCopyText={handleCopy}
              />

              <ShareContentStage
                payload={payload}
                hasFile={hasFile}
                canPreviewFile={canPreviewFile}
                showPreview={showPreview}
                previewUrl={previewUrl}
                previewText={previewText}
                fileProgress={fileProgress}
                mime={mime}
                detectedLang={detectedLang}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </main>
  );
}
