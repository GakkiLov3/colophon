import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { isVerifiedBrowser } from "../src/lib/browser-support.ts";
import { detectDesktopBrowser } from "../src/lib/pwa-policy.ts";
import { setLocale, t } from "../src/lib/i18n.ts";

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");

const UA = {
  macChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  winChrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  linuxChrome: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  winEdge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  macEdge: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  linuxChromium: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chromium/131.0.0.0 Safari/537.36",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  macFirefox: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0",
  winFirefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  linuxFirefox: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  androidChrome: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  ipad: "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  ipadDesktopMode: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  unknown: "SomeCustomClient/1.0",
} as const;

test("verified browser matrix accepts desktop Chrome, Chromium and Edge including Linux", () => {
  assert.equal(isVerifiedBrowser(UA.macChrome, "MacIntel"), true);
  assert.equal(isVerifiedBrowser(UA.winChrome, "Win32"), true);
  assert.equal(isVerifiedBrowser(UA.linuxChrome, "Linux x86_64"), true);
  assert.equal(isVerifiedBrowser(UA.winEdge, "Win32"), true);
  assert.equal(isVerifiedBrowser(UA.macEdge, "MacIntel"), true);
  assert.equal(isVerifiedBrowser(UA.linuxChromium, "Linux x86_64"), true);
  assert.equal(isVerifiedBrowser(UA.winChrome, "Win32", 0), true);
  assert.equal(isVerifiedBrowser(UA.winChrome, "Win32", 10), true, "touchscreen Windows laptops are still desktop Chrome");
});

test("verified browser matrix rejects Safari, Firefox, mobile, touch and unknown browsers", () => {
  assert.equal(isVerifiedBrowser(UA.macSafari, "MacIntel"), false);
  assert.equal(isVerifiedBrowser(UA.macFirefox, "MacIntel"), false);
  assert.equal(isVerifiedBrowser(UA.winFirefox, "Win32"), false);
  assert.equal(isVerifiedBrowser(UA.linuxFirefox, "Linux x86_64"), false);
  assert.equal(isVerifiedBrowser(UA.iphone, "iPhone"), false);
  assert.equal(isVerifiedBrowser(UA.androidChrome, "Linux armv8l"), false);
  assert.equal(isVerifiedBrowser(UA.ipad, "iPad"), false);
  assert.equal(isVerifiedBrowser(UA.ipadDesktopMode, "MacIntel", 5), false);
  assert.equal(isVerifiedBrowser(UA.linuxChrome, "Linux x86_64", 10), true);
  assert.equal(isVerifiedBrowser(UA.unknown, ""), false);
  assert.equal(isVerifiedBrowser("", ""), false);
  assert.equal(isVerifiedBrowser("Mozilla/5.0 (Unknown)"), false);
  // Opera and legacy EdgeHTML carry Chrome/ compatibility tokens but are not verified Chromium builds.
  const opera = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0";
  const legacyEdge = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.102 Safari/537.36 Edge/18.19582";
  assert.equal(isVerifiedBrowser(opera, "MacIntel"), false);
  assert.equal(isVerifiedBrowser(legacyEdge, "Win32"), false);
});

test("browser support policy leaves existing install detection untouched", () => {
  assert.equal(detectDesktopBrowser(UA.linuxChrome, "Linux x86_64"), "other");
  assert.equal(detectDesktopBrowser(UA.macChrome, "MacIntel"), "chromium");
});

test("auth shells surface a non-blocking bilingual browser notice only when unverified", () => {
  const topbar = read("../src/components/AuthTopbar.tsx");
  const notice = read("../src/components/BrowserSupportNotice.tsx");
  assert.match(topbar, /import \{ BrowserSupportNotice \} from "\.\/BrowserSupportNotice"/);
  assert.match(topbar, /<main id="main-content" tabIndex=\{-1\} className="auth-main">\s*<BrowserSupportNotice \/>/);
  assert.match(notice, /import \{ isVerifiedBrowser \} from "\.\.\/lib\/browser-support"/);
  assert.match(notice, /isVerifiedBrowser\(navigator\.userAgent/);
  assert.match(notice, /if \(currentBrowserVerified\(\)\) return null;/);
  assert.match(notice, /role="note"/);
  assert.match(notice, /t\("browser\.noticeLabel"\)/);
  assert.match(notice, /t\("browser\.noticeBody"\)/);

  setLocale("zh");
  const zh = t("browser.noticeBody");
  setLocale("en");
  const en = t("browser.noticeBody");
  assert.ok(zh.includes("Chrome") && zh.includes("Chromium") && zh.includes("Edge"));
  assert.ok(zh.includes("未验证") && zh.includes("建站") && zh.includes("发布"));
  assert.ok(en.includes("Chrome") && en.includes("Chromium") && en.includes("Edge"));
  assert.ok(en.includes("not verified") && en.includes("publishing"));
  assert.match(t("browser.noticeLabel"), /Browser compatibility/i);

  const css = read("../src/atelier.css");
  assert.ok(css.includes(".browser-notice"));
  assert.ok(css.includes(".browser-notice__text"));
});
