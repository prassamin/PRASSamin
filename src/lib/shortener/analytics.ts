import { createHmac } from "node:crypto";
import { AUTH_PRIVATE_KEY } from "@/config/env";
import { db } from "@/lib/db";

const BOT_REGEX =
  /bot|crawler|spider|slurp|mediapartners|facebookexternalhit|whatsapp|discordbot|twitterbot|slackbot|linkedinbot|telegrambot|applebot|bingpreview|curl|wget|python-requests|go-http-client|headlesschrome/i;

export function parseUserAgent(ua: string): {
  isBot: boolean;
  device: string;
  browser: string;
  os: string;
} {
  const isBot = !ua || BOT_REGEX.test(ua);

  let device = "desktop";
  if (isBot) {
    device = "bot";
  } else if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    device = "tablet";
  } else if (/mobi|iphone|ipod|android/i.test(ua)) {
    device = "mobile";
  }

  let browser = "Other";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/SamsungBrowser\//i.test(ua)) browser = "Samsung";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";

  let os = "Other";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/CrOS/i.test(ua)) os = "ChromeOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  return { isBot, device, browser, os };
}

export function extractReferrerHost(referer: string | null): string {
  if (!referer) return "direct";
  try {
    const host = new URL(referer).hostname.replace(/^www\./, "");
    return host || "direct";
  } catch {
    return "direct";
  }
}

export function extractGeo(headers: Headers): {
  country: string | null;
  city: string | null;
} {
  const rawCountry =
    headers.get("x-vercel-ip-country") || headers.get("cf-ipcountry") || null;
  const country =
    rawCountry && rawCountry !== "XX" && rawCountry !== "T1"
      ? rawCountry.toUpperCase()
      : null;

  const rawCity = headers.get("x-vercel-ip-city");
  let city: string | null = null;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity);
    } catch {
      city = rawCity;
    }
  }

  return { country, city };
}

export function computeVisitorHash(
  headers: Headers,
  ua: string,
  shortLinkId: string,
): string {
  const ip =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "unknown";

  return createHmac("sha256", AUTH_PRIVATE_KEY)
    .update(`${ip}|${ua}|${shortLinkId}`)
    .digest("hex")
    .slice(0, 32);
}

export async function recordShortLinkClick(params: {
  shortLinkId: string;
  headers: Headers;
  searchParams: URLSearchParams;
}): Promise<void> {
  const { shortLinkId, headers, searchParams } = params;

  try {
    const ua = headers.get("user-agent") || "";
    const { isBot, device, browser, os } = parseUserAgent(ua);
    const referrer = extractReferrerHost(headers.get("referer"));
    const { country, city } = extractGeo(headers);
    const visitorHash = computeVisitorHash(headers, ua, shortLinkId);

    const utmSource = searchParams.get("utm_source")?.slice(0, 100) || null;
    const utmMedium = searchParams.get("utm_medium")?.slice(0, 100) || null;
    const utmCampaign = searchParams.get("utm_campaign")?.slice(0, 100) || null;

    let isUnique = false;
    if (!isBot) {
      const existing = await db.shortLinkClick.findFirst({
        where: { shortLinkId, visitorHash, isBot: false },
        select: { id: true },
      });
      isUnique = !existing;
    }

    await db.$transaction([
      db.shortLinkClick.create({
        data: {
          shortLinkId,
          visitorHash,
          country,
          city,
          referrer,
          utmSource,
          utmMedium,
          utmCampaign,
          device,
          browser,
          os,
          isBot,
        },
      }),
      ...(!isBot
        ? [
            db.shortLink.update({
              where: { id: shortLinkId },
              data: {
                totalClicks: { increment: 1 },
                uniqueClicks: { increment: isUnique ? 1 : 0 },
                lastClickedAt: new Date(),
              },
            }),
          ]
        : []),
    ]);
  } catch (error) {
    console.error("Failed to record short link click:", error);
  }
}
