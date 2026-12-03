"use client";

import { decryptDropChunks, decryptDropFile } from "@/lib/dropbox/crypto";
import { createZipBlob, type ZipEntryInput } from "@/lib/dropbox/zip";
import { detectCodeLanguage } from "@/app/admin/dropbox/components/drop-shiki-code";
import type { DecryptedDropItem } from "@/app/admin/dropbox/types";

const LANG_EXTENSION_MAP: Record<string, string> = {
  json: "json",
  cpp: "cpp",
  c: "c",
  rust: "rs",
  go: "go",
  java: "java",
  tsx: "tsx",
  typescript: "ts",
  jsx: "jsx",
  javascript: "js",
  python: "py",
  sql: "sql",
  html: "html",
  css: "css",
  bash: "sh",
};

export async function fetchAndDecryptDropBlob(
  item: DecryptedDropItem,
): Promise<Blob> {
  const fileKeyHex = item.meta?.fileKeyHex;
  const mimeType = item.meta?.mimeType || "application/octet-stream";

  if (!fileKeyHex) {
    throw new Error("Missing file decryption key.");
  }

  const chunks = item.meta?.chunks;
  if (chunks && chunks.length > 0) {
    const ordered = [...chunks].sort((a, b) => a.index - b.index);
    const encryptedParts = await Promise.all(
      ordered.map(async (chunk) => {
        const res = await fetch(chunk.url);
        if (!res.ok) {
          throw new Error(`Failed to fetch slice #${chunk.index + 1}.`);
        }
        return res.arrayBuffer();
      }),
    );
    return decryptDropChunks(encryptedParts, fileKeyHex, mimeType);
  }

  if (!item.record.fileUrl) {
    throw new Error("Missing storage URL.");
  }

  const res = await fetch(item.record.fileUrl);
  if (!res.ok) {
    throw new Error("Failed to fetch encrypted blob from storage.");
  }
  const buffer = await res.arrayBuffer();
  return decryptDropFile(buffer, fileKeyHex, mimeType);
}

export function isDropDownloadable(item: DecryptedDropItem): boolean {
  return (
    (item.record.hasFile && Boolean(item.meta?.fileKeyHex)) ||
    (!item.record.hasFile && Boolean(item.meta?.text))
  );
}

export async function buildBulkZipFromDrops(
  items: DecryptedDropItem[],
  callbacks?: {
    onItemStart?: (id: string) => void;
    onItemError?: (item: DecryptedDropItem) => void;
  },
): Promise<{ zipBlob: Blob; count: number } | null> {
  const encoder = new TextEncoder();
  const entries: ZipEntryInput[] = [];

  for (const item of items) {
    callbacks?.onItemStart?.(item.record.id);
    try {
      if (item.record.hasFile && item.meta?.fileKeyHex) {
        const blob = await fetchAndDecryptDropBlob(item);
        entries.push({
          name: item.meta?.fileName || `drop-${item.record.id}`,
          data: blob,
        });
      } else if (item.meta?.text) {
        const lang = detectCodeLanguage(item.meta.text);
        const ext = (lang && LANG_EXTENSION_MAP[lang]) || "txt";
        const rawBase =
          item.meta.title?.trim() ||
          `${item.meta.kind === "link" ? "link" : "note"}-${item.record.id.slice(-6)}`;
        const safeBase =
          rawBase.replace(/[\\/:*?"<>|]+/g, "_").trim() ||
          `note-${item.record.id.slice(-6)}`;
        const fileName = safeBase.endsWith(`.${ext}`)
          ? safeBase
          : `${safeBase}.${ext}`;
        entries.push({
          name: fileName,
          data: encoder.encode(item.meta.text),
        });
      }
    } catch {
      callbacks?.onItemError?.(item);
    }
  }

  if (entries.length === 0) return null;
  const zipBlob = await createZipBlob(entries);
  return { zipBlob, count: entries.length };
}

export function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 60_000);
}
