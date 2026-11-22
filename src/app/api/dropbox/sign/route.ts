import { NextRequest, NextResponse } from "next/server";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { cloudinary } from "@/lib/storage/provider";
import {
  CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET,
  CLOUDINARY_NAME,
} from "@/config/env";

function verifyHash(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { authHash?: string; count?: number };
    const authHash = typeof body?.authHash === "string" ? body.authHash.trim() : "";
    const rawCount = typeof body?.count === "number" ? Math.floor(body.count) : 1;
    const count = Math.max(1, Math.min(128, rawCount));

    if (!authHash || authHash.length < 32) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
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
      return NextResponse.json({ error: "Invalid passphrase." }, { status: 401 });
    }

    if (!CLOUDINARY_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      return NextResponse.json(
        { error: "Storage credentials are not configured." },
        { status: 500 },
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "pras/portfolio/drops";
    const batchId = randomUUID();

    const uploads = Array.from({ length: count }, (_, idx) => {
      const publicId =
        count === 1 ? `drop_${batchId}` : `drop_${batchId}_part_${idx}`;
      const signature = cloudinary.utils.api_sign_request(
        {
          folder,
          public_id: publicId,
          timestamp,
        },
        CLOUDINARY_API_SECRET,
      );
      return {
        index: idx,
        signature,
        timestamp,
        apiKey: CLOUDINARY_API_KEY,
        cloudName: CLOUDINARY_NAME,
        folder,
        publicId,
      };
    });

    return NextResponse.json({
      ...uploads[0],
      uploads,
    });
  } catch (error) {
    console.error("Drop sign error:", error);
    return NextResponse.json(
      { error: "Failed to sign upload." },
      { status: 500 },
    );
  }
}
