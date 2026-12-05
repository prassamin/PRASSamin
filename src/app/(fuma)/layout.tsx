import Footer from "@/components/footer";
import NavigationBar from "@/components/navigation-bar";
import { getSiteLinks } from "@/lib/get-site-links";
import { SiteLinksProvider } from "@/providers/site-links-provider";
import { source } from "@/lib/source";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import type { ReactNode } from "react";

export default async function Layout({ children }: { children: ReactNode }) {
    const socialLinks = await getSiteLinks("GLOBAL");
  return (
    <SiteLinksProvider links={socialLinks}>
      <DocsLayout
        sidebar={{ enabled: false }}
        nav={{
          component: <NavigationBar className="absolute top-0 left-0 z-50" />,
        }}
        tree={source.pageTree}
      >
        {children}
        <Footer />
      </DocsLayout>
    </SiteLinksProvider>
  );
}
