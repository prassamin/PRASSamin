"use client";

import React, { createContext, useContext, useMemo } from "react";
import type { SiteLinkItem } from "@/lib/get-site-links";

const SiteLinksContext = createContext<SiteLinkItem[]>([]);

interface SiteLinksProviderProps {
  links: SiteLinkItem[];
  children: React.ReactNode;
}

export const SiteLinksProvider: React.FC<SiteLinksProviderProps> = ({
  links,
  children,
}) => {
  return (
    <SiteLinksContext.Provider value={links}>
      {children}
    </SiteLinksContext.Provider>
  );
};

export type SiteLinkScheme = "http" | "https" | "mailto" | "tel" | "path";

export type SiteLinkCollection = SiteLinkItem[] & {
  httpOnly: () => SiteLinkCollection;
  mailtoOnly: () => SiteLinkCollection;
  relativeOnly: () => SiteLinkCollection;
  only: (...schemes: SiteLinkScheme[]) => SiteLinkCollection;
  exclude: (...schemes: SiteLinkScheme[]) => SiteLinkCollection;
};

function matchesScheme(url: string, scheme: SiteLinkScheme): boolean {
  const lower = url.trim().toLowerCase();
  switch (scheme) {
    case "http":
      return lower.startsWith("http://") || lower.startsWith("https://");
    case "https":
      return lower.startsWith("https://");
    case "mailto":
      return lower.startsWith("mailto:");
    case "tel":
      return lower.startsWith("tel:");
    case "path":
      return lower.startsWith("/") && !lower.startsWith("//");
  }
}

function enhanceSiteLinks(items: SiteLinkItem[]): SiteLinkCollection {
  const arr = [...items] as SiteLinkCollection;

  const defineHelper = (name: keyof Omit<SiteLinkCollection, keyof SiteLinkItem[]>, fn: (...args: any[]) => SiteLinkCollection) => {
    Object.defineProperty(arr, name, {
      value: fn,
      enumerable: false,
      configurable: true,
    });
  };

  defineHelper("httpOnly", () =>
    enhanceSiteLinks(arr.filter((l) => matchesScheme(l.targetUrl, "http"))),
  );
  defineHelper("mailtoOnly", () =>
    enhanceSiteLinks(arr.filter((l) => matchesScheme(l.targetUrl, "mailto"))),
  );
  defineHelper("relativeOnly", () =>
    enhanceSiteLinks(arr.filter((l) => matchesScheme(l.targetUrl, "path"))),
  );
  defineHelper("only", (...schemes: SiteLinkScheme[]) =>
    enhanceSiteLinks(
      arr.filter((l) => schemes.some((s) => matchesScheme(l.targetUrl, s))),
    ),
  );
  defineHelper("exclude", (...schemes: SiteLinkScheme[]) =>
    enhanceSiteLinks(
      arr.filter((l) => !schemes.some((s) => matchesScheme(l.targetUrl, s))),
    ),
  );

  return arr;
}

export function useSiteLinks(limit?: number): SiteLinkCollection {
  const links = useContext(SiteLinksContext);
  return useMemo(() => {
    const sliced =
      typeof limit === "number" && limit > 0 ? links.slice(0, limit) : links;
    return enhanceSiteLinks(sliced);
  }, [links, limit]);
}
