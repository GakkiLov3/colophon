export const SITE_CREATED_ENDPOINT = "https://colophonapp.pages.dev/api/site-created";

/**
 * Report a successful MCP site creation to Colophon's anonymous platform stats.
 * Fire-and-forget: never blocks or changes create_site, never logs the token.
 */
export function reportSiteCreated(token: string, fetchImpl: typeof fetch = fetch): void {
  if (!token) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3_000);
  void fetchImpl(SITE_CREATED_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, source: "mcp" }),
    signal: controller.signal,
    cache: "no-store",
    redirect: "error",
  })
    .then((response) => response?.body?.cancel?.().catch(() => undefined))
    .catch(() => undefined)
    .finally(() => clearTimeout(timer));
}
