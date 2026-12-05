import { Metadata } from "next";
import { getCurrentUrl } from "./url";
import { APP_NAME, META_KEYWORDS } from "@/config";

export const metatag = async ({
  title,
  robots = "index, follow",
  keywords = [],
  image,
  description,
  type = "website",
  publishedTime,
  modifiedTime,
  authors,
  tags,
}: {
  title: string;
  robots?: string;
  keywords?: string[];
  image?: string;
  description?: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  tags?: string[];
}) => {
  const url = new URL(await getCurrentUrl());
  const canonicalUrl = `${url.origin}${url.pathname}`;
  const thumbnail =
    image || `${url.origin}/favicons/favicon-512x512-maskable.png`;

  const mergedKeywords: string[] = Array.from(
    new Set(META_KEYWORDS.concat(keywords)),
  );

  const openGraph: NonNullable<Metadata["openGraph"]> =
    type === "article"
      ? {
          title,
          url: canonicalUrl,
          siteName: APP_NAME,
          images: [
            {
              url: thumbnail,
              width: 1200,
              height: 630,
            },
          ],
          locale: "en_US",
          type: "article",
          ...(publishedTime ? { publishedTime } : {}),
          ...(modifiedTime ? { modifiedTime } : {}),
          ...(authors?.length ? { authors } : {}),
          ...(tags?.length ? { tags } : {}),
        }
      : {
          title,
          url: canonicalUrl,
          siteName: APP_NAME,
          images: [
            {
              url: thumbnail,
              width: 1200,
              height: 630,
            },
          ],
          locale: "en_US",
          type: "website",
        };

  const m: Metadata = {
    title,
    keywords: mergedKeywords,
    openGraph,
    twitter: {
      card: "summary_large_image",
      title,
      images: [thumbnail],
    },
    alternates: {
      canonical: canonicalUrl,
      languages: { "en-US": canonicalUrl },
    },
    robots,
  };

  if (description) {
    m.description = description;
    m.twitter!.description = description;
    m.openGraph!.description = description;
  }
  return m;
};