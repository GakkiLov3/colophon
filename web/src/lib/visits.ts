export const STATS_PRODUCTION_HOST = "colophonapp.pages.dev";
export const EVENTS_ENDPOINT = "/api/events";
export const SITE_CREATED_ENDPOINT = "/api/site-created";

export const APP_ROUTE_CATEGORIES = [
  "overview",
  "posts",
  "editor",
  "notes",
  "projects",
  "profile",
  "site",
  "theme",
  "history",
  "login",
  "setup",
  "other",
] as const;
export type AppRouteCategory = (typeof APP_ROUTE_CATEGORIES)[number];

export type SiteCreatedSource = "app" | "mcp";

/** Normalize an app hash route into a coarse, slug-free category. */
export function normalizeAppRoute(route: string): AppRouteCategory {
  const clean = route.replace(/^#?\/+/, "").split("?")[0]?.replace(/\/+$/, "") ?? "";
  if (clean === "") return "overview";
  const first = clean.split("/")[0] ?? "";
  if (!first) return "other";
  switch (first) {
    case "overview":
      return "overview";
    case "editor":
      return "editor";
    case "posts":
      return clean === "posts" ? "posts" : "editor";
    case "notes":
      return "notes";
    case "projects":
      return "projects";
    case "profile":
      return "profile";
    case "site":
      return "site";
    case "theme":
      return "theme";
    case "history":
      return "history";
    case "login":
      return "login";
    case "setup":
      return "setup";
    default:
      return "other";
  }
}

export interface StatsEnvironmentLike {
  hostname?: string;
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}

export function statsAllowed(environment: StatsEnvironmentLike = {}): boolean {
  if (environment.hostname !== STATS_PRODUCTION_HOST) return false;
  if (environment.doNotTrack === "1" || environment.doNotTrack === "yes") return false;
  if (environment.globalPrivacyControl === true) return false;
  return true;
}

export function browserStatsAllowed(): boolean {
  if (typeof location === "undefined") return false;
  const nav = typeof navigator === "undefined"
    ? undefined
    : (navigator as Navigator & { globalPrivacyControl?: boolean });
  return statsAllowed({
    hostname: location.hostname,
    doNotTrack: nav?.doNotTrack ?? null,
    globalPrivacyControl: nav?.globalPrivacyControl,
  });
}

export interface SendStatsOptions {
  fetchImpl?: typeof fetch;
  allowed?: boolean;
}

export async function sendStatsEvent(
  path: string,
  payload: unknown,
  options: SendStatsOptions = {},
): Promise<boolean> {
  if (!(options.allowed ?? browserStatsAllowed())) return false;
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    await fetchImpl(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
      cache: "no-store",
    });
    return true;
  } catch {
    return false;
  }
}

export function trackAppOpen(options: SendStatsOptions = {}): Promise<boolean> {
  return sendStatsEvent(EVENTS_ENDPOINT, { event: "app_open" }, options);
}

export function trackAppRoute(route: AppRouteCategory, options: SendStatsOptions = {}): Promise<boolean> {
  return sendStatsEvent(EVENTS_ENDPOINT, { event: "app_route", route }, options);
}

export function trackSiteCreated(
  source: SiteCreatedSource,
  token: string | null,
  options: SendStatsOptions = {},
): Promise<boolean> {
  if (!token) return Promise.resolve(false);
  return sendStatsEvent(SITE_CREATED_ENDPOINT, { token, source }, options);
}
