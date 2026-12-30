import test from "node:test";
import assert from "node:assert/strict";
import {
  firstTourSiteKey,
  hasSuccessfulSiteBuild,
  shouldAutoStartFirstTour,
  advanceSigninIntent,
  stripSigninFromUrl,
} from "../src/lib/first-site-tour.ts";

test("firstTourSiteKey only registers fresh first-site creation", () => {
  assert.equal(firstTourSiteKey({ owner: "Alice", repo: "My-Blog", hadSite: false }), "alice/my-blog");
  assert.equal(firstTourSiteKey({ owner: " Alice ", repo: " site ", hadSite: false }), "alice/site");
  assert.equal(firstTourSiteKey({ owner: "Alice", repo: "blog", hadSite: true }), null);
  assert.equal(firstTourSiteKey({ owner: "", repo: "blog", hadSite: false }), null);
  assert.equal(firstTourSiteKey({ owner: "Alice", repo: "  ", hadSite: false }), null);
});

test("shouldAutoStartFirstTour requires matching site, idle tour, no overlay and open gate", () => {
  const base = {
    intentKey: "alice/blog",
    currentSiteKey: "alice/blog",
    phase: "ready",
    tabLockStatus: "active",
    busy: "",
    hasConflict: false,
    hasRemoteUpdate: false,
    tourStatus: "idle",
    systemOverlayPresent: false,
  };
  assert.equal(shouldAutoStartFirstTour(base), true);
  assert.equal(shouldAutoStartFirstTour({ ...base, currentSiteKey: "ALICE/BLOG" }), true);
  assert.equal(shouldAutoStartFirstTour({ ...base, intentKey: null }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, currentSiteKey: "alice/other" }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, currentSiteKey: "" }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, phase: "setup" }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, tabLockStatus: "claiming" }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, tabLockStatus: "blocked" }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, busy: "create" }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, hasConflict: true }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, hasRemoteUpdate: true }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, tourStatus: "active" }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, tourStatus: "skipped" }), false);
  assert.equal(shouldAutoStartFirstTour({ ...base, systemOverlayPresent: true }), false);
});

test("stripSigninFromUrl removes every signin param and preserves other params and hash", () => {
  assert.equal(stripSigninFromUrl("/app/?signin=1"), "/app/");
  assert.equal(stripSigninFromUrl("/app/?signin=1&foo=1#posts"), "/app/?foo=1#posts");
  assert.equal(stripSigninFromUrl("/app/?foo=1&signin=0&bar=2#/posts/new"), "/app/?foo=1&bar=2#/posts/new");
  assert.equal(stripSigninFromUrl("/app/?signin=1&signin=1#top"), "/app/#top");
  assert.equal(stripSigninFromUrl("/app/#/overview"), "/app/#/overview");
  assert.equal(stripSigninFromUrl("https://example.com/app/?a=1&signin=1#/"), "/app/?a=1#/");
});

test("hasSuccessfulSiteBuild mirrors overview publish success state", () => {
  assert.equal(hasSuccessfulSiteBuild(null), false);
  assert.equal(hasSuccessfulSiteBuild(undefined), false);
  assert.equal(hasSuccessfulSiteBuild({ status: "in_progress", conclusion: null }), false);
  assert.equal(hasSuccessfulSiteBuild({ status: "completed", conclusion: "failure" }), false);
  assert.equal(hasSuccessfulSiteBuild({ status: "completed", conclusion: "success" }), true);
});

test("advanceSigninIntent triggers once on login phase and expires once ready/setup", () => {
  // 落地页 /app/?signin=1 首次进入未登录：boot 不触发，到 login 触发一次
  let r = advanceSigninIntent({ intent: true, started: false }, "boot");
  assert.equal(r.trigger, false);
  r = advanceSigninIntent(r.state, "login");
  assert.equal(r.trigger, true);
  assert.deepEqual(r.state, { intent: false, started: true });
  assert.equal(advanceSigninIntent(r.state, "login").trigger, false, "never re-triggers during same OAuth flow");

  // 已登录态带 ?signin=1 完整进入：经 boot -> ready 消费掉意图，随后 SPA 内退出到 login 不得自动登录
  r = advanceSigninIntent({ intent: true, started: false }, "boot");
  r = advanceSigninIntent(r.state, "ready");
  assert.deepEqual(r.state, { intent: false, started: false });
  r = advanceSigninIntent(r.state, "login");
  assert.equal(r.trigger, false, "logout after already-authenticated ?signin=1 visit must NOT auto-login");

  // 建站到 setup 阶段同样作废
  r = advanceSigninIntent({ intent: true, started: false }, "setup");
  assert.equal(advanceSigninIntent(r.state, "login").trigger, false);
});
