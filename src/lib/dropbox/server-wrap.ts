import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function getServerWrapKey(): Buffer {
  const secret =
    process.env.NEXT_AUTH_PRIVATE_KEY ||
    process.env.NEXT_PRIVATE_CLOUDINARY_API_SECRET ||
    process.env.NEXT_GITHUB_AUTH_CLIENT_SECRET;

  if (!secret) {
    throw new Error("Missing server secret for drop vault wrapping.");
  }

  return createHash("sha256").update(`drop-admin-wrap:${secret}`).digest();
}

export function wrapAdminPassphrase(passphrase: string): string {
  const key = getServerWrapKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(passphrase, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}.${tag.toString("hex")}.${encrypted.toString("hex")}`;
}

export function unwrapAdminPassphrase(wrapped: string): string | null {
  try {
    const parts = wrapped.split(".");
    if (parts.length !== 3) return null;
    const [ivHex, tagHex, dataHex] = parts;
    const key = getServerWrapKey();
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivHex, "hex"),
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}
