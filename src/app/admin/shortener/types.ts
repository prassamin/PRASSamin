export interface AdminShortLink {
  id: string;
  code: string;
  targetUrl: string;
  title: string | null;
  isActive: boolean;
  expiresAt: string | null;
  maxClicks: number | null;
  totalClicks: number;
  uniqueClicks: number;
  lastClickedAt: string | null;
  linkedSocialLabel: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsBreakdownItem {
  name: string;
  count: number;
}

export interface AnalyticsTimelinePoint {
  date: string;
  clicks: number;
  unique: number;
}

export interface ShortLinkAnalyticsData {
  totalClicks: number;
  uniqueClicks: number;
  botClicks: number;
  timeline: AnalyticsTimelinePoint[];
  countries: AnalyticsBreakdownItem[];
  referrers: AnalyticsBreakdownItem[];
  devices: AnalyticsBreakdownItem[];
  browsers: AnalyticsBreakdownItem[];
  os: AnalyticsBreakdownItem[];
}
