import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { APP_VERSION } from "../src/lib/feedback.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("privacy and terms pages are standalone bilingual documents without Colophon analytics", () => {
  for (const path of ["../public/privacy/index.html", "../public/terms/index.html"]) {
    const page = read(path);
    assert.match(page, /<html lang="zh-CN" data-lang="zh"/);
    assert.match(page, /data-lang-toggle/);
    assert.match(page, /data-theme-toggle/);
    assert.match(page, /data-l="zh"/);
    assert.match(page, /data-l="en"/);
    assert.match(page, /<main id="main-content"/);
    assert.match(page, /<a href="\/privacy\/"/);
    assert.match(page, /<a href="\/terms\/"/);
    assert.match(page, /<html[^>]+data-title-zh="[^"]+"[^>]+data-title-en="[^"]+"/);
    assert.match(page, /<head>[\s\S]*root\.dataset\.lang = lang;[\s\S]*<\/head>/);
    assert.match(page, /--accent: #275c48;/);
    assert.match(page, /--accent: #a4d8b6;/);
    assert.match(page, /@media \(prefers-contrast: more\)/);
    assert.equal(/<body[^>]+data-title-/.test(page), false);
    assert.equal(/<script[^>]+src=/.test(page), false);
    const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1] ?? "").join("\n");
    assert.equal(/fetch\(|XMLHttpRequest|sendBeacon|goatcounter|gc\.zgo|cloudflareinsights|\/api\//i.test(scripts), false);
    assert.equal(/localStorage\.getItem\("colophon\.token"\)/.test(page), false);
  }
});

test("privacy notice covers data flows, retention, vendors, contacts, and measured Cloudflare beacon behavior", () => {
  const privacy = read("../public/privacy/index.html");
  for (const required of [
    "public_repo",
    "sessionStorage",
    "colophon.token",
    "/api/site-created",
    "create_site",
    "colophon.changelog.v1.",
    "visit_daily",
    "site_created_daily",
    "site_created_totals",
    "365 天",
    "HMAC-SHA-256",
    "Cloudflare Web Analytics",
    "static.cloudflareinsights.com",
    "cloudflareinsights.com/cdn-cgi/rum",
    "DNT / GPC",
    "goatcounter.com/privacy",
    "github.com/GakkiLov3/colophon/issues",
    "security/advisories/new",
    "colophon-demo",
    "/terms/",
    "2026-12-25",
    "colophon_admin_session",
    "colophon.adminState",
    "read:user",
    "HttpOnly",
    "SameSite=Strict",
  ]) {
    assert.equal(privacy.includes(required), true, `privacy page missing ${required}`);
  }
  assert.match(privacy, /启用 DNT 或 GPC 时[\s\S]*?Cloudflare[\s\S]*?仍会加载/);
  assert.match(privacy, /Device Flow token[\s\S]*?\/api\/site-created/);
  assert.match(privacy, /GITHUB_TOKEN<\/code> 环境变量不会被发送/);
  assert.match(privacy, /visit_daily<\/code> 的过期行在后续 <code>\/api\/events<\/code> 请求时清理/);
  assert.match(privacy, /site_created_daily<\/code> 的过期行在后续 <code>\/api\/site-created<\/code> 或 <code>\/api\/stats<\/code> 请求时清理/);
  assert.equal(privacy.includes("colophon.statsKey"), false);
  assert.equal(privacy.includes("不会发送给 Colophon 服务器"), false);
  assert.equal(privacy.includes("is not sent to Colophon servers"), false);
  assert.equal(privacy.includes("完整简短说明"), false);
  assert.equal(privacy.includes("short <a href=\"/terms/\">Terms</a> for the full summary"), false);
  const terms = read("../public/terms/index.html");
  for (const required of ["MIT", "GitHub Pages", "按“现状”", "安全", "隐私政策", "/privacy/", "2026-12-30", "本地运行的 Colophon MCP"]) {
    assert.equal(terms.includes(required), true, `terms page missing ${required}`);
  }
});

test("public entry points link to privacy and terms and SECURITY.md points to private advisories", () => {
  const landing = read("../index.html");
  assert.match(landing, /href="\/privacy\/"[\s\S]*?href="\/terms\/"[\s\S]*?GitHub/);
  const auth = read("../src/components/AuthTopbar.tsx");
  assert.match(auth, /href="\/privacy\/"[\s\S]*?href="\/terms\/"/);
  assert.match(auth, /target="_blank" rel="noopener noreferrer"/);
  assert.match(auth, /auth-legal/);
  const menu = read("../src/components/AccountMenu.tsx");
  assert.match(menu, /href="\/privacy\/"[\s\S]*?href="\/terms\/"/);
  assert.match(menu, /t\("legal\.privacy"\)/);
  assert.match(menu, /t\("legal\.terms"\)/);
  const i18n = read("../src/lib/i18n.ts");
  assert.match(i18n, /"legal\.privacy": \["隐私政策", "Privacy"\]/);
  assert.match(i18n, /"legal\.terms": \["使用条款", "Terms"\]/);
  const css = read("../src/atelier.css");
  assert.match(css, /\.auth-legal a[\s\S]*?min-height: 36px/);
  assert.match(css, /\.account-menu__panel \.account-menu__link[\s\S]*?min-height: 40px/);

  const security = read("../../SECURITY.md");
  assert.match(security, /security\/advisories\/new/);
  assert.match(security, /GitHub Issues/);
  assert.match(security, /best-effort/);
  assert.ok(security.includes(`\`${APP_VERSION}\``), "SECURITY.md supported version matches APP_VERSION");
});

test("every colophon.* browser storage key used in web code is disclosed in privacy/index.html", async () => {
  const { readdirSync } = await import("node:fs");
  const path = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const privacy = read("../public/privacy/index.html");
  const scanFiles = [path.join(webRoot, "index.html"), path.join(webRoot, "admin/stats/index.html")];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) scanFiles.push(full);
    }
  };
  walk(path.join(webRoot, "src"));
  const foundKeys = new Set<string>();
  const keyRe = /["'`](colophon\.[a-zA-Z0-9._-]+)/g;
  for (const file of scanFiles) {
    const content = readFileSync(file, "utf8");
    for (const match of content.matchAll(keyRe)) {
      const key = match[1] ?? "";
      // Ignore BroadcastChannel names not used as storage keys
      if (key === "colophon.sync" || key === "colophon.studio.v1") continue;
      // Normalize dynamic version/suffix prefixes (e.g. colophon.state.v3. -> colophon.state.v)
      const normalized = key.replace(/\.v\d+\.$/, ".v").replace(/\.$/, "");
      foundKeys.add(normalized);
    }
  }
  assert.ok(foundKeys.size >= 10, `expected >=10 colophon.* storage keys, found ${foundKeys.size}`);
  for (const key of foundKeys) {
    assert.ok(
      privacy.includes(key),
      `storage key "${key}" used in web code is not disclosed in web/public/privacy/index.html`,
    );
  }
});
