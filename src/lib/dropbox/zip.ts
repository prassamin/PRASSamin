/**
 * Minimal zero-dependency Store-mode (uncompressed) ZIP archive builder
 * with UTF-8 filename support, streaming CRC-32 for Blobs, and filename deduplication.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function updateCrc32(crc: number, data: Uint8Array): number {
  let c = crc;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return c;
}

async function computeBlobCrc32(blob: Blob): Promise<number> {
  let crc = 0xffffffff;
  const reader = blob.stream().getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      crc = updateCrc32(crc, value);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function deduplicateName(name: string, seen: Map<string, number>): string {
  const clean = name.replace(/^[/\\]+/, "") || "file";
  const count = seen.get(clean) ?? 0;
  seen.set(clean, count + 1);
  if (count === 0) return clean;

  const dotIdx = clean.lastIndexOf(".");
  if (dotIdx > 0) {
    return `${clean.slice(0, dotIdx)} (${count})${clean.slice(dotIdx)}`;
  }
  return `${clean} (${count})`;
}

export interface ZipEntryInput {
  name: string;
  data: Uint8Array | Blob;
}

export async function createZipBlob(entries: ZipEntryInput[]): Promise<Blob> {
  const encoder = new TextEncoder();
  const seenNames = new Map<string, number>();

  const parts: BlobPart[] = [];
  const centralDir: Uint8Array[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const fileName = deduplicateName(entry.name, seenNames);
    const nameBytes = encoder.encode(fileName);

    let size: number;
    let crc: number;
    let bodyPart: BlobPart;

    if (entry.data instanceof Blob) {
      size = entry.data.size;
      crc = await computeBlobCrc32(entry.data);
      bodyPart = entry.data;
    } else {
      const bytes = new Uint8Array(entry.data);
      size = bytes.byteLength;
      crc = (updateCrc32(0xffffffff, bytes) ^ 0xffffffff) >>> 0;
      bodyPart = bytes;
    }

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed to extract (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Compression method: 0 (store)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // Extra field length
    localHeader.set(nameBytes, 30);

    parts.push(localHeader, bodyPart);

    // Central directory header (46 bytes + filename)
    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // Compression method: 0 (store)
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // Extra length
    cv.setUint16(32, 0, true); // Comment length
    cv.setUint16(34, 0, true); // Disk number start
    cv.setUint16(36, 0, true); // Internal attributes
    cv.setUint32(38, 0, true); // External attributes
    cv.setUint32(42, offset, true); // Relative offset of local header
    cdHeader.set(nameBytes, 46);

    centralDir.push(cdHeader);
    offset += localHeader.byteLength + size;
  }

  let cdSize = 0;
  for (const cd of centralDir) {
    parts.push(new Uint8Array(cd));
    cdSize += cd.byteLength;
  }

  // End of central directory record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, centralDir.length, true);
  ev.setUint16(10, centralDir.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);
  parts.push(eocd);

  return new Blob(parts, { type: "application/zip" });
}
