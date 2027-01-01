import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CANONICAL_WEB_ORIGIN,
  desktopAuthErrorKey,
  desktopCancelDeviceLogin,
  desktopClearToken,
  desktopGetToken,
  desktopOpenExternalUrl,
  desktopPollDeviceLogin,
  desktopStartDeviceLogin,
  isDesktopApp,
  leaseClaimOptions,
  resolveDesktopExternalUrl,
} from "../src/lib/desktop.ts";
import { claimLease } from "../src/lib/tabSync.ts";
import { setLocale, t } from "../src/lib/i18n.ts";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

test("isDesktopApp detects global Tauri invoke bridge cleanly", () => {
  assert.equal(isDesktopApp(null), false);
  assert.equal(isDesktopApp({}), false);
  assert.equal(isDesktopApp({ __TAURI__: {} }), false);
  assert.equal(isDesktopApp({ __TAURI__: { core: {} } }), false);
  assert.equal(
    isDesktopApp({ __TAURI__: { core: { invoke: async () => null } } }),
    true,
  );
});

test("resolveDesktopExternalUrl allows https, http, mailto and canonical legal links while rejecting unsafe schemes", () => {
  assert.equal(resolveDesktopExternalUrl("https://github.com/login/device"), "https://github.com/login/device");
  assert.equal(resolveDesktopExternalUrl("http://example.com/demo"), "http://example.com/demo");
  assert.equal(resolveDesktopExternalUrl("mailto:hi@example.com"), "mailto:hi@example.com");
  assert.equal(resolveDesktopExternalUrl("/privacy/"), `${CANONICAL_WEB_ORIGIN}/privacy/`);
  assert.equal(resolveDesktopExternalUrl("/terms/#leaving"), `${CANONICAL_WEB_ORIGIN}/terms/#leaving`);

  for (const blocked of [
    "",
    "#/posts",
    "#/",
    "javascript:alert(1)",
    "data:text/html,<h1>x</h1>",
    "file:///etc/passwd",
    "vbscript:msgbox(1)",
    "/app/",
    "/api/token",
  ]) {
    assert.equal(resolveDesktopExternalUrl(blocked, "_blank"), null, `must reject: ${blocked}`);
  }
});

test("desktop bridge delegates auth and external link commands via Tauri invoke", async () => {
  const calls: Array<{ command: string; args?: Record<string, unknown> }> = [];
  const fakeWin = {
    __TAURI__: {
      core: {
        invoke: async <T>(command: string, args?: Record<string, unknown>): Promise<T> => {
          calls.push({ command, args });
          if (command === "auth_get_token") return "  gho_demo_token  " as T;
          if (command === "auth_start_device_flow") {
            return {
              userCode: "ABCD-1234",
              verificationUri: "https://github.com/login/device",
              expiresIn: 900,
            } as T;
          }
          if (command === "auth_poll_device_flow") {
            return { token: "gho_live_token", persisted: true } as T;
          }
          return undefined as T;
        },
      },
    },
  };

  assert.equal(await desktopGetToken(fakeWin), "gho_demo_token");
  const device = await desktopStartDeviceLogin(fakeWin);
  assert.equal(device.userCode, "ABCD-1234");
  const polled = await desktopPollDeviceLogin(fakeWin);
  assert.deepEqual(polled, { token: "gho_live_token", persisted: true });
  await desktopOpenExternalUrl("/terms/#leaving", fakeWin);
  await desktopOpenExternalUrl("javascript:alert(1)", fakeWin);
  await desktopCancelDeviceLogin(fakeWin);
  await desktopClearToken(fakeWin);

  assert.deepEqual(calls, [
    { command: "auth_get_token", args: undefined },
    { command: "auth_start_device_flow", args: undefined },
    { command: "auth_poll_device_flow", args: undefined },
    { command: "open_external_url", args: { url: `${CANONICAL_WEB_ORIGIN}/terms/#leaving` } },
    { command: "auth_cancel_device_flow", args: undefined },
    { command: "auth_clear_token", args: undefined },
  ]);
});

test("desktop runtime suppresses browser support warning and PWA SW registration", () => {
  const notice = read("../src/components/BrowserSupportNotice.tsx");
  assert.match(notice, /if \(isDesktopApp\(\)\) return true;/);
  const pwa = read("../src/lib/pwa.ts");
  assert.match(pwa, /if \(initialized \|\| typeof window === "undefined" \|\| isDesktopApp\(\)\) return;/);
  const main = read("../src/main.tsx");
  assert.match(main, /initDesktopLinks\(\);/);
});

test("desktop auth error codes map cleanly to active frontend locale without mixed bilingual strings", () => {
  assert.equal(desktopAuthErrorKey("cancelled"), null);
  assert.equal(desktopAuthErrorKey(new Error("cancelled")), null);

  const cases: Array<[string, string]> = [
    ["network_timeout", "login.deviceError.timeout"],
    ["network_connect", "login.deviceError.connect"],
    ["network_error", "login.deviceError.network"],
    ["poll_network", "login.deviceError.pollNetwork"],
    ["invalid_response", "login.deviceError.invalidResponse"],
    ["expired_token", "login.deviceError.expired"],
    ["access_denied", "login.deviceError.denied"],
    ["http_error", "login.exchangeFailed"],
    ["desktop_unavailable", "login.exchangeFailed"],
    ["unexpected", "login.exchangeFailed"],
  ];

  for (const [code, expectedKey] of cases) {
    const key = desktopAuthErrorKey(code);
    assert.equal(key, expectedKey, code);
    setLocale("zh");
    const zh = t(key);
    assert.equal(zh.includes(" / "), false, `zh message should not mix languages: ${zh}`);
    setLocale("en");
    const en = t(key);
    assert.equal(en.includes(" / "), false, `en message should not mix languages: ${en}`);
    assert.notEqual(zh, en, `locale strings should differ for ${code}`);
  }
});

test("desktop lease claim immediately reclaims stale Cmd+Q lease while browser stays non-forcing", async () => {
  assert.deepEqual(leaseClaimOptions(null), { force: false });
  const fakeDesktop = { __TAURI__: { core: { invoke: async () => null } } };
  assert.deepEqual(leaseClaimOptions(fakeDesktop), { force: true, settleMs: 0 });

  const now = () => 1_700_000_000_000;
  const stale = await claimLease("alice", "site", "dead-process-tab", { now, settleMs: 0 });
  assert.ok(stale);
  const browserBlocked = await claimLease("alice", "site", "browser-tab-2", { ...leaseClaimOptions(null), now, settleMs: 0 });
  assert.equal(browserBlocked, null);
  const desktopReclaimed = await claimLease("alice", "site", "fresh-desktop-tab", { ...leaseClaimOptions(fakeDesktop), now });
  assert.ok(desktopReclaimed);
  assert.equal(desktopReclaimed.tabId, "fresh-desktop-tab");
  assert.ok(desktopReclaimed.epoch > stale.epoch);
});
