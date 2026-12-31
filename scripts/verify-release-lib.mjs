// Shared logic for scripts/verify-release.mjs and web/test/release-verify.test.ts.
// Pure helpers plus an injectable fetch runner; the CLI handles args, git and exit codes.
import { readFileSync } from "node:fs";
import path from "node:path";

export const DEFAULT_BASE_URL = "https://colophonapp.pages.dev";
export const EXPECTED_VERSION = "1.0.2";
export const DEFAULT_TIMEOUT_MS = 15_000;

export const REQUIRED_PATHS = [
  { path: "/", name: "landing" },
  { path: "/app/", name: "app" },
  { path: "/privacy/", name: "privacy" },
  { path: "/terms/", name: "terms" },
  { path: "/changelog.json", name: "changelog" },
  { path: "/manifest.webmanifest", name: "manifest" },
  { path: "/mcp/colophon-mcp.mjs", name: "mcp" },
  { path: "/app/sw.js", name: "service-worker" },
];

/** Release must be verified from a clean checkout at the exact commit being released. */
export function validateReleaseContext({ headSha, requestedSha = "", statusPorcelain = "" }) {
  const checks = [];
  const head = String(headSha || "").trim();
  const requested = String(requestedSha || "").trim();
  checks.push({
    name: "git-head",
    ok: Boolean(head),
    detail: head ? `HEAD=${head}` : "cannot resolve git HEAD",
  });
  checks.push({
    name: "git-sha",
    ok: Boolean(head) && (!requested || requested === head),
    detail: requested
      ? requested === head
        ? `--sha matches HEAD (${head})`
        : `--sha ${requested} does not match HEAD ${head}`
      : `uses HEAD (${head})`,
  });
  const dirtyLines = String(statusPorcelain || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  checks.push({
    name: "git-clean",
    ok: dirtyLines.length === 0,
    detail:
      dirtyLines.length === 0
        ? "working tree is clean"
        : `working tree has ${dirtyLines.length} uncommitted change(s): ${dirtyLines.slice(0, 5).join(", ")}`,
  });
  return { ok: checks.every((check) => check.ok), checks };
}

const APP_ASSET_RE = /(?:\/|["'(\s])assets\/(app-[A-Za-z0-9_-]+\.(?:js|css))/g;
const SW_CACHE_RE = /colophon-shell-[A-Za-z0-9]+/g;

export function extractAppAssets(html) {
  const js = new Set();
  const css = new Set();
  for (const match of String(html).matchAll(APP_ASSET_RE)) {
    const ref = `/assets/${match[1]}`;
    if (match[1].endsWith(".js")) js.add(ref);
    else css.add(ref);
  }
  return {
    js: [...js].sort(),
    css: [...css].sort(),
  };
}

export function extractSwCacheNames(source) {
  return [...new Set([...String(source).matchAll(SW_CACHE_RE)].map((match) => match[0]))].sort();
}

export function extractSwCacheName(source) {
  return extractSwCacheNames(source)[0] ?? null;
}

export function describeFetchError(error) {
  const message = error instanceof Error ? error.message : String(error);
  const cause = error && typeof error === "object" ? error.cause : undefined;
  const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "";
  const causeMessage = cause instanceof Error ? cause.message : "";
  const detail = [message, code, causeMessage].filter(Boolean).join(" / ");
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return `request timed out (${detail})`;
  }
  return `network error: ${detail || "unknown failure"} (check DNS, proxy or connectivity)`;
}

export async function fetchText(fetchImpl, url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const startedAt = Date.now();
  try {
    const response = await fetchImpl(url, {
      redirect: "follow",
      headers: { "user-agent": "colophon-release-verify/1.0" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await response.text();
    return {
      status: response.status,
      ok: response.status === 200,
      contentType: response.headers?.get?.("content-type") ?? "",
      text,
      durationMs: Date.now() - startedAt,
      error: null,
    };
  } catch (error) {
    return {
      status: 0,
      ok: false,
      contentType: "",
      text: "",
      durationMs: Date.now() - startedAt,
      error: describeFetchError(error),
    };
  }
}

export function checkHtml(name, pathname, html, markers) {
  if (!html || html.trim().length === 0) {
    return { name, ok: false, detail: `${pathname}: empty response body` };
  }
  const missing = markers.filter((marker) => !html.includes(marker));
  if (missing.length > 0) {
    return { name, ok: false, detail: `${pathname}: response is missing expected marker(s): ${missing.join(", ")}` };
  }
  return { name, ok: true, detail: `${pathname}: contains ${markers.join(", ")}` };
}

export function parseChangelog(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return { ok: false, version: null, error: `invalid changelog JSON: ${error instanceof Error ? error.message : String(error)}` };
  }
  const entries = Array.isArray(data) ? data : Array.isArray(data?.entries) ? data.entries : null;
  if (!entries || entries.length === 0) {
    return { ok: false, version: null, error: "changelog has no entries" };
  }
  const version = entries[0]?.version;
  if (typeof version !== "string" || version.trim() === "") {
    return { ok: false, version: null, error: "changelog first entry has no version" };
  }
  return { ok: true, version, error: null };
}

export function checkChangelog(text, expectedVersion = EXPECTED_VERSION) {
  const parsed = parseChangelog(text);
  if (!parsed.ok) return { name: "changelog-version", ok: false, detail: `/changelog.json: ${parsed.error}` };
  if (parsed.version !== expectedVersion) {
    return {
      name: "changelog-version",
      ok: false,
      detail: `/changelog.json: first version is ${parsed.version}, expected ${expectedVersion}`,
    };
  }
  return { name: "changelog-version", ok: true, detail: `/changelog.json: first version is ${parsed.version}` };
}

export function checkManifest(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return { name: "manifest-content", ok: false, detail: `/manifest.webmanifest: invalid JSON: ${error instanceof Error ? error.message : String(error)}` };
  }
  if (typeof data?.name !== "string" || data.name.trim() === "") {
    return { name: "manifest-content", ok: false, detail: "/manifest.webmanifest: missing app name" };
  }
  if (!Array.isArray(data.icons) || data.icons.length === 0) {
    return { name: "manifest-content", ok: false, detail: "/manifest.webmanifest: missing icons" };
  }
  return { name: "manifest-content", ok: true, detail: `/manifest.webmanifest: name=${data.name}, icons=${data.icons.length}` };
}

function setsEqual(a, b) {
  if (a.length !== b.length) return false;
  return a.every((value, index) => value === b[index]);
}

function describeDiff(label, remote, local) {
  const missing = local.filter((item) => !remote.includes(item));
  const extra = remote.filter((item) => !local.includes(item));
  const parts = [];
  if (missing.length) parts.push(`missing from production: ${missing.join(", ")}`);
  if (extra.length) parts.push(`unexpected in production: ${extra.join(", ")}`);
  if (parts.length === 0 && !setsEqual(remote, local)) parts.push("sets differ");
  return `${label}: ${parts.join("; ") || "mismatch"}`;
}

export function checkAssetConsistency(remoteHtml, localHtml) {
  const remote = extractAppAssets(remoteHtml);
  const local = extractAppAssets(localHtml);
  if (local.js.length === 0 || local.css.length === 0) {
    return {
      name: "app-assets",
      ok: false,
      detail: `local dist/app/index.html must reference at least one assets/app-*.js and one assets/app-*.css (found js=${local.js.length}, css=${local.css.length})`,
    };
  }
  const remoteList = [...remote.js, ...remote.css];
  const localList = [...local.js, ...local.css];
  if (!setsEqual(remoteList, localList)) {
    return { name: "app-assets", ok: false, detail: describeDiff("/app/ assets", remoteList, localList) };
  }
  return { name: "app-assets", ok: true, detail: `/app/ assets match local build: ${remoteList.join(", ")}` };
}

export function checkSwConsistency(remoteSw, localSw) {
  const local = extractSwCacheNames(localSw);
  const remote = extractSwCacheNames(remoteSw);
  if (local.length === 0) {
    return { name: "service-worker-cache", ok: false, detail: "local dist/app/sw.js has no colophon-shell-* cache name" };
  }
  if (remote.length === 0) {
    return { name: "service-worker-cache", ok: false, detail: `/app/sw.js has no colophon-shell-* cache name (got HTML fallback?)` };
  }
  if (!setsEqual(remote, local)) {
    return {
      name: "service-worker-cache",
      ok: false,
      detail: `service worker cache mismatch: production=${remote.join(", ")} local=${local.join(", ")}`,
    };
  }
  return { name: "service-worker-cache", ok: true, detail: `service worker cache matches local build: ${local.join(", ")}` };
}

export function loadLocalDist(distDir) {
  const appHtmlPath = path.join(distDir, "app", "index.html");
  const swPath = path.join(distDir, "app", "sw.js");
  const read = (file) => {
    try {
      return { text: readFileSync(file, "utf8"), error: null };
    } catch (error) {
      return { text: null, error: error instanceof Error ? error.message : String(error) };
    }
  };
  const appHtml = read(appHtmlPath);
  const sw = read(swPath);
  return { appHtml: appHtml.text, swJs: sw.text, errors: [appHtml.error, sw.error].filter(Boolean) };
}

export async function verifyRelease({
  baseUrl = DEFAULT_BASE_URL,
  sha = "",
  distDir = "web/dist",
  local = null,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  expectedVersion = EXPECTED_VERSION,
} = {}) {
  const base = String(baseUrl).replace(/\/+$/, "");
  const checks = [];
  let localDist = local;
  if (!localDist) {
    localDist = loadLocalDist(distDir);
    if (localDist.errors.length > 0 || localDist.appHtml === null || localDist.swJs === null) {
      checks.push({
        name: "local-dist",
        ok: false,
        detail: `local build output missing in ${distDir}: ${localDist.errors.join("; ") || "app/index.html or app/sw.js not found"}; run \`pnpm --filter @colophon/web build\` first`,
      });
      return { ok: false, sha, baseUrl: base, checks };
    }
  }

  const fetched = await Promise.all(
    REQUIRED_PATHS.map(async (entry) => {
      const url = `${base}${entry.path}`;
      const result = await fetchText(fetchImpl, url, timeoutMs);
      return { ...entry, url, ...result };
    }),
  );

  const byPath = new Map(fetched.map((item) => [item.path, item]));
  for (const item of fetched) {
    if (item.error) {
      checks.push({ name: `path ${item.path}`, ok: false, detail: `${item.url}: ${item.error}` });
    } else if (!item.ok) {
      checks.push({ name: `path ${item.path}`, ok: false, detail: `${item.url}: HTTP ${item.status} (expected 200)` });
    } else {
      checks.push({ name: `path ${item.path}`, ok: true, detail: `${item.url}: HTTP 200 in ${item.durationMs}ms` });
    }
  }

  const landing = byPath.get("/");
  if (landing?.ok) {
    checks.push(checkHtml("landing-content", "/", landing.text, ["Colophon"]));
  }
  const app = byPath.get("/app/");
  if (app?.ok) {
    checks.push(checkHtml("app-content", "/app/", app.text, ['id="root"']));
    checks.push(checkAssetConsistency(app.text, localDist.appHtml));
  }
  const privacy = byPath.get("/privacy/");
  if (privacy?.ok) {
    checks.push(checkHtml("privacy-content", "/privacy/", privacy.text, ["Privacy"]));
  }
  const terms = byPath.get("/terms/");
  if (terms?.ok) {
    checks.push(checkHtml("terms-content", "/terms/", terms.text, ["Terms"]));
  }
  const changelog = byPath.get("/changelog.json");
  if (changelog?.ok) {
    checks.push(checkChangelog(changelog.text, expectedVersion));
  }
  const manifest = byPath.get("/manifest.webmanifest");
  if (manifest?.ok) {
    checks.push(checkManifest(manifest.text));
  }
  const mcp = byPath.get("/mcp/colophon-mcp.mjs");
  if (mcp?.ok) {
    checks.push(checkHtml("mcp-content", "/mcp/colophon-mcp.mjs", mcp.text, ["get_site", "rename_tag"]));
  }
  const sw = byPath.get("/app/sw.js");
  if (sw?.ok) {
    checks.push(checkSwConsistency(sw.text, localDist.swJs));
  }

  return {
    ok: checks.every((check) => check.ok),
    sha,
    baseUrl: base,
    checks,
  };
}
