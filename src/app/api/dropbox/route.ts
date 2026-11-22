import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

function verifyHash(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      authHash?: string;
      encryptedMeta?: string;
      hasFile?: boolean;
      isChunked?: boolean;
      filePublicId?: string | null;
      fileUrl?: string | null;
      fileBytes?: number | null;
    };

    const authHash =
      typeof body?.authHash === "string" ? body.authHash.trim() : "";
    const encryptedMeta =
      typeof body?.encryptedMeta === "string" ? body.encryptedMeta.trim() : "";

    if (!authHash || authHash.length < 32) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    if (!encryptedMeta) {
      return NextResponse.json(
        { error: "Encrypted payload is required." },
        { status: 400 },
      );
    }

    const vault = await db.dropVault.findUnique({
      where: { id: "default" },
      select: { authHash: true },
    });

    if (!vault) {
      return NextResponse.json(
        { error: "Drop vault is not initialized." },
        { status: 404 },
      );
    }

    if (!verifyHash(authHash, vault.authHash)) {
      return NextResponse.json(
        { error: "Invalid passphrase." },
        { status: 401 },
      );
    }

    const hasFile = Boolean(body.hasFile);
    const isChunked = Boolean(body.isChunked);
    const filePublicId =
      hasFile && !isChunked && typeof body.filePublicId === "string"
        ? body.filePublicId.trim()
        : null;
    const fileUrl =
      hasFile && !isChunked && typeof body.fileUrl === "string"
        ? body.fileUrl.trim()
        : null;
    const fileBytes =
      hasFile && typeof body.fileBytes === "number" && body.fileBytes > 0
        ? Math.round(body.fileBytes)
        : null;

    if (hasFile && !isChunked) {
      if (
        !filePublicId ||
        !filePublicId.startsWith("pras/portfolio/drops/") ||
        !fileUrl ||
        !fileUrl.startsWith("https://")
      ) {
        return NextResponse.json(
          { error: "Invalid encrypted file reference." },
          { status: 400 },
        );
      }
    }

    const created = await db.drop.create({
      data: {
        encryptedMeta,
        hasFile,
        filePublicId,
        fileUrl,
        fileBytes,
      },
      select: { id: true, createdAt: true },
    });

    revalidatePath("/admin/dropbox");

    return NextResponse.json({
      success: true,
      id: created.id,
      createdAt: created.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("Failed to create drop:", error);
    return NextResponse.json(
      { error: "Failed to save drop." },
      { status: 500 },
    );
  }
}
