import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { APP_VERSION } from "../src/lib/feedback.ts";
import { onRequest as onTokenRequest } from "../functions/api/token.ts";
import { onRequest as onSiteCreated } from "../functions/api/site-created.ts";
import {
  createAdminSessionCookie,
  verifyAdminRequestSession,
} from "../functions-lib/admin-auth.ts";
import { colophonStringifyHandlers } from "../src/editor/remark-directives.ts";
import { EXPECTED_VERSION } from "../../scripts/verify-release-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const readRepo = (rel: string) => readFileSync(path.join(root, rel), "utf8");

function walkTs(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTs(full));
    else if (entry.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

test("single-source version parity across packages, core, mcp, web, changelog, release script and docs", () => {
  const corePkg = JSON.parse(readRepo("core/package.json")) as { version: string };
  const mcpPkg = JSON.parse(readRepo("mcp/package.json")) as { version: string };
  const webPkg = JSON.parse(readRepo("web/package.json")) as { version: string };
  const desktopTauri = JSON.parse(readRepo("desktop/src-tauri/tauri.conf.json")) as { version: string };
  const changelog = JSON.parse(readRepo("web/public/changelog.json")) as { version: string }[];
  const v = corePkg.version;
  assert.equal(mcpPkg.version, v);
  assert.equal(webPkg.version, v);
  assert.equal(desktopTauri.version, v);
  assert.ok(readRepo("desktop/src-tauri/Cargo.toml").includes(`version = "${v}"`));
  assert.equal(APP_VERSION, v);
  assert.equal(EXPECTED_VERSION, v);
  assert.equal(changelog[0]?.version, v);
  assert.ok(readRepo("core/src/github.ts").includes(`CORE_VERSION = "${v}"`));
  assert.ok(readRepo("mcp/src/config.ts").includes(`SERVER_VERSION = "${v}"`));
  assert.ok(readRepo("SECURITY.md").includes(`\`${v}\``));
  assert.ok(readRepo("README.md").includes(`**${v}**`));
  assert.ok(readRepo("README.zh.md").includes(`**${v}**`));
});

test("every Pages Function API endpoint exports onRequest and wires checkSharedRateLimit", () => {
  const files = walkTs(path.join(root, "web/functions/api"));
  assert.equal(files.length, 5, "expected 5 API endpoints");
  for (const file of files) {
    const rel = path.relative(root, file);
    const source = readFileSync(file, "utf8");
    assert.match(source, /export\s+(?:async\s+function|const)\s+onRequest\b/, `${rel} must export onRequest`);
    assert.match(source, /checkSharedRateLimit\s*\(/, `${rel} must call checkSharedRateLimit`);
  }
});

test("/api/token returns 405 on non-POST and 503 when OAuth env secrets are missing", async () => {
  const getResp = await onTokenRequest({
    request: new Request("https://colophonapp.pages.dev/api/token", { method: "GET" }),
    env: { GITHUB_CLIENT_ID: "", GITHUB_CLIENT_SECRET: "" },
  });
  assert.equal(getResp.status, 405);
  assert.equal(getResp.headers.get("Allow"), "POST");
  assert.equal(getResp.headers.get("Cache-Control"), "no-store");

  const missingEnvResp = await onTokenRequest({
    request: new Request("https://colophonapp.pages.dev/api/token", {
      method: "POST",
      headers: {
        Origin: "https://colophonapp.pages.dev",
        "Content-Type": "application/json",
        "CF-Connecting-IP": "198.51.100.201",
      },
      body: JSON.stringify({ code: "valid-looking-code" }),
    }),
    env: { GITHUB_CLIENT_ID: "", GITHUB_CLIENT_SECRET: "" },
  });
  assert.equal(missingEnvResp.status, 503);
  assert.deepEqual(await missingEnvResp.json(), { error: "oauth_unavailable" });
});

test("/api/site-created rejects foreign Origin and non-JSON before writing to D1", async () => {
  let dbPrepared = 0;
  const fakeDb = {
    prepare() {
      dbPrepared += 1;
      throw new Error("should not touch D1");
    },
    async batch() {
      dbPrepared += 1;
      throw new Error("should not touch D1");
    },
  };
  const env = { STATS_DB: fakeDb, STATS_HASH_SECRET: "secret" };

  const foreignOrigin = await onSiteCreated({
    request: new Request("https://colophonapp.pages.dev/api/site-created", {
      method: "POST",
      headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
      body: JSON.stringify({ source: "app", token: "x" }),
    }),
    env,
  });
  assert.equal(foreignOrigin.status, 403);

  const badType = await onSiteCreated({
    request: new Request("https://colophonapp.pages.dev/api/site-created", {
      method: "POST",
      headers: { Origin: "https://colophonapp.pages.dev", "Content-Type": "text/plain" },
      body: "junk",
    }),
    env,
  });
  assert.equal(badType.status, 415);
  assert.equal(dbPrepared, 0);
});

test("dedicated STATS_ADMIN_SESSION_SECRET decouples admin cookie verification from STATS_HASH_SECRET", async () => {
  const req = new Request("https://colophonapp.pages.dev/api/admin/session");
  const envA = {
    STATS_HASH_SECRET: "analytics-secret",
    STATS_ADMIN_SESSION_SECRET: "admin-secret-v1",
    STATS_ADMIN_GITHUB_ID: "42",
  };
  const cookieHeader = await createAdminSessionCookie(req, envA, 42, Date.UTC(2026, 11, 30, 0, 0, 0));
  const cookiePair = cookieHeader.split(";")[0] ?? "";
  const authedReq = new Request("https://colophonapp.pages.dev/api/stats", {
    headers: { Cookie: cookiePair },
  });
  assert.equal(await verifyAdminRequestSession(authedReq, envA, Date.UTC(2026, 11, 30, 1, 0, 0)), true);
  // Rotating STATS_ADMIN_SESSION_SECRET invalidates existing cookies without changing STATS_HASH_SECRET.
  const envRotated = { ...envA, STATS_ADMIN_SESSION_SECRET: "admin-secret-v2" };
  assert.equal(await verifyAdminRequestSession(authedReq, envRotated, Date.UTC(2026, 11, 30, 1, 0, 0)), false);
});

test("WYSIWYG color and font-size serializers strip CSS injection payloads", () => {
  const fakeState = {
    containerPhrasing: () => "hi",
  };
  const colorOut = colophonStringifyHandlers.colophonColor(
    { color: "red;background-image:url(https://evil.example/x)" },
    null,
    fakeState,
    {},
  );
  assert.equal(colorOut, '<span style="color:#c0392b">hi</span>');

  const sizeOut = colophonStringifyHandlers.colophonFontSize(
    { size: "16px;position:fixed;inset:0" },
    null,
    fakeState,
    {},
  );
  assert.equal(sizeOut, '<span style="font-size:20px">hi</span>');

  const okColor = colophonStringifyHandlers.colophonColor({ color: "#1e8449" }, null, fakeState, {});
  assert.equal(okColor, '<span style="color:#1e8449">hi</span>');
});

test("admin dashboard preserves OAuth error state and landing blocks analytics while redirecting", () => {
  const adminHtml = readRepo("web/admin/stats/index.html");
  assert.match(adminHtml, /response\.status === 403[\s\S]*?return true;/);
  assert.match(adminHtml, /!response\.ok[\s\S]*?return true;/);

  const landingHtml = readRepo("web/index.html");
  assert.ok(landingHtml.includes("window.__colophonRedirecting = true;"));
  assert.ok(landingHtml.includes("if (window.__colophonRedirecting) return;"));
});

test("useApp guards switchTheme/rollback with busyRef, bounds retryWatch, checks ghRef in ensureThemes and rejects >5MB uploads before base64", () => {
  const app = readRepo("web/src/lib/useApp.ts");
  assert.match(app, /const ensureThemes = useCallback[\s\S]*?!onlineRef\.current \|\| !ghRef\.current/);
  assert.match(app, /const switchTheme = useCallback[\s\S]*?if \(!site \|\| busyRef\.current !== ""\) return false;/);
  assert.match(app, /if \(rollbackBusyRef\.current \|\| busyRef\.current !== ""\)/);
  assert.match(app, /const uploadImage = useCallback[\s\S]*?if \(file\.size > 5 \* 1024 \* 1024\)/);
  assert.match(app, /const deadline = startedAt \+ 6 \* 60 \* 1000;/);
  assert.equal(app.includes("__lastError"), false);
});
