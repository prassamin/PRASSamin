"use client";

/**
 * Generate a lightweight low-res JPEG data URL thumbnail (default max width 420px)
 * from an image or video File/Blob in browser memory.
 */
export async function createLowResThumbnailDataUrl(
  blob: Blob,
  mimeType: string,
  maxWidth = 420,
): Promise<string | null> {
  if (typeof document === "undefined") return null;
  if (!mimeType.startsWith("image/") && !mimeType.startsWith("video/")) {
    return null;
  }

  const fullUrl = URL.createObjectURL(blob);
  try {
    if (mimeType.startsWith("image/")) {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image decode failed"));
        el.src = fullUrl;
      });
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL("image/jpeg", 0.7);
    }

    if (mimeType.startsWith("video/")) {
      const video = await new Promise<HTMLVideoElement>((resolve, reject) => {
        const el = document.createElement("video");
        el.muted = true;
        el.playsInline = true;
        el.preload = "auto";
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve(el);
        };
        el.onloadeddata = () => {
          try {
            el.currentTime = Math.min(0.1, (el.duration || 1) / 2);
          } catch {
            done();
          }
        };
        el.onseeked = done;
        el.onerror = () => reject(new Error("Video decode failed"));
        el.src = fullUrl;
        setTimeout(() => {
          if (!settled && el.readyState >= 2) done();
        }, 1200);
      });
      const vw = video.videoWidth || 420;
      const vh = video.videoHeight || 236;
      const scale = vw > maxWidth ? maxWidth / vw : 1;
      const w = Math.max(1, Math.round(vw * scale));
      const h = Math.max(1, Math.round(vh * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, w, h);
      return canvas.toDataURL("image/jpeg", 0.7);
    }

    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(fullUrl);
  }
}
