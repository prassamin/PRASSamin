import type { DropDecryptedMeta } from "@/lib/dropbox/crypto";
import type { DropRecord } from "./actions";

export interface DecryptedDropItem {
  record: DropRecord;
  meta: DropDecryptedMeta | null;
  decryptError?: string;
}

export interface DropPreviewState {
  title: string;
  mimeType: string;
  url?: string;
  textContent?: string;
  fileName?: string;
  fileSize?: number;
}

export function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

export function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}
