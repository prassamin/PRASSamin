import { NextResponse, NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/config";
import { getOrigin } from "@/lib/url";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    redirect?: unknown;
  } | null;
  const rawRedirect =
    typeof body?.redirect === "string" ? body.redirect.trim() : "";
  const safeRedirect =
    rawRedirect.startsWith("/") &&
    !rawRedirect.startsWith("//") &&
    !rawRedirect.startsWith("/\\")
      ? rawRedirect
      : "/";

  const origin = await getOrigin();
  const response = NextResponse.redirect(new URL(safeRedirect, origin));
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
