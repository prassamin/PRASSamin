import "../globals.css";
import NavigationBar from "@/components/navigation-bar";
import Footer from "@/components/footer";
import { getSiteLinks } from "@/lib/get-site-links";
import { SiteLinksProvider } from "@/providers/site-links-provider";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const socialLinks = await getSiteLinks("GLOBAL");

  return (
    <SiteLinksProvider links={socialLinks}>
      <NavigationBar />
      <main className="z-20 relative">{children}</main>
      <Footer />
    </SiteLinksProvider>
  );
}
