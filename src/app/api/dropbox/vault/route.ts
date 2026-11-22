import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const vaultRow = await db.dropVault.findUnique({
      where: { id: "default" },
      select: { vaultMetadata: true },
    });

    if (!vaultRow?.vaultMetadata) {
      return NextResponse.json({
        initialized: false,
        vaultMetadata: null,
      });
    }

    const raw = vaultRow.vaultMetadata as Record<string, unknown>;
    const salt = typeof raw.salt === "string" ? raw.salt : "";
    const encryptedMasterKey =
      typeof raw.encryptedMasterKey === "string" ? raw.encryptedMasterKey : "";

    if (!salt || !encryptedMasterKey) {
      return NextResponse.json({
        initialized: false,
        vaultMetadata: null,
      });
    }

    // Never expose adminWrappedPassphrase or authHash to public routes
    return NextResponse.json({
      initialized: true,
      vaultMetadata: {
        salt,
        encryptedMasterKey,
      },
    });
  } catch (error) {
    console.error("Failed to fetch drop vault metadata:", error);
    return NextResponse.json(
      { error: "Failed to load drop vault." },
      { status: 500 },
    );
  }
}
