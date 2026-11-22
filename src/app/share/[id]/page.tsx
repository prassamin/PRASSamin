import type { Metadata } from "next";
import ShareView from "./view";

export const metadata: Metadata = {
  title: "Dropbox Share",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SharePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ShareView shareId={id} />;
}
