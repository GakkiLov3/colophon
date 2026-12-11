interface D1Statement {
  bind(...args: unknown[]): { all<T>(): Promise<{ results: T[] }> };
}
interface D1Like {
  prepare(sql: string): D1Statement;
}
interface Env {
  DB: D1Like;
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function normalizeSite(value: string | null): string | null {
  if (!value) return null;
  const site = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  if (site.length > 120) return null;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[a-z0-9._-]+)?$/.test(site) ? site : null;
}

export const onRequestOptions = async (): Promise<Response> => new Response(null, { status: 204, headers: CORS });

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  const url = new URL(request.url);
  const site = normalizeSite(url.searchParams.get("site"));
  if (!site) return json({ error: "bad_site" }, 400);

  const days = await env.DB.prepare(
    `SELECT day, SUM(count) AS c FROM hits WHERE site = ? GROUP BY day`,
  )
    .bind(site)
    .all<{ day: string; c: number }>();

  const top = await env.DB.prepare(
    `SELECT path, SUM(count) AS c FROM hits WHERE site = ? GROUP BY path ORDER BY c DESC LIMIT 5`,
  )
    .bind(site)
    .all<{ path: string; c: number }>();

  const today = new Date().toISOString().slice(0, 10);
  const weekStart = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const rows = days.results;

  return json({
    today: rows.find((row) => row.day === today)?.c ?? 0,
    week: rows.filter((row) => row.day >= weekStart).reduce((sum, row) => sum + row.c, 0),
    total: rows.reduce((sum, row) => sum + row.c, 0),
    top: top.results.map((row) => ({ path: row.path, count: row.c })),
  });
};
