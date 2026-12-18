import assert from "node:assert/strict";
import test from "node:test";
import { buildSiteOptionsPayload } from "../src/lib/site-payload.ts";
import { ACTIVITY_CACHE_PREFIX, clearAllActivityCaches } from "../src/lib/activity.ts";

test("buildSiteOptionsPayload always sends identity and menu, trimmed, including empty values", () => {
  const payload = buildSiteOptionsPayload({
    identity: { logo: "  ", favicon: "", footer: "" },
    menu: [],
    lang: "zh_CN",
    languages: ["zh_CN", "en"],
    google: " g ",
    bing: "",
    robots: false,
    analyticsId: "abc",
    showOnSite: true,
    shareImage: " /uploads/share.png ",
  });
  assert.deepEqual(payload, {
    "verification.google": " g ",
    "verification.bing": "",
    "features.robots": false,
    "analytics.id": "abc",
    "analytics.showOnSite": true,
    shareImage: "/uploads/share.png",
    identity: { logo: "", favicon: "", footer: "" },
    menu: [],
    lang: "zh_CN",
  });
});

test("buildSiteOptionsPayload omits lang for themes without languages and trims menu items", () => {
  const payload = buildSiteOptionsPayload({
    identity: { logo: " /uploads/a.png ", favicon: "", footer: "© 2026" },
    menu: [{ label: " 关于 ", href: " /about/ " }],
    lang: "ko",
    languages: [],
    google: "",
    bing: "",
    robots: true,
    analyticsId: "",
    showOnSite: false,
    shareImage: "",
  });
  assert.equal(payload.identity !== undefined, true);
  assert.deepEqual(payload.identity, { logo: "/uploads/a.png", favicon: "", footer: "© 2026" });
  assert.deepEqual(payload.menu, [{ label: "关于", href: "/about/" }]);
  assert.equal("lang" in payload, false);
});

test("clearAllActivityCaches removes only colophon activity cache keys", () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    get length() {
      return store.size;
    },
    key: (index: number) => [...store.keys()][index] ?? null,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
  };
  assert.equal(ACTIVITY_CACHE_PREFIX, "colophon.activity.v1.");
  store.set("colophon.activity.v1.GakkiLov3/colophon-04-test", "{}");
  store.set("colophon.activity.v1.other/site", "{}");
  store.set("colophon.state.v3.GakkiLov3/colophon-04-test", "{}");
  store.set("other.key", "1");
  try {
    clearAllActivityCaches();
    assert.deepEqual([...store.keys()].sort(), [
      "colophon.state.v3.GakkiLov3/colophon-04-test",
      "other.key",
    ]);
  } finally {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});

test("boot policy only forgets a site on permanent errors and only logs out on auth errors", async () => {
  const { isPermanentSiteError, isUnauthorizedError } = await import("../src/lib/boot-policy.ts");
  assert.equal(isPermanentSiteError({ code: "not_found" }), true);
  assert.equal(isPermanentSiteError({ code: "not_colophon_site" }), true);
  assert.equal(isPermanentSiteError({ code: "invalid_manifest" }), true);
  assert.equal(isPermanentSiteError({ code: "repo_archived" }), true);
  assert.equal(isPermanentSiteError({ code: "network" }), false);
  assert.equal(isPermanentSiteError({ code: "rate_limited" }), false);
  assert.equal(isPermanentSiteError(new Error("offline")), false);
  assert.equal(isUnauthorizedError({ code: "unauthorized" }), true);
  assert.equal(isUnauthorizedError({ code: "forbidden" }), true);
  assert.equal(isUnauthorizedError({ code: "network" }), false);
});

test("buildSiteOptionsPayload omits an unsupported language even when languages are declared", () => {
  const payload = buildSiteOptionsPayload({
    identity: { logo: "", favicon: "", footer: "" },
    menu: [],
    lang: "ko",
    languages: ["zh_CN", "en"],
    google: "",
    bing: "",
    robots: true,
    analyticsId: "",
    showOnSite: false,
    shareImage: "",
  });
  assert.equal("lang" in payload, false);
});
