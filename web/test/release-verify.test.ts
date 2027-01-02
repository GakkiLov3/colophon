import assert from "node:assert/strict";
import test from "node:test";
import {
  EXPECTED_VERSION,
  checkAssetConsistency,
  checkChangelog,
  checkSwConsistency,
  validateReleaseContext,
  extractAppAssets,
  extractSwCacheName,
  extractSwCacheNames,
  verifyRelease,
} from "../../scripts/verify-release-lib.mjs";

const LOCAL_HTML = `<!doctype html><html><head>
<link rel="stylesheet" href="/assets/app-AAAA1111.css">
<script type="module" src="/assets/app-BBBB2222.js"></script>
</head><body><div id="root"></div></body></html>`;

const LOCAL_SW = `const CACHE_NAME = "colophon-shell-0123456789ab";\nconst CACHE_PREFIX = "colophon-shell-";\n`;

const REMOTE_PAGES: Record<string, string> = {
  "/": "<!doctype html><title>Colophon</title>",
  "/app/": LOCAL_HTML,
  "/privacy/": "<!doctype html><title>Privacy · Colophon</title><h1>Privacy</h1>",
  "/terms/": "<!doctype html><title>Terms · Colophon</title><h1>Terms</h1>",
  "/changelog.json": JSON.stringify([{ id: EXPECTED_VERSION, version: EXPECTED_VERSION }]),
  "/manifest.webmanifest": JSON.stringify({ name: "Colophon", icons: [{ src: "/icon-192.png" }] }),
  "/mcp/colophon-mcp.mjs": "export const tools = ['get_site', 'rename_tag'];\n",
  "/app/sw.js": LOCAL_SW,
};

test("release context requires a clean tree at the requested commit", () => {
  const head = "a".repeat(40);
  assert.equal(validateReleaseContext({ headSha: head, statusPorcelain: "" }).ok, true);
  assert.equal(validateReleaseContext({ headSha: head, requestedSha: head, statusPorcelain: "" }).ok, true);

  const mismatch = validateReleaseContext({ headSha: head, requestedSha: "b".repeat(40), statusPorcelain: "" });
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.checks.find((check) => check.name === "git-sha")?.detail ?? "", /does not match HEAD/);

  const dirty = validateReleaseContext({ headSha: head, statusPorcelain: " M web/src/App.tsx\n?? tmp.txt\n" });
  assert.equal(dirty.ok, false);
  assert.match(dirty.checks.find((check) => check.name === "git-clean")?.detail ?? "", /2 uncommitted/);

  const noGit = validateReleaseContext({ headSha: "", statusPorcelain: "" });
  assert.equal(noGit.ok, false);
  assert.equal(noGit.checks.find((check) => check.name === "git-head")?.ok, false);
});

function fakeFetch(pages: Record<string, string> = REMOTE_PAGES, statuses: Record<string, number> = {}) {
  return async (url: string | URL | Request) => {
    const pathname = new URL(String(url)).pathname;
    const status = statuses[pathname] ?? (pathname in pages ? 200 : 404);
    const body = pages[pathname] ?? "";
    return {
      status,
      headers: { get: (name: string) => (name.toLowerCase() === "content-type" ? "text/html; charset=utf-8" : null) },
      text: async () => body,
    } as unknown as Response;
  };
}

test("extractAppAssets collects hashed app JS/CSS from built HTML", () => {
  const assets = extractAppAssets(LOCAL_HTML);
  assert.deepEqual(assets.js, ["/assets/app-BBBB2222.js"]);
  assert.deepEqual(assets.css, ["/assets/app-AAAA1111.css"]);
  // duplicates, query strings and unrelated chunks are ignored
  const noisy = `${LOCAL_HTML}<script src="/assets/app-BBBB2222.js"></script><script src="/assets/index-XXXX.js"></script><link href="assets/app-CCCC3333.css" rel="stylesheet">`;
  const parsed = extractAppAssets(noisy);
  assert.deepEqual(parsed.js, ["/assets/app-BBBB2222.js"]);
  assert.deepEqual(parsed.css, ["/assets/app-AAAA1111.css", "/assets/app-CCCC3333.css"]);
});

test("extractSwCacheName reads the colophon-shell-* cache name, not the prefix constant", () => {
  assert.equal(extractSwCacheName(LOCAL_SW), "colophon-shell-0123456789ab");
  assert.deepEqual(extractSwCacheNames(LOCAL_SW), ["colophon-shell-0123456789ab"]);
  assert.equal(extractSwCacheName("/* no cache here */"), null);
});

test("asset and service worker consistency checks fail when production drifts", () => {
  assert.equal(checkAssetConsistency(LOCAL_HTML, LOCAL_HTML).ok, true);
  const staleHtml = LOCAL_HTML.replace("app-BBBB2222.js", "app-OLDOLD00.js");
  const mismatch = checkAssetConsistency(staleHtml, LOCAL_HTML);
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.detail, /missing from production: \/assets\/app-BBBB2222\.js/);
  assert.match(mismatch.detail, /unexpected in production: \/assets\/app-OLDOLD00\.js/);

  assert.equal(checkSwConsistency(LOCAL_SW, LOCAL_SW).ok, true);
  const staleSw = LOCAL_SW.replace("0123456789ab", "ffffffffffff");
  const swMismatch = checkSwConsistency(staleSw, LOCAL_SW);
  assert.equal(swMismatch.ok, false);
  assert.match(swMismatch.detail, /production=colophon-shell-ffffffffffff/);
  assert.match(swMismatch.detail, /local=colophon-shell-0123456789ab/);
  assert.equal(checkSwConsistency("<html>fallback</html>", LOCAL_SW).ok, false);
});

test("changelog check requires first version matching EXPECTED_VERSION", () => {
  assert.equal(checkChangelog(JSON.stringify([{ version: EXPECTED_VERSION }])).ok, true);
  assert.equal(checkChangelog(JSON.stringify([{ version: "1.0.2" }])).ok, false);
  assert.equal(checkChangelog(JSON.stringify([{ version: "0.9.9" }])).ok, false);
  assert.equal(checkChangelog("not json").ok, false);
  assert.equal(checkChangelog("[]").ok, false);
});

test("verifyRelease passes when production matches local dist", async () => {
  const result = await verifyRelease({
    baseUrl: "https://example.test",
    sha: "abc123",
    local: { appHtml: LOCAL_HTML, swJs: LOCAL_SW },
    fetchImpl: fakeFetch(),
  });
  assert.equal(result.ok, true, result.checks.map((check) => `${check.name}: ${check.detail}`).join("\n"));
  assert.equal(result.sha, "abc123");
  assert.ok(result.checks.some((check) => check.name === "app-assets" && check.ok));
  assert.ok(result.checks.some((check) => check.name === "service-worker-cache" && check.ok));
});

test("verifyRelease fails on asset drift, SW drift, bad changelog and HTTP errors", async () => {
  const driftPages = {
    ...REMOTE_PAGES,
    "/app/": LOCAL_HTML.replace("app-BBBB2222.js", "app-OLDOLD00.js"),
    "/app/sw.js": LOCAL_SW.replace("0123456789ab", "ffffffffffff"),
    "/changelog.json": JSON.stringify([{ version: "0.9.0" }]),
  };
  const drift = await verifyRelease({
    baseUrl: "https://example.test",
    local: { appHtml: LOCAL_HTML, swJs: LOCAL_SW },
    fetchImpl: fakeFetch(driftPages),
  });
  assert.equal(drift.ok, false);
  const failedNames = drift.checks.filter((check) => !check.ok).map((check) => check.name);
  assert.ok(failedNames.includes("app-assets"));
  assert.ok(failedNames.includes("service-worker-cache"));
  assert.ok(failedNames.includes("changelog-version"));

  const broken = await verifyRelease({
    baseUrl: "https://example.test",
    local: { appHtml: LOCAL_HTML, swJs: LOCAL_SW },
    fetchImpl: fakeFetch(REMOTE_PAGES, { "/privacy/": 500, "/terms/": 404 }),
  });
  assert.equal(broken.ok, false);
  const pathFailures = broken.checks.filter((check) => !check.ok && check.name.startsWith("path "));
  assert.equal(pathFailures.length, 2);
  assert.match(pathFailures.map((check) => check.detail).join("\n"), /HTTP 500/);
});

test("verifyRelease reports network failures clearly", async () => {
  const failure = Object.assign(new Error("fetch failed"), { cause: Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" }) });
  const result = await verifyRelease({
    baseUrl: "https://example.test",
    local: { appHtml: LOCAL_HTML, swJs: LOCAL_SW },
    fetchImpl: async () => {
      throw failure;
    },
  });
  assert.equal(result.ok, false);
  const detail = result.checks.find((check) => check.name === "path /")?.detail ?? "";
  assert.match(detail, /https:\/\/example\.test\//);
  assert.match(detail, /network error: fetch failed \/ ENOTFOUND/);
  assert.match(detail, /check DNS, proxy or connectivity/);
});

test("verifyRelease fails clearly when local dist is missing", async () => {
  const result = await verifyRelease({
    baseUrl: "https://example.test",
    distDir: "/nonexistent/colophon-dist",
    fetchImpl: fakeFetch(),
  });
  assert.equal(result.ok, false);
  assert.equal(result.checks[0]?.name, "local-dist");
  assert.match(result.checks[0]?.detail ?? "", /pnpm --filter @colophon\/web build/);
});
