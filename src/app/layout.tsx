import "./globals.css";
import { poppins, rethinkSans, inter } from "@/config/fonts";
import { Metadata } from "next";
import { RootProviders } from "@/providers/root-providers";
import { getOwnerCached, toPublicOwner } from "@/lib/github";
import { getSiteLinks } from "@/lib/get-site-links";
import {
  APP_NAME,
  CREATOR,
  CREATOR_LINK,
  META_DESCRIPTION,
  META_KEYWORDS,
  PUBLISHER,
} from "@/config";

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0a0a0a",
};

export const generateMetadata = async (): Promise<Metadata> => {
  return {
    title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
    description: META_DESCRIPTION,
    keywords: META_KEYWORDS,
    publisher: PUBLISHER,
    creator: CREATOR,
    authors: [
      {
        name: CREATOR,
        url: CREATOR_LINK,
      },
    ],
    appleWebApp: {
      title: APP_NAME,
    },
    icons: {
      icon: [
        { url: "/favicons/favicon-96x96.png", sizes: "96x96" },
        { url: "/favicons/favicon-192x192.png", sizes: "192x192" },
        { url: "/favicons/favicon-512x512.png", sizes: "512x512" },
        { url: "/favicons/favicon.svg" },
      ],
      shortcut: ["/favicons/favicon.svg"],
      apple: [
        {
          url: "/favicons/favicon-192x192.png",
          sizes: "192x192",
          type: "image/png",
        },
      ],
    },
    manifest: "/favicons/site.webmanifest",
    openGraph: {
      title: APP_NAME,
      description: META_DESCRIPTION,
      type: "website",
      siteName: APP_NAME,
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: APP_NAME,
      description: META_DESCRIPTION,
    },
  };
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Resolve the GitHub token owner once (cached in memory) and expose only
  // its PUBLIC fields to the app (no ids/secrets) for UI visualization.
  const [ownerResult, socialLinks] = await Promise.all([
    getOwnerCached(),
    getSiteLinks("GLOBAL"),
  ]);
  const owner = toPublicOwner(ownerResult.owner);

  const sameAs = socialLinks
    .map((l) => l.targetUrl)
    .filter((u) => u.startsWith("https://") || u.startsWith("http://"));
  const emailLink = socialLinks.find((l) => l.targetUrl.startsWith("mailto:"));

  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: owner?.name || "PRAS Samin",
    alternateName: [APP_NAME, owner?.username].filter(Boolean),
    url: CREATOR_LINK,
    ...(owner?.avatar_url ? { image: owner.avatar_url } : {}),
    description: owner?.bio || META_DESCRIPTION,
    jobTitle: "Software Engineer",
    ...(emailLink
      ? { email: emailLink.targetUrl.replace(/^mailto:/, "") }
      : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };

  return (
    <html
      className="dark overflow-x-clip"
      lang="en"
      suppressHydrationWarning={true}
    >
      <body
        className={`${poppins.className} ${rethinkSans.variable} ${inter.variable} antialiased overflow-x-clip`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(personJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <RootProviders initialOwner={owner}>{children}</RootProviders>
      </body>
    </html>
  );
}
