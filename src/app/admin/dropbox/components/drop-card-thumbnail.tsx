"use client";

import React, { useEffect, useState } from "react";
import { Skeleton } from "@heroui/react";
import { IoPlayOutline } from "react-icons/io5";
import { decryptDropFile, type DropDecryptedMeta } from "@/lib/dropbox/crypto";
import { createLowResThumbnailDataUrl } from "@/lib/dropbox/thumbnail";
import { detectTypeFromBlob } from "@/lib/file-type";
import type { DropRecord } from "../actions";

interface DropCardThumbnailProps {
  record: DropRecord;
  meta: DropDecryptedMeta;
  isVideo: boolean;
}

export const DropCardThumbnail: React.FC<DropCardThumbnailProps> = ({
  record,
  meta,
  isVideo,
}) => {
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [detectedVideo, setDetectedVideo] = useState(isVideo);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!record.fileUrl || !meta.fileKeyHex) {
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(record.fileUrl);
        if (!res.ok) throw new Error("Fetch failed");
        const buf = await res.arrayBuffer();
        let blob = await decryptDropFile(
          buf,
          meta.fileKeyHex,
          meta.mimeType || "application/octet-stream",
        );
        let mime = meta.mimeType || blob.type || "application/octet-stream";
        if (!mime || mime === "application/octet-stream") {
          const detected = await detectTypeFromBlob(blob, meta.fileName);
          if (detected.mime && detected.mime !== "application/octet-stream") {
            mime = detected.mime;
            blob = new Blob([blob], { type: mime });
          }
        }
        const generated = await createLowResThumbnailDataUrl(blob, mime, 480);
        if (!cancelled) {
          setDetectedVideo(mime.startsWith("video/"));
          setThumbUrl(generated);
        }
      } catch {
        // Silently fall back to non-thumbnail card
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [record.fileUrl, meta.fileKeyHex, meta.mimeType, meta.fileName]);

  if (loading) {
    return (
      <Skeleton className="w-full h-44 bg-white/6 border-b border-white/6" />
    );
  }

  if (!thumbUrl) return null;

  return (
    <div className="relative w-full bg-black/40 border-b border-white/6 overflow-hidden">
      <img
        src={thumbUrl}
        alt={meta.title || meta.fileName || "Encrypted preview"}
        className="w-full max-h-60 object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
      {detectedVideo && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/25">
          <div className="w-9 h-9 rounded-full bg-black/65 text-white flex items-center justify-center backdrop-blur-sm">
            <IoPlayOutline className="w-4 h-4 translate-x-px" />
          </div>
        </div>
      )}
    </div>
  );
};
