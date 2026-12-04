export type LinkTargetType = "GLOBAL" | "LINK_IN_BIO";

export interface AdminLinkPlacement {
  id: string;
  target: LinkTargetType;
  order: number;
}

export interface AdminSocialLink {
  id: string;
  label: string;
  username: string | null;
  url: string;
  shortCode: string | null;
  targetUrl: string | null;
  icon: string;
  isActive: boolean;
  clicks: number;
  placements: AdminLinkPlacement[];
  createdAt: string;
  updatedAt: string;
}
