"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Vault, type VaultMetadata } from "@redenv/e2ee";
import { toast, cn } from "@heroui/react";
import {
  LuLock,
  LuShieldCheck,
  LuEye,
  LuEyeOff,
  LuUpload,
  LuFile,
  LuSend,
  LuCheck,
  LuImage,
  LuLink,
  LuFileText,
  LuLoaderCircle,
  LuCircleAlert,
  LuRotateCw,
} from "react-icons/lu";
import {
  DROP_CHUNK_SIZE,
  computeDropAuthHash,
  unlockDropVault,
  encryptDropMeta,
  encryptDropFile,
  createDropFileKey,
  encryptDropSlice,
  type DropDecryptedMeta,
  type DropFileChunk,
} from "@/lib/dropbox/crypto";
import { detectTypeFromBlob } from "@/lib/file-type";
import { createLowResThumbnailDataUrl } from "@/lib/dropbox/thumbnail";

interface DropViewProps {
  vaultMetadata: VaultMetadata | null;
}

type SessionDropStatus =
  | "encrypting"
  | "authorizing"
  | "uploading"
  | "saving"
  | "sent"
  | "error";

interface SessionDropItem {
  localId: string;
  label: string;
  kind: DropDecryptedMeta["kind"];
  hasFile: boolean;
  status: SessionDropStatus;
  progress: number;
  error?: string;
  file?: File;
  rawText?: string;
}

const MAX_DROP_FILE_BYTES = 500 * 1024 * 1024; // 500 MB (sliced into 8 MB raw parts)
const SLICE_UPLOAD_CONCURRENCY = 3;

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

function isLikelyUrl(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export const DropView: React.FC<DropViewProps> = ({ vaultMetadata }) => {
  const [unlockedVault, setUnlockedVault] = useState<Vault | null>(null);
  const [authHash, setAuthHash] = useState<string | null>(null);

  // Unlock state
  const [passphrase, setPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  // Text drop state
  const [text, setText] = useState("");
  const [isSubmittingText, setIsSubmittingText] = useState(false);

  // Queue / Dropzone state
  const [isDragging, setIsDragging] = useState(false);
  const [sessionDrops, setSessionDrops] = useState<SessionDropItem[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateSessionItem = useCallback(
    (localId: string, patch: Partial<SessionDropItem>) => {
      setSessionDrops((prev) =>
        prev.map((item) =>
          item.localId === localId ? { ...item, ...patch } : item,
        ),
      );
    },
    [],
  );

  const uploadSingleFile = useCallback(
    async (file: File, existingLocalId?: string) => {
      if (!unlockedVault || !authHash) return;

      const detectedType =
        !file.type || file.type === "application/octet-stream"
          ? await detectTypeFromBlob(file, file.name)
          : null;
      const resolvedMime =
        detectedType?.mime || file.type || "application/octet-stream";
      const kind: DropDecryptedMeta["kind"] = resolvedMime.startsWith("image/")
        ? "image"
        : "file";

      if (file.size > MAX_DROP_FILE_BYTES) {
        toast.danger(`${file.name} exceeds 500 MB limit.`);
        return;
      }

      const localId =
        existingLocalId ||
        `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      if (existingLocalId) {
        updateSessionItem(existingLocalId, {
          status: "encrypting",
          progress: 0,
          error: undefined,
        });
      } else {
        setSessionDrops((prev) => [
          {
            localId,
            label: `${file.name} (${formatBytes(file.size)})`,
            kind,
            hasFile: true,
            status: "encrypting",
            progress: 0,
            file,
          },
          ...prev,
        ]);
      }

      try {
        const thumbDataUrl = await createLowResThumbnailDataUrl(
          file,
          resolvedMime,
          420,
        );
        const isChunked = file.size > DROP_CHUNK_SIZE;

        if (!isChunked) {
          const encrypted = await encryptDropFile(file);

          updateSessionItem(localId, { status: "authorizing" });
          const signRes = await fetch("/api/dropbox/sign", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ authHash, count: 1 }),
          });

          if (!signRes.ok) {
            const errData = await signRes.json().catch(() => ({}));
            throw new Error(errData?.error || "Failed to authorize upload.");
          }

          const { signature, timestamp, apiKey, cloudName, folder, publicId } =
            (await signRes.json()) as {
              signature: string;
              timestamp: number;
              apiKey: string;
              cloudName: string;
              folder: string;
              publicId: string;
            };

          updateSessionItem(localId, { status: "uploading", progress: 0 });
          const formData = new FormData();
          formData.append("file", encrypted.encryptedBlob, publicId);
          formData.append("api_key", apiKey);
          formData.append("timestamp", String(timestamp));
          formData.append("signature", signature);
          formData.append("folder", folder);
          formData.append("public_id", publicId);

          const uploadRes = await axios.post(
            `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`,
            formData,
            {
              onUploadProgress: (evt) => {
                if (evt.total) {
                  const pct = Math.min(
                    100,
                    Math.round((evt.loaded / evt.total) * 100),
                  );
                  updateSessionItem(localId, { progress: pct });
                }
              },
            },
          );

          updateSessionItem(localId, { status: "saving", progress: 100 });
          const meta: DropDecryptedMeta = {
            kind,
            fileName: file.name,
            mimeType: resolvedMime,
            fileSize: file.size,
            fileKeyHex: encrypted.fileKeyHex,
            ...(thumbDataUrl ? { thumbDataUrl } : {}),
            createdAt: new Date().toISOString(),
          };

          const encryptedMeta = await encryptDropMeta(unlockedVault, meta);

          const saveRes = await fetch("/api/dropbox", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              authHash,
              encryptedMeta,
              hasFile: true,
              isChunked: false,
              filePublicId: uploadRes.data.public_id,
              fileUrl: uploadRes.data.secure_url,
              fileBytes: encrypted.encryptedBlob.size,
            }),
          });

          if (!saveRes.ok) {
            const errData = await saveRes.json().catch(() => ({}));
            throw new Error(errData?.error || "Failed to save drop.");
          }

          updateSessionItem(localId, {
            status: "sent",
            progress: 100,
            file: undefined,
          });
          return;
        }

        // Sliced encrypted upload for files > 8 MiB
        const totalChunks = Math.ceil(file.size / DROP_CHUNK_SIZE);
        const { fileKey, fileKeyHex } = await createDropFileKey();

        updateSessionItem(localId, { status: "authorizing" });
        const signRes = await fetch("/api/dropbox/sign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ authHash, count: totalChunks }),
        });

        if (!signRes.ok) {
          const errData = await signRes.json().catch(() => ({}));
          throw new Error(
            errData?.error || "Failed to authorize sliced upload.",
          );
        }

        const signData = (await signRes.json()) as {
          uploads: Array<{
            index: number;
            signature: string;
            timestamp: number;
            apiKey: string;
            cloudName: string;
            folder: string;
            publicId: string;
          }>;
        };

        const signedParts = signData.uploads;
        const loadedBySlice = new Array<number>(totalChunks).fill(0);
        const uploadedChunks: DropFileChunk[] = new Array(totalChunks);
        let nextIdx = 0;

        updateSessionItem(localId, { status: "uploading", progress: 0 });

        const worker = async () => {
          while (true) {
            const idx = nextIdx++;
            if (idx >= totalChunks) break;

            const start = idx * DROP_CHUNK_SIZE;
            const end = Math.min(file.size, start + DROP_CHUNK_SIZE);
            const sliceBuffer = await file.slice(start, end).arrayBuffer();
            const encryptedSlice = await encryptDropSlice(sliceBuffer, fileKey);

            const signed = signedParts[idx];
            const formData = new FormData();
            formData.append("file", encryptedSlice, signed.publicId);
            formData.append("api_key", signed.apiKey);
            formData.append("timestamp", String(signed.timestamp));
            formData.append("signature", signed.signature);
            formData.append("folder", signed.folder);
            formData.append("public_id", signed.publicId);

            const uploadRes = await axios.post(
              `https://api.cloudinary.com/v1_1/${signed.cloudName}/raw/upload`,
              formData,
              {
                onUploadProgress: (evt) => {
                  const ratio =
                    evt.total && evt.total > 0
                      ? Math.min(1, evt.loaded / evt.total)
                      : 0;
                  loadedBySlice[idx] = Math.round((end - start) * ratio);
                  const totalLoaded = loadedBySlice.reduce((a, b) => a + b, 0);
                  const pct = Math.min(
                    100,
                    Math.round((totalLoaded / file.size) * 100),
                  );
                  updateSessionItem(localId, { progress: pct });
                },
              },
            );

            loadedBySlice[idx] = end - start;
            uploadedChunks[idx] = {
              index: idx,
              publicId: uploadRes.data.public_id,
              url: uploadRes.data.secure_url,
              bytes: encryptedSlice.size,
            };
          }
        };

        await Promise.all(
          Array.from(
            { length: Math.min(SLICE_UPLOAD_CONCURRENCY, totalChunks) },
            () => worker(),
          ),
        );

        const totalEncryptedBytes = uploadedChunks.reduce(
          (sum, c) => sum + c.bytes,
          0,
        );

        updateSessionItem(localId, { status: "saving", progress: 100 });
        const meta: DropDecryptedMeta = {
          kind,
          fileName: file.name,
          mimeType: resolvedMime,
          fileSize: file.size,
          fileKeyHex,
          chunks: uploadedChunks,
          ...(thumbDataUrl ? { thumbDataUrl } : {}),
          createdAt: new Date().toISOString(),
        };

        const encryptedMeta = await encryptDropMeta(unlockedVault, meta);

        const saveRes = await fetch("/api/dropbox", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            authHash,
            encryptedMeta,
            hasFile: true,
            isChunked: true,
            fileBytes: totalEncryptedBytes,
          }),
        });

        if (!saveRes.ok) {
          const errData = await saveRes.json().catch(() => ({}));
          throw new Error(errData?.error || "Failed to save sliced drop.");
        }

        updateSessionItem(localId, {
          status: "sent",
          progress: 100,
          file: undefined,
        });
      } catch (err: any) {
        const cloudinaryMsg = err?.response?.data?.error?.message;
        const msg = cloudinaryMsg || err?.message || "Upload failed.";
        console.error("Drop file failed:", msg, err?.response?.data);
        updateSessionItem(localId, { status: "error", error: msg });
        toast.danger(`${file.name}: ${msg}`);
      }
    },
    [unlockedVault, authHash, updateSessionItem],
  );

  const enqueueFiles = useCallback(
    (files: FileList | File[] | null | undefined) => {
      if (!files || files.length === 0) return;
      Array.from(files).forEach((file) => {
        void uploadSingleFile(file);
      });
    },
    [uploadSingleFile],
  );

  // Support Ctrl+V clipboard paste for one or multiple images/files
  useEffect(() => {
    if (!unlockedVault) return;

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      const pastedFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === "file") {
          const pastedFile = item.getAsFile();
          if (pastedFile) {
            const fileName =
              pastedFile.name && pastedFile.name !== "image.png"
                ? pastedFile.name
                : `pasted-${Date.now()}-${i}.${pastedFile.type.split("/")[1] || "png"}`;
            pastedFiles.push(
              new File([pastedFile], fileName, {
                type: pastedFile.type || "application/octet-stream",
              }),
            );
          }
        }
      }

      if (pastedFiles.length > 0) {
        e.preventDefault();
        enqueueFiles(pastedFiles);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [unlockedVault, enqueueFiles]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultMetadata || isUnlocking) return;

    if (!passphrase) {
      setUnlockError("Enter your passphrase.");
      return;
    }

    setIsUnlocking(true);
    setUnlockError(null);
    try {
      const [vault, hash] = await Promise.all([
        unlockDropVault(passphrase, vaultMetadata),
        computeDropAuthHash(passphrase),
      ]);
      setUnlockedVault(vault);
      setAuthHash(hash);
      setPassphrase("");
    } catch {
      setUnlockError("Incorrect passphrase.");
    } finally {
      setIsUnlocking(false);
    }
  };

  const handlePanicLock = () => {
    setUnlockedVault(null);
    setAuthHash(null);
    setText("");
    setSessionDrops([]);
  };

  const submitTextDrop = useCallback(
    async (cleanText: string, existingLocalId?: string) => {
      if (!unlockedVault || !authHash) return;

      const kind: DropDecryptedMeta["kind"] = isLikelyUrl(cleanText)
        ? "link"
        : "text";
      const localId =
        existingLocalId ||
        `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const label =
        cleanText.length > 60 ? `${cleanText.slice(0, 60)}…` : cleanText;

      if (existingLocalId) {
        updateSessionItem(existingLocalId, {
          status: "saving",
          progress: 100,
          error: undefined,
        });
      } else {
        setSessionDrops((prev) => [
          {
            localId,
            label,
            kind,
            hasFile: false,
            status: "saving",
            progress: 100,
            rawText: cleanText,
          },
          ...prev,
        ]);
      }

      try {
        const meta: DropDecryptedMeta = {
          kind,
          text: cleanText,
          createdAt: new Date().toISOString(),
        };

        const encryptedMeta = await encryptDropMeta(unlockedVault, meta);

        const saveRes = await fetch("/api/dropbox", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            authHash,
            encryptedMeta,
            hasFile: false,
          }),
        });

        if (!saveRes.ok) {
          const errData = await saveRes.json().catch(() => ({}));
          throw new Error(errData?.error || "Failed to save drop.");
        }

        updateSessionItem(localId, { status: "sent", rawText: undefined });
        toast.success("Encrypted & dropped!");
      } catch (err: any) {
        const msg = err?.message || "Failed to drop note.";
        updateSessionItem(localId, { status: "error", error: msg });
        toast.danger(msg);
      }
    },
    [unlockedVault, authHash, updateSessionItem],
  );

  const handleSubmitTextDrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedVault || !authHash || isSubmittingText) return;

    const cleanText = text.trim();
    if (!cleanText) return;

    setIsSubmittingText(true);
    setText("");
    try {
      await submitTextDrop(cleanText);
    } finally {
      setIsSubmittingText(false);
    }
  };

  const handleRetryItem = useCallback(
    (item: SessionDropItem) => {
      if (item.file) {
        void uploadSingleFile(item.file, item.localId);
      } else if (item.rawText) {
        void submitTextDrop(item.rawText, item.localId);
      }
    },
    [uploadSingleFile, submitTextDrop],
  );

  const retryableFailedItems = sessionDrops.filter(
    (item) => item.status === "error" && Boolean(item.file || item.rawText),
  );

  const handleRetryAll = useCallback(() => {
    retryableFailedItems.forEach((item) => {
      handleRetryItem(item);
    });
  }, [retryableFailedItems, handleRetryItem]);

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Ambient Radial Glows */}
      <div
        className="pointer-events-none absolute -top-32 right-1/4 h-80 w-80 rounded-full bg-accent/5 blur-[110px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 left-1/4 h-80 w-80 rounded-full bg-white/3 blur-[110px]"
        aria-hidden="true"
      />

      <div className="w-full max-w-lg relative z-10 space-y-4">
        {/* Vault Not Initialized */}
        {!vaultMetadata && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative rounded-[28px] border border-neutral-800 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden"
          >
            <div
              className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
              aria-hidden="true"
            />
            <div className="mx-2 my-2 p-7 rounded-[22px] bg-neutral-800/40 border border-white/5 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-neutral-300">
                <LuLock className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-xl font-bold font-rethink text-white tracking-tight">
                  Drop Vault Unavailable
                </h1>
                <p className="text-xs sm:text-sm text-neutral-400 font-inter">
                  The vault hasn&apos;t been initialized yet. Create it from the
                  admin panel first.
                </p>
              </div>
              <Link
                href="/admin/dropbox"
                className="inline-flex items-center gap-2 rounded-full px-5 py-2 bg-white text-neutral-950 font-semibold text-xs hover:bg-neutral-200 transition-colors"
              >
                Go to Admin Dropbox
              </Link>
            </div>
          </motion.div>
        )}

        {/* Passphrase Unlock Screen */}
        {vaultMetadata && !unlockedVault && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative rounded-[28px] border border-neutral-800 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden"
          >
            <div
              className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
              aria-hidden="true"
            />

            {/* Top Bar */}
            <div className="flex items-center justify-between px-5 pt-3.5 pb-2 select-none">
              <span className="text-[11px] font-medium text-neutral-400 font-inter flex items-center gap-1.5">
                <LuLock className="w-3 h-3 text-neutral-500" />
                <span>pras.me/dropbox</span>
              </span>
              <span className="text-[11px] text-neutral-500">
                End-to-end encrypted
              </span>
            </div>

            {/* Inner Inset Card */}
            <form
              onSubmit={handleUnlock}
              className="mx-2 mb-2 p-5 sm:p-6 rounded-[22px] bg-neutral-800/45 border border-white/5 space-y-5"
            >
              <div className="space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-bold font-rethink text-white tracking-tight">
                  Encrypted Drop
                </h1>
                <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
                  Enter your passphrase to drop notes, links, or files securely
                  without signing in.
                </p>
              </div>

              <div className="space-y-2">
                <div className="relative">
                  <input
                    type={showPassphrase ? "text" : "password"}
                    value={passphrase}
                    onChange={(e) => {
                      setPassphrase(e.target.value);
                      if (unlockError) setUnlockError(null);
                    }}
                    placeholder="Enter vault passphrase"
                    autoComplete="current-password"
                    autoFocus
                    className="h-11 w-full rounded-xl border border-white/8 bg-black/30 px-4 pr-11 text-sm text-white placeholder:text-neutral-500 outline-none transition-all focus:border-white/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassphrase((v) => !v)}
                    aria-label={
                      showPassphrase ? "Hide passphrase" : "Show passphrase"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-white cursor-pointer"
                  >
                    {showPassphrase ? (
                      <LuEyeOff className="w-4 h-4" />
                    ) : (
                      <LuEye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {unlockError && (
                  <p className="text-xs text-red-400">{unlockError}</p>
                )}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isUnlocking}
                  className="w-full sm:w-auto rounded-full px-7 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
                >
                  {isUnlocking ? (
                    <>
                      <LuLoaderCircle className="size-4 animate-spin" />
                      <span>Unlocking...</span>
                    </>
                  ) : (
                    <>
                      <LuShieldCheck className="size-4" />
                      <span>Unlock</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        )}

        {/* Unlocked Write-Only Drop Composer */}
        {vaultMetadata && unlockedVault && (
          <>
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="relative rounded-[28px] border border-neutral-800 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden"
            >
              <div
                className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
                aria-hidden="true"
              />

              {/* Top Window Bar */}
              <div className="flex items-center justify-between px-5 pt-3 pb-2 select-none">
                <div className="flex items-center gap-2 text-xs font-medium text-neutral-300">
                  Encrypted Drop
                </div>

                <button
                  type="button"
                  onClick={handlePanicLock}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/8 text-neutral-300 hover:text-white hover:bg-white/10 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  <LuLock className="w-3 h-3" />
                  <span>Lock</span>
                </button>
              </div>

              {/* Inner Inset Card */}
              <div className="mx-2 mb-2 p-4 sm:p-5 rounded-[22px] bg-neutral-800/45 border border-white/5 space-y-4">
                {/* Concurrent Auto-Upload Dropzone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    enqueueFiles(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "rounded-2xl border border-dashed p-5 transition-all cursor-pointer",
                    isDragging
                      ? "border-accent bg-accent/10"
                      : "border-white/12 bg-black/20 hover:border-white/25 hover:bg-black/25",
                  )}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = e.target.files
                        ? Array.from(e.target.files)
                        : [];
                      e.target.value = "";
                      enqueueFiles(files);
                    }}
                  />

                  <div className="flex flex-col items-center justify-center gap-1.5 py-2 text-center">
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/8 text-neutral-300 mb-1">
                      <LuUpload className="w-4 h-4" />
                    </div>
                    <p className="text-xs sm:text-sm text-neutral-300">
                      Drop files to auto-upload,{" "}
                      <span className="text-white underline underline-offset-2">
                        browse
                      </span>
                      , or paste{" "}
                      <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-neutral-300">
                        Ctrl+V
                      </kbd>
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      Multiple files supported • Encrypted locally • Max 500 MB
                    </p>
                  </div>
                </div>

                {/* Text / Link Drop Form */}
                <form onSubmit={handleSubmitTextDrop} className="space-y-3">
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                        e.preventDefault();
                        void handleSubmitTextDrop(e);
                      }
                    }}
                    placeholder="Or type / paste a note, link, or code snippet..."
                    rows={3}
                    disabled={isSubmittingText}
                    className="w-full rounded-xl border border-white/6 bg-black/25 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 outline-none transition-colors focus:border-white/25 resize-y min-h-22 disabled:opacity-60"
                  />

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] text-neutral-500 hidden sm:inline">
                      Press <kbd className="text-neutral-400">Ctrl+Enter</kbd>{" "}
                      to drop text
                    </span>

                    <button
                      type="submit"
                      disabled={isSubmittingText || !text.trim()}
                      className="ml-auto rounded-full px-6 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
                    >
                      {isSubmittingText ? (
                        <>
                          <LuLoaderCircle className="size-3.5 animate-spin" />
                          <span>Dropping...</span>
                        </>
                      ) : (
                        <>
                          <LuSend className="size-3.5" />
                          <span>Drop Text</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>

            {/* Session Queue & Receipts */}
            <AnimatePresence>
              {sessionDrops.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="rounded-2xl border border-neutral-800/80 bg-neutral-900/50 backdrop-blur-xl p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 px-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                      Sent this session
                    </p>
                    {retryableFailedItems.length > 1 && (
                      <button
                        type="button"
                        onClick={handleRetryAll}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 text-[11px] font-medium text-white transition-colors cursor-pointer"
                      >
                        <LuRotateCw className="w-2.5 h-2.5" />
                        <span>Retry All ({retryableFailedItems.length})</span>
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {sessionDrops.map((item) => {
                      const Icon =
                        item.kind === "image"
                          ? LuImage
                          : item.kind === "link"
                            ? LuLink
                            : item.hasFile
                              ? LuFile
                              : LuFileText;
                      const isActive =
                        item.status !== "sent" && item.status !== "error";

                      const statusText =
                        item.status === "encrypting"
                          ? "Encrypting..."
                          : item.status === "authorizing"
                            ? "Authorizing..."
                            : item.status === "uploading"
                              ? `${item.progress}%`
                              : item.status === "saving"
                                ? "Saving..."
                                : item.status === "error"
                                  ? "Failed"
                                  : "Sent";

                      return (
                        <div
                          key={item.localId}
                          className="px-3 py-2 rounded-xl bg-white/3 border border-white/5 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                              <Icon className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                              <span className="text-neutral-200 truncate">
                                {item.label}
                              </span>
                            </div>

                            {item.status === "sent" ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 shrink-0">
                                <LuCheck className="w-3 h-3" />
                                <span>Sent</span>
                              </span>
                            ) : item.status === "error" ? (
                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  title={item.error}
                                  className="inline-flex items-center gap-1 text-[11px] text-red-400"
                                >
                                  <LuCircleAlert className="w-3 h-3" />
                                  <span>Failed</span>
                                </span>
                                {(item.file || item.rawText) && (
                                  <button
                                    type="button"
                                    onClick={() => handleRetryItem(item)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 text-[11px] font-medium text-white transition-colors cursor-pointer"
                                  >
                                    <LuRotateCw className="w-2.5 h-2.5" />
                                    <span>Retry</span>
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-[11px] text-neutral-300 shrink-0">
                                <LuLoaderCircle className="w-3 h-3 animate-spin" />
                                <span>{statusText}</span>
                              </span>
                            )}
                          </div>

                          {isActive && (
                            <div className="h-1 w-full rounded-full bg-white/8 overflow-hidden">
                              <div
                                className="h-full bg-white transition-all duration-150"
                                style={{
                                  width: `${item.status === "uploading" ? item.progress : item.status === "saving" ? 100 : 12}%`,
                                }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </main>
  );
};

export default DropView;
