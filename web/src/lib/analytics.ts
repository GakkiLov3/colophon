export interface SiteStats {
  today: number;
  week: number;
  total: number;
  top: { path: string; count: number }[];
}

const ENDPOINT = "https://colophonapp.pages.dev/api/stats";

/** 站点 key 与主题里上报的格式一致：host + base，去掉协议和末尾斜杠 */
export function statsKey(siteUrl: string): string {
  return siteUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "");
}

export async function fetchStats(siteUrl: string): Promise<SiteStats | null> {
  try {
    const res = await fetch(`${ENDPOINT}?site=${encodeURIComponent(statsKey(siteUrl))}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as SiteStats;
  } catch {
    return null;
  }
}
