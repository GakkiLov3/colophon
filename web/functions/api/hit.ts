/** 极简访问计数：只存站点、日期、路径和次数，不存 IP、不用 cookie。 */

interface D1Prepared {
  bind(...args: unknown[]): { run(): Promise<unknown> };
}
interface D1Like {
  prepare(sql: string): D1Prepared;
}
interface Env {
  DB: D1Like;
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function normalizeSite(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const site = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  if (site.length > 120) return null;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[a-z0-9._-]+)?$/.test(site) ? site : null;
}

function normalizePath(value: unknown): string {
  if (typeof value !== "string") return "/";
  const path = value.split("?")[0]?.split("#")[0] ?? "/";
  return (path.startsWith("/") ? path : `/${path}`).slice(0, 180);
}

export const onRequestOptions = async (): Promise<Response> => new Response(null, { status: 204, headers: CORS });

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  if (request.headers.get("Sec-GPC") === "1" || request.headers.get("DNT") === "1") {
    return new Response(null, { status: 204, headers: CORS });
  }

  let body: { site?: unknown; path?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: "bad_json" }, 400);
  }

  const site = normalizeSite(body.site);
  if (!site) return json({ error: "bad_site" }, 400);
  const path = normalizePath(body.path);
  const day = new Date().toISOString().slice(0, 10);

  await env.DB.prepare(
    `INSERT INTO hits (site, day, path, count) VALUES (?, ?, ?, 1)
     ON CONFLICT(site, day, path) DO UPDATE SET count = count + 1`,
  )
    .bind(site, day, path)
    .run();

  return json({ ok: true });
};
