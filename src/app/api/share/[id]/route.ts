import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id || typeof id !== "string") {
    return NextResponse.json({ error: "Invalid share ID." }, { status: 400 });
  }

  const share = await db.dropShare.findUnique({
    where: { id },
    select: {
      id: true,
      encryptedData: true,
      burnAfterRead: true,
      expiresAt: true,
      createdAt: true,
    },
  });

  if (!share) {
    return NextResponse.json(
      { error: "Share not found or already burned." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (share.expiresAt && share.expiresAt.getTime() <= Date.now()) {
    await db.dropShare.deleteMany({ where: { id } });
    return NextResponse.json(
      { error: "This share link has expired." },
      { status: 410, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      id: share.id,
      encryptedData: share.encryptedData,
      burnAfterRead: share.burnAfterRead,
      expiresAt: share.expiresAt ? share.expiresAt.toISOString() : null,
      createdAt: share.createdAt.toISOString(),
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
