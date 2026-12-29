import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  canRunOffline,
  detectDesktopBrowser,
  detectInstallMode,
  isBrowserOnline,
  isStandaloneDisplay,
  type OfflineAction,
} from "../src/lib/pwa-policy.ts";
import {
  cacheNameFor,
  collectAppEntryAssets,
  isAllowedPrecacheEntry,
  isAppNavigation,
  shouldBypassRequest,
} from "../scripts/sw-policy.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function pngSize(file: string): { width: number; height: number } {
  const bytes = fs.readFileSync(file);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test("detects desktop browsers for install UX", () => {
  assert.equal(
    detectDesktopBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36", "MacIntel"),
    "chromium",
  );
  assert.equal(
    detectDesktopBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0", "Win32"),
    "chromium",
  );
  assert.equal(
    detectDesktopBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15", "MacIntel"),
    "safari",
  );
  assert.equal(detectDesktopBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0", "MacIntel"), "firefox");
  assert.equal(detectDesktopBrowser("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36", "Linux x86_64"), "other");
  assert.equal(detectDesktopBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1", "iPhone"), "other");
  assert.equal(
    detectDesktopBrowser("Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36", "Linux armv8l"),
    "other",
  );
  assert.equal(
    detectDesktopBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15", "MacIntel", 5),
    "other",
  );
});

test("install mode follows browser capability and standalone state", () => {
  assert.equal(detectInstallMode({ browser: "chromium", standalone: false, hasPrompt: true }), "prompt");
  assert.equal(detectInstallMode({ browser: "chromium", standalone: false, hasPrompt: false }), "hidden");
  assert.equal(detectInstallMode({ browser: "safari", standalone: false, hasPrompt: false }), "hidden");
  assert.equal(detectInstallMode({ browser: "firefox", standalone: false, hasPrompt: true }), "hidden");
  assert.equal(detectInstallMode({ browser: "chromium", standalone: true, hasPrompt: true }), "installed");
  assert.equal(isStandaloneDisplay(true, null), true);
  assert.equal(isStandaloneDisplay(false, true), true);
  assert.equal(isStandaloneDisplay(false, false), false);
});

test("offline matrix blocks every remote GitHub action but allows local draft editing", () => {
  const blocked: OfflineAction[] = [
    "publish",
    "mergePublish",
    "switchTheme",
    "delete",
    "upload",
    "refresh",
    "switchSite",
    "createSite",
    "rollback",
    "saveOptions",
  ];
  for (const action of blocked) assert.equal(canRunOffline(action), false, action);
  assert.equal(canRunOffline("editDraft"), true);
  assert.equal(canRunOffline("discardDraft"), true);
  assert.equal(isBrowserOnline(undefined), true);
  assert.equal(isBrowserOnline(true), true);
  assert.equal(isBrowserOnline(false), false);
});

test("service worker bypasses OAuth, API, non-GET, credentials and cross-origin requests", () => {
  const origin = "https://colophonapp.pages.dev";
  assert.equal(shouldBypassRequest({ url: `${origin}/app/`, origin }), false);
  assert.equal(shouldBypassRequest({ url: `${origin}/app/sw.js`, origin }), false);
  assert.equal(shouldBypassRequest({ url: `${origin}/app/?code=abc`, origin }), true);
  assert.equal(shouldBypassRequest({ url: `${origin}/app/?error=access_denied`, origin }), true);
  assert.equal(shouldBypassRequest({ url: `${origin}/api/token`, origin }), true);
  assert.equal(shouldBypassRequest({ url: `${origin}/api/token`, method: "POST", origin }), true);
  assert.equal(shouldBypassRequest({ url: `${origin}/app/`, method: "POST", origin }), true);
  assert.equal(shouldBypassRequest({ url: `${origin}/app/`, hasAuthorization: true, origin }), true);
  assert.equal(shouldBypassRequest({ url: "https://api.github.com/user", origin }), true);
  assert.equal(shouldBypassRequest({ url: `${origin}/assets/app.js`, origin }), false);
  assert.equal(isAppNavigation("/app/"), true);
  assert.equal(isAppNavigation("/app/index.html"), true);
  assert.equal(isAppNavigation("/app/sw.js"), false);
  assert.equal(isAppNavigation("/"), false);
});

test("precache allowlist rejects sensitive or remote paths", () => {
  for (const good of ["/app/index.html", "/assets/app-1.js", "/fonts/urbanist-400-700.woff2", "/manifest.webmanifest", "/icon-maskable-512.png"]) {
    assert.equal(isAllowedPrecacheEntry(good), true, good);
  }
  for (const bad of [
    "/api/token",
    "/mcp/colophon-mcp.mjs",
    "/landing/theme-fuwari-light.png",
    "/og.png",
    "/changelog.json",
    "https://api.github.com/user",
    "//evil.example/x.js",
    "/assets/../api/token",
    "/assets/app.js?x=1",
    "/assets/app%2e%2e/api",
  ]) {
    assert.equal(isAllowedPrecacheEntry(bad), false, bad);
  }
  assert.throws(() => cacheNameFor(""));
  assert.match(cacheNameFor("abc123def456"), /^colophon-shell-abc123def456$/);
});

test("Vite manifest walk collects app entry, CSS, imports and dynamic chunks only", () => {
  const manifest = {
    "landing.html": { file: "assets/landing.js", css: ["assets/landing.css"] },
    "app/index.html": {
      file: "assets/app.js",
      css: ["assets/app.css"],
      imports: ["src/shared.ts"],
      dynamicImports: ["src/editor.tsx"],
    },
    "src/shared.ts": { file: "assets/shared.js" },
    "src/editor.tsx": { file: "assets/editor.js", css: ["assets/editor.css"], imports: ["src/shared.ts"] },
  };
  const files = collectAppEntryAssets(manifest);
  assert.deepEqual(files, [
    "assets/app.css",
    "assets/app.js",
    "assets/editor.css",
    "assets/editor.js",
    "assets/shared.js",
  ]);
  assert.deepEqual(collectAppEntryAssets(manifest).includes("assets/landing.js"), false);
  assert.throws(() => collectAppEntryAssets(manifest, "missing/index.html"));
});

test("manifest and maskable icon are complete and _headers disables sw caching", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/manifest.webmanifest"), "utf8"));
  assert.equal(manifest.id, "/app/");
  assert.equal(manifest.start_url, "/app/");
  assert.equal(manifest.scope, "/app/");
  assert.equal(manifest.display, "standalone");
  const icons = new Map(manifest.icons.map((icon: { src: string; sizes: string; purpose: string }) => [icon.purpose, icon]));
  assert.ok(icons.has("any"));
  const maskable = manifest.icons.find((icon: { purpose: string }) => icon.purpose === "maskable");
  assert.ok(maskable);
  const iconFile = path.join(root, "public", maskable.src.replace(/^\//, ""));
  assert.equal(fs.existsSync(iconFile), true);
  assert.deepEqual(pngSize(iconFile), { width: 512, height: 512 });
  const headers = fs.readFileSync(path.join(root, "public/_headers"), "utf8");
  assert.match(headers, /\/app\/sw\.js[\s\S]*?no-cache/);
});

// ---- 直接执行生成的 Service Worker 源码（不是只测重复的纯策略） ----

import vm from "node:vm";
import { buildServiceWorkerSource } from "../scripts/sw-source.mjs";

class FakeCache {
  map = new Map<string, unknown>();
  async addAll(entries: string[]) {
    for (const entry of entries) this.map.set(entry, { body: `cached:${entry}` });
  }
  async match(key: unknown) {
    const k = typeof key === "string" ? key : new URL((key as { url: string }).url).pathname;
    return this.map.get(k);
  }
  async put(key: unknown, value: unknown) {
    const k = typeof key === "string" ? key : new URL((key as { url: string }).url).pathname;
    this.map.set(k, value);
    return value;
  }
  async delete(key: unknown) {
    const k = typeof key === "string" ? key : new URL((key as { url: string }).url).pathname;
    return this.map.delete(k);
  }
}

function loadGeneratedSw(fetchImpl: (request: unknown, init?: unknown) => Promise<unknown>) {
  const listeners = new Map<string, (event: Record<string, unknown>) => void>();
  const store = new Map<string, FakeCache>();
  let skipWaitingCalls = 0;
  let claimCalls = 0;
  const caches = {
    async open(name: string) {
      if (!store.has(name)) store.set(name, new FakeCache());
      return store.get(name)!;
    },
    async keys() {
      return [...store.keys()];
    },
    async delete(name: string) {
      return store.delete(name);
    },
  };
  const source = buildServiceWorkerSource({
    cacheName: "colophon-shell-new123",
    entries: ["/app/index.html", "/assets/app-new.js"],
  });
  const context = {
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    caches,
    fetch: fetchImpl,
    self: {
      location: { origin: "https://colophonapp.pages.dev" },
      clients: { claim: async () => { claimCalls += 1; } },
      skipWaiting: () => { skipWaitingCalls += 1; },
      addEventListener(type: string, cb: (event: Record<string, unknown>) => void) {
        listeners.set(type, cb);
      },
    },
  };
  vm.runInNewContext(source, context, { filename: "dist/app/sw.js" });
  const fire = async (type: string, extra: Record<string, unknown>) => {
    let wait: Promise<unknown> | undefined;
    let responded: Promise<unknown> | undefined;
    let respondedWith = false;
    const event = {
      ...extra,
      waitUntil(p: Promise<unknown>) { wait = p; },
      respondWith(p: Promise<unknown>) { respondedWith = true; responded = p; },
    };
    listeners.get(type)!(event);
    if (wait) await wait;
    return { respondedWith, response: responded ? await responded : undefined };
  };
  return {
    source,
    store,
    fire,
    get skipWaitingCalls() { return skipWaitingCalls; },
    get claimCalls() { return claimCalls; },
  };
}

function fakeRequest(url: string, extra: { method?: string; headers?: string[]; mode?: string } = {}) {
  const headers = new Set(extra.headers ?? []);
  return {
    url,
    method: extra.method ?? "GET",
    mode: extra.mode ?? "cors",
    headers: { has: (name: string) => headers.has(name.toLowerCase()) },
  };
}

test("generated SW precaches, waits for SKIP_WAITING, and deletes old caches on activate", async () => {
  const sw = loadGeneratedSw(async () => ({ ok: true }));
  const oldCache = new FakeCache();
  sw.store.set("colophon-shell-old000000000", oldCache);
  sw.store.set("unrelated-cache", new FakeCache());

  await sw.fire("install", {});
  const current = sw.store.get("colophon-shell-new123")!;
  assert.equal(current.map.has("/app/index.html"), true);
  assert.equal(current.map.has("/assets/app-new.js"), true);
  assert.equal(sw.skipWaitingCalls, 0, "install must not skipWaiting automatically");

  await sw.fire("message", { data: { type: "OTHER" } });
  assert.equal(sw.skipWaitingCalls, 0);
  await sw.fire("message", { data: { type: "SKIP_WAITING" } });
  assert.equal(sw.skipWaitingCalls, 1);

  await sw.fire("activate", {});
  assert.deepEqual([...sw.store.keys()].sort(), ["colophon-shell-new123", "unrelated-cache"]);
  assert.equal(sw.claimCalls, 1);
});

test("generated SW bypasses non-GET, credentials, API, OAuth queries, cross-origin and unknown paths", async () => {
  const sw = loadGeneratedSw(async () => ({ ok: true }));
  await sw.fire("install", {});
  const origin = "https://colophonapp.pages.dev";
  const bypass = [
    fakeRequest(`${origin}/app/`, { method: "POST" }),
    fakeRequest(`${origin}/app/`, { headers: ["authorization"] }),
    fakeRequest(`${origin}/api/token`),
    fakeRequest(`${origin}/app/?code=abc`, { mode: "navigate" }),
    fakeRequest(`${origin}/app/?error=access_denied`, { mode: "navigate" }),
    fakeRequest("https://api.github.com/user"),
    fakeRequest(`${origin}/changelog.json`),
    fakeRequest(`${origin}/mcp/colophon-mcp.mjs`),
    fakeRequest(`${origin}/landing/index.html`),
  ];
  for (const request of bypass) {
    const result = await sw.fire("fetch", { request });
    assert.equal(result.respondedWith, false, `${request.method} ${request.url}`);
  }
});

test("generated SW serves hashed precache assets offline and falls back to cached shell", async () => {
  const networkCalls: string[] = [];
  let offline = false;
  const sw = loadGeneratedSw(async (request) => {
    const url = typeof request === "string" ? request : (request as { url: string }).url;
    networkCalls.push(url);
    if (offline) throw new Error("offline");
    return {
      ok: true,
      status: 200,
      type: "basic",
      headers: new Headers({
        "content-type": url.endsWith(".js")
          ? "application/javascript"
          : url.endsWith(".html")
            ? "text/html; charset=utf-8"
            : "application/octet-stream",
      }),
      body: `network:${url}`,
    };
  });
  await sw.fire("install", {});
  networkCalls.length = 0;
  offline = true;

  const asset = await sw.fire("fetch", {
    request: fakeRequest("https://colophonapp.pages.dev/assets/app-new.js"),
  });
  assert.equal(asset.respondedWith, true);
  assert.equal(asset.respondedWith, true);
  assert.equal((asset.response as { body: string }).body, "network:/assets/app-new.js");
  assert.deepEqual(networkCalls, [], "precache hit must not hit the network");

  const shell = await sw.fire("fetch", {
    request: fakeRequest("https://colophonapp.pages.dev/app/", { mode: "navigate" }),
  });
  assert.equal(shell.respondedWith, true);
  assert.equal((shell.response as { body: string }).body, "network:/app/index.html");

  const other = await sw.fire("fetch", {
    request: fakeRequest("https://colophonapp.pages.dev/assets/not-precached.js"),
  });
  assert.equal(other.respondedWith, false);
  assert.equal(networkCalls.some((url) => url.endsWith("/assets/not-precached.js")), false);
});

test("generated SW rejects HTML fallbacks during precache and heals a poisoned asset entry", async () => {
  const html = () => ({
    ok: true,
    status: 200,
    type: "basic",
    headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
    body: "<!doctype html>",
  });
  const js = (body: string) => ({
    ok: true,
    status: 200,
    type: "basic",
    headers: new Headers({ "content-type": "application/javascript" }),
    body,
  });

  // 资源还没传播到所有边缘节点时，Pages 会对 .js 返回 200 text/html；install 必须失败且不留坏缓存。
  const failing = loadGeneratedSw(async () => html());
  await assert.rejects(() => failing.fire("install", {}));
  assert.equal(failing.store.has("colophon-shell-new123"), false);

  // 已被 HTML 污染的缓存条目在下次请求时丢弃并重新拉取正确资源。
  const sw = loadGeneratedSw(async (request) => {
    const url = typeof request === "string" ? request : (request as { url: string }).url;
    if (url.includes("/assets/app-new.js")) return js("good-js");
    return html();
  });
  await sw.fire("install", {});
  const cache = sw.store.get("colophon-shell-new123")!;
  cache.map.set("/assets/app-new.js", html());
  const healed = await sw.fire("fetch", {
    request: fakeRequest("https://colophonapp.pages.dev/assets/app-new.js"),
  });
  assert.equal(healed.respondedWith, true);
  assert.equal((healed.response as { body: string }).body, "good-js");
  assert.equal((cache.map.get("/assets/app-new.js") as { body: string }).body, "good-js");
});

test("generated SW never writes new deployment HTML into the old shell cache (H-01 regression)", async () => {
  let networkBody = "new-deployment-shell";
  const sw = loadGeneratedSw(async () => ({
    ok: true,
    status: 200,
    type: "basic",
    body: networkBody,
  }));
  await sw.fire("install", {});
  const current = sw.store.get("colophon-shell-new123")!;
  // 模拟旧版本缓存里已有的旧壳 HTML。
  current.map.set("/app/index.html", { body: "old-deployment-shell" });

  const online = await sw.fire("fetch", {
    request: fakeRequest("https://colophonapp.pages.dev/app/", { mode: "navigate" }),
  });
  assert.equal(online.respondedWith, true);
  assert.deepEqual(online.response, {
    ok: true,
    status: 200,
    type: "basic",
    body: "new-deployment-shell",
  });
  assert.deepEqual(
    current.map.get("/app/index.html"),
    { body: "old-deployment-shell" },
    "old SW cache must keep the old shell so offline fallback matches old hashed assets",
  );

  // 随后断网回退仍返回旧壳（与旧缓存资源同版本）。
  const off = loadGeneratedSw(async () => { throw new Error("offline"); });
  const oldCache = new FakeCache();
  oldCache.map.set("/app/index.html", { body: "old-deployment-shell" });
  off.store.set("colophon-shell-new123", oldCache);
  const offline = await off.fire("fetch", {
    request: fakeRequest("https://colophonapp.pages.dev/app/", { mode: "navigate" }),
  });
  assert.deepEqual(offline.response, { body: "old-deployment-shell" });
});
