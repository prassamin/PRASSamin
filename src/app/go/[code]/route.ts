import { after, NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recordShortLinkClick } from "@/lib/shortener/analytics";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  if (!code || typeof code !== "string") {
    return NextResponse.redirect(new URL("/not-found", request.url), 307);
  }

  const link = await db.shortLink.findUnique({
    where: { code },
    select: {
      id: true,
      targetUrl: true,
      isActive: true,
      expiresAt: true,
      maxClicks: true,
      totalClicks: true,
    },
  });

  const isExpired =
    link?.expiresAt !== null &&
    link?.expiresAt !== undefined &&
    link.expiresAt.getTime() <= Date.now();

  const isLimitReached =
    link?.maxClicks !== null &&
    link?.maxClicks !== undefined &&
    link.totalClicks >= link.maxClicks;

  if (!link || !link.isActive || isExpired || isLimitReached) {
    return NextResponse.redirect(new URL("/not-found", request.url), {
      status: 307,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const reqHeaders = new Headers(request.headers);
  const searchParams = new URLSearchParams(request.nextUrl.searchParams);
  const isPrefetch =
    reqHeaders.get("purpose") === "prefetch" ||
    reqHeaders.get("sec-purpose") === "prefetch" ||
    reqHeaders.has("next-router-prefetch") ||
    reqHeaders.has("x-middleware-prefetch");

  if (!isPrefetch) {
    after(async () => {
      await recordShortLinkClick({
        shortLinkId: link.id,
        headers: reqHeaders,
        searchParams,
      });
    });
  }

  return NextResponse.redirect(link.targetUrl, {
    status: 307,
    headers: { "Cache-Control": "no-store" },
  });
}
