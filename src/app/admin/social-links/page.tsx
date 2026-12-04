import { cache } from "react";
import { metatag } from "@/lib/metatag";
import { AdminBody } from "@/app/admin/components/admin-body";
import { LinksView } from "./view";
import { fetchAdminSocialLinks } from "./queries";
import type { AdminSocialLink } from "./types";

export const dynamic = "force-dynamic";

const getAdminLinks = cache(async (): Promise<AdminSocialLink[]> => {
  try {
    return await fetchAdminSocialLinks();
  } catch (error) {
    console.error("Failed to load admin links:", error);
    return [];
  }
});

export const generateMetadata = () => {
  return metatag({
    title: "Social Links | Admin",
    robots: "noindex, nofollow",
  });
};

export default async function AdminLinksPage() {
  const links = await getAdminLinks();

  return (
    <AdminBody>
      <LinksView initialLinks={links} />
    </AdminBody>
  );
}
