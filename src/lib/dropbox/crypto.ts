"use client";

import {
  Vault,
  type VaultMetadata,
  generateRandomKey,
  exportKey,
  importKey,
  encrypt,
  decrypt,
  randomBytes,
} from "@redenv/e2ee";

/**
 * 8 MiB plaintext slice size keeps each AES-GCM encrypted slice (~8 MiB + 28 B)
 * safely under Cloudinary's 10 MB raw asset limit.
 */
export const DROP_CHUNK_SIZE = 8 * 1024 * 1024;

export interface DropFileChunk {
  index: number;
  publicId: string;
  url: string;
  bytes: number;
}

export interface DropDecryptedMeta {
  kind: "text" | "link" | "file" | "image";
  title?: string;
  note?: string;
  text?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  /** Hex-encoded 256-bit AES-GCM file key wrapped inside encryptedMeta. */
  fileKeyHex?: string;
  /** Present when the file was sliced into multiple encrypted raw blobs. */
  chunks?: DropFileChunk[];
  /** Optional low-res JPEG data URL thumbnail encrypted inside metadata. */
  thumbDataUrl?: string;
  createdAt: string;
}

/**
 * Domain-separated SHA-256 auth hash so the server can authorize `/drop`
 * uploads without ever seeing the raw passphrase or deriving the AES vault key.
 */
export async function computeDropAuthHash(passphrase: string): Promise<string> {
  const encoded = new TextEncoder().encode(`drop-auth:${passphrase}`);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Create a new `@redenv/e2ee` Vault from a master passphrase.
 */
export async function createDropVault(passphrase: string): Promise<{
  vault: Vault;
  vaultMetadata: VaultMetadata;
  authHash: string;
}> {
  const [vault, authHash] = await Promise.all([
    Vault.create(passphrase),
    computeDropAuthHash(passphrase),
  ]);

  return {
    vault,
    vaultMetadata: vault.exportMetadata(),
    authHash,
  };
}

/**
 * Unlock an existing `@redenv/e2ee` Vault in browser memory.
 */
export async function unlockDropVault(
  passphrase: string,
  metadata: VaultMetadata,
): Promise<Vault> {
  return Vault.unlock(passphrase, metadata);
}

/**
 * Encrypt drop metadata JSON string using the unlocked `@redenv/e2ee` Vault.
 */
export async function encryptDropMeta(
  vault: Vault,
  meta: DropDecryptedMeta,
): Promise<string> {
  return vault.encrypt(JSON.stringify(meta));
}

/**
 * Decrypt drop metadata JSON using the unlocked `@redenv/e2ee` Vault.
 */
export async function decryptDropMeta(
  vault: Vault,
  encryptedMeta: string,
): Promise<DropDecryptedMeta> {
  const json = await vault.decrypt(encryptedMeta);
  return JSON.parse(json) as DropDecryptedMeta;
}

/**
 * Generate a fresh 256-bit AES-GCM file key and its exported hex representation.
 */
export async function createDropFileKey(): Promise<{
  fileKey: CryptoKey;
  fileKeyHex: string;
}> {
  const fileKey = await generateRandomKey();
  const fileKeyHex = await exportKey(fileKey);
  return { fileKey, fileKeyHex };
}

/**
 * Encrypt a single plaintext buffer/slice with `fileKey` and a fresh random 12-byte IV,
 * returning `[12-byte IV | ciphertext]` as an opaque `application/octet-stream` Blob.
 */
export async function encryptDropSlice(
  plainBuffer: ArrayBuffer,
  fileKey: CryptoKey,
): Promise<Blob> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    fileKey,
    plainBuffer,
  );

  const combined = new Uint8Array(iv.byteLength + cipherBuffer.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipherBuffer), iv.byteLength);

  return new Blob([combined], { type: "application/octet-stream" });
}

/**
 * Encrypt raw file bytes with a fresh 256-bit AES-GCM key (`@redenv/e2ee`),
 * returning `[12-byte IV | ciphertext]` and the hex key to store inside `encryptedMeta`.
 */
export async function encryptDropFile(file: File | Blob): Promise<{
  encryptedBlob: Blob;
  fileKeyHex: string;
}> {
  const { fileKey, fileKeyHex } = await createDropFileKey();
  const plainBuffer = await file.arrayBuffer();
  const encryptedBlob = await encryptDropSlice(plainBuffer, fileKey);

  return {
    encryptedBlob,
    fileKeyHex,
  };
}

/**
 * Decrypt a single `[12-byte IV | ciphertext]` buffer using a CryptoKey.
 */
export async function decryptDropSlice(
  encryptedBytes: ArrayBuffer,
  fileKey: CryptoKey,
): Promise<ArrayBuffer> {
  const data = new Uint8Array(encryptedBytes);
  if (data.byteLength < 13) {
    throw new Error("Encrypted file payload is corrupted.");
  }

  const iv = data.slice(0, 12);
  const ciphertext = data.slice(12);

  return crypto.subtle.decrypt({ name: "AES-GCM", iv }, fileKey, ciphertext);
}

/**
 * Decrypt raw `[12-byte IV | ciphertext]` bytes using the hex key from `encryptedMeta`.
 */
export async function decryptDropFile(
  encryptedBytes: ArrayBuffer,
  fileKeyHex: string,
  mimeType = "application/octet-stream",
): Promise<Blob> {
  const fileKey = await importKey(fileKeyHex);
  const plainBuffer = await decryptDropSlice(encryptedBytes, fileKey);
  return new Blob([plainBuffer], { type: mimeType });
}

/**
 * Decrypt and reassemble multiple ordered encrypted slices into a single Blob.
 */
export async function decryptDropChunks(
  encryptedParts: ArrayBuffer[],
  fileKeyHex: string,
  mimeType = "application/octet-stream",
): Promise<Blob> {
  const fileKey = await importKey(fileKeyHex);
  const plainParts: ArrayBuffer[] = [];
  for (const part of encryptedParts) {
    const plain = await decryptDropSlice(part, fileKey);
    plainParts.push(plain);
  }
  return new Blob(plainParts, { type: mimeType });
}

export interface DropSharePayload {
  kind: "text" | "link" | "file" | "image";
  title?: string;
  note?: string;
  text?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  fileKeyHex?: string;
  fileUrl?: string;
  chunks?: DropFileChunk[];
  thumbDataUrl?: string;
  /** Embedded inside ciphertext so only a verified decryptor can confirm burn. */
  burnToken?: string;
  createdAt: string;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Encrypt a drop payload with a fresh ephemeral 256-bit share key.
 * The key is returned as hex to place strictly in the URL `#fragment`.
 */
export async function createDropShareEnvelope(
  payload: Omit<DropSharePayload, "burnToken">,
  burnAfterRead: boolean,
): Promise<{
  encryptedData: string;
  shareKeyHex: string;
  burnTokenHash?: string;
}> {
  const shareKey = await generateRandomKey();
  const shareKeyHex = await exportKey(shareKey);

  let burnToken: string | undefined;
  let burnTokenHash: string | undefined;

  if (burnAfterRead) {
    const tokenBytes = randomBytes(32);
    burnToken = Array.from(tokenBytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    burnTokenHash = await sha256Hex(burnToken);
  }

  const fullPayload: DropSharePayload = {
    ...payload,
    ...(burnToken ? { burnToken } : {}),
  };

  const encryptedData = await encrypt(JSON.stringify(fullPayload), shareKey);
  return { encryptedData, shareKeyHex, burnTokenHash };
}

/**
 * Decrypt a share envelope using the hex key extracted from `window.location.hash`.
 */
export async function decryptDropShareEnvelope(
  encryptedData: string,
  shareKeyHex: string,
): Promise<DropSharePayload> {
  const shareKey = await importKey(shareKeyHex.trim());
  const plain = await decrypt(encryptedData, shareKey);
  return JSON.parse(plain) as DropSharePayload;
}
