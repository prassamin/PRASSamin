import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id || typeof id !== "string") {
    return NextResponse.json({ error: "Invalid share ID." }, { status: 400 });
  }

  let body: { burnToken?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const burnToken = typeof body.burnToken === "string" ? body.burnToken : "";
  if (!burnToken) {
    return NextResponse.json(
      { error: "burnToken is required." },
      { status: 400 },
    );
  }

  const share = await db.dropShare.findUnique({
    where: { id },
    select: {
      id: true,
      burnAfterRead: true,
      burnTokenHash: true,
    },
  });

  if (!share) {
    return NextResponse.json({ burned: true, alreadyGone: true });
  }

  if (!share.burnAfterRead || !share.burnTokenHash) {
    return NextResponse.json(
      { error: "This share is not configured for burn-after-read." },
      { status: 400 },
    );
  }

  const candidateBuf = Buffer.from(
    createHash("sha256").update(burnToken).digest("hex"),
    "hex",
  );
  const storedBuf = Buffer.from(share.burnTokenHash, "hex");

  if (
    candidateBuf.length === 0 ||
    candidateBuf.length !== storedBuf.length ||
    !timingSafeEqual(candidateBuf, storedBuf)
  ) {
    return NextResponse.json(
      { error: "Invalid burn token." },
      { status: 403 },
    );
  }

  await db.dropShare.deleteMany({ where: { id } });

  return NextResponse.json(
    { burned: true },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
