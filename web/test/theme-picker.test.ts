import assert from "node:assert/strict";
import test from "node:test";
import { reconcileSelectCandidateId } from "../src/lib/theme-picker.ts";
import {
  canStartThemeSwitch,
  cancelSelectDraft,
  confirmSelectDraft,
  createThemeActionGate,
  effectivePendingThemeId,
  filterPickerThemes,
  initialSelectCandidateId,
  nextPendingThemeId,
  nextSelectCandidateId,
  pendingAfterSwitchOutcome,
  pickerThemeSearchText,
  themeDescription,
  themeExtraCapabilities,
  themeFloorSupport,
  themeRole,
  type ThemeCapabilityInfo,
  type ThemeInfo,
} from "../src/lib/theme-picker.ts";

const capabilities: ThemeCapabilityInfo[] = [
  { key: "search", label: "站内搜索", labelEn: "Site search", description: "搜索", descriptionEn: "Search", tier: "floor" },
  { key: "notes", label: "小笺", labelEn: "Notes", description: "小笺", descriptionEn: "Notes", tier: "floor" },
  { key: "themeColor", label: "主题色相", labelEn: "Accent hue", description: "色相", descriptionEn: "Hue", tier: "extra" },
  { key: "toc", label: "文章目录", labelEn: "Table of contents", description: "目录", descriptionEn: "Contents", tier: "extra" },
  { key: "readingTime", label: "阅读时间", labelEn: "Reading time", description: "时间", descriptionEn: "Time", tier: "extra" },
];

const themes: ThemeInfo[] = [
  { id: "fuwari", name: "Fuwari", dir: "themes/fuwari", role: "轻量经典", roleEn: "Lightweight classic", description: "侧栏卡片", descriptionEn: "Sidebar cards", capabilities: ["search", "notes", "themeColor", "toc"] },
  { id: "sphere", name: "Astro Sphere", dir: "themes/sphere", role: "极简黑白", roleEn: "Monochrome", description: "黑白排版", descriptionEn: "Black and white", capabilities: ["search", "notes", "readingTime"] },
  { id: "firefly", name: "Firefly", dir: "themes/firefly", role: "功能旗舰", roleEn: "Feature flagship", description: "功能丰富", descriptionEn: "Full featured", capabilities: ["search", "notes", "themeColor", "toc", "readingTime"] },
];

test("picker selection only updates the pending candidate and clicking current clears it", () => {
  assert.equal(nextPendingThemeId("fuwari", "firefly"), "firefly");
  assert.equal(nextPendingThemeId("fuwari", "fuwari"), null);
  assert.equal(effectivePendingThemeId("fuwari", "firefly"), "firefly");
  assert.equal(effectivePendingThemeId("fuwari", "fuwari"), null);
  assert.equal(effectivePendingThemeId("fuwari", null), null);
});

test("picker search matches name, role, description and localized capability labels", () => {
  assert.deepEqual(filterPickerThemes(themes, capabilities, { query: "", capabilityKey: null }, "zh").map((t) => t.id), ["fuwari", "sphere", "firefly"]);
  assert.deepEqual(filterPickerThemes(themes, capabilities, { query: "极简", capabilityKey: null }, "zh").map((t) => t.id), ["sphere"]);
  assert.deepEqual(filterPickerThemes(themes, capabilities, { query: "contents", capabilityKey: null }, "en").map((t) => t.id), ["fuwari", "firefly"]);
  assert.deepEqual(filterPickerThemes(themes, capabilities, { query: "功能旗舰", capabilityKey: null }, "en").map((t) => t.id), ["firefly"]);
  assert.equal(pickerThemeSearchText(themes[0]!, capabilities, "en").includes("sidebar cards"), true);
});

test("picker capability filter only returns themes declaring that extra capability", () => {
  assert.deepEqual(filterPickerThemes(themes, capabilities, { query: "", capabilityKey: "toc" }, "zh").map((t) => t.id), ["fuwari", "firefly"]);
  assert.deepEqual(filterPickerThemes(themes, capabilities, { query: "", capabilityKey: "readingTime" }, "zh").map((t) => t.id), ["sphere", "firefly"]);
  assert.deepEqual(filterPickerThemes(themes, capabilities, { query: "fire", capabilityKey: "toc" }, "zh").map((t) => t.id), ["firefly"]);
  assert.deepEqual(filterPickerThemes(themes, capabilities, { query: "", capabilityKey: "missing" }, "zh"), []);
});

test("picker details show only extra capabilities in catalog order and floor support counts", () => {
  assert.deepEqual(themeExtraCapabilities(themes[0]!, capabilities).map((item) => item.key), ["themeColor", "toc"]);
  assert.deepEqual(themeExtraCapabilities(themes[1]!, capabilities).map((item) => item.key), ["readingTime"]);
  assert.deepEqual(themeFloorSupport(themes[0]!, capabilities), { supported: 2, total: 2 });
  assert.deepEqual(themeFloorSupport({ ...themes[0]!, capabilities: ["search"] }, capabilities), { supported: 1, total: 2 });
});

test("picker stays usable with a 100-theme registry (search + capability filter)", () => {
  const many: ThemeInfo[] = Array.from({ length: 100 }, (_, index) => ({
    id: `theme-${index}`,
    name: `Theme ${index}`,
    dir: `themes/theme-${index}`,
    role: index % 2 ? "极简博客" : "作品集",
    roleEn: index % 2 ? "Minimal blog" : "Portfolio",
    capabilities: index % 10 === 7 ? ["search", "notes", "themeColor", "toc"] : ["search", "notes"],
  }));
  const byQuery = filterPickerThemes(many, capabilities, { query: "theme 42", capabilityKey: null }, "zh");
  assert.deepEqual(byQuery.map((t) => t.id), ["theme-42"]);
  const byCapability = filterPickerThemes(many, capabilities, { query: "", capabilityKey: "toc" }, "zh");
  assert.equal(byCapability.length, 10);
  assert.equal(byCapability.every((t) => (t.capabilities ?? []).includes("toc")), true);
  const both = filterPickerThemes(many, capabilities, { query: "minimal blog", capabilityKey: "themeColor" }, "en");
  assert.equal(both.length, 10);
  const none = filterPickerThemes(many, capabilities, { query: "portfolio", capabilityKey: "themeColor" }, "en");
  assert.equal(none.length, 0);
});

test("role and description helpers localize with fallback to Chinese", () => {
  assert.equal(themeRole(themes[0]!, "zh"), "轻量经典");
  assert.equal(themeRole(themes[0]!, "en"), "Lightweight classic");
  assert.equal(themeRole({ ...themes[0]!, roleEn: "" }, "en"), "轻量经典");
  assert.equal(themeDescription(themes[0]!, "en"), "Sidebar cards");
  assert.equal(themeDescription({ ...themes[0]!, descriptionEn: "" }, "en"), "侧栏卡片");
});

test("switch start rules and failed switch retention keep pending candidate", () => {
  assert.equal(canStartThemeSwitch({ activeThemeId: "fuwari", pendingThemeId: "firefly", busy: "", remoteReady: true }), true);
  assert.equal(canStartThemeSwitch({ activeThemeId: "fuwari", pendingThemeId: null, busy: "", remoteReady: true }), false);
  assert.equal(canStartThemeSwitch({ activeThemeId: "fuwari", pendingThemeId: "fuwari", busy: "", remoteReady: true }), false);
  assert.equal(canStartThemeSwitch({ activeThemeId: "fuwari", pendingThemeId: "firefly", busy: "theme", remoteReady: true }), false);
  assert.equal(canStartThemeSwitch({ activeThemeId: "fuwari", pendingThemeId: "firefly", busy: "", remoteReady: false }), false);
  assert.equal(pendingAfterSwitchOutcome("firefly", true), null);
  assert.equal(pendingAfterSwitchOutcome("firefly", false), "firefly");
});

test("theme action gate allows one in-flight action and recovers after success or failure", async () => {
  const gate = createThemeActionGate();
  let resolve!: (value: string) => void;
  let calls = 0;
  const first = gate.run(() => {
    calls += 1;
    return new Promise<string>((done) => { resolve = done; });
  });
  const second = gate.run(async () => {
    calls += 1;
    return "second";
  });
  assert.equal(gate.isInFlight(), true);
  assert.deepEqual(await second, { executed: false });
  assert.equal(calls, 1);
  resolve("first");
  assert.deepEqual(await first, { executed: true, result: "first" });
  assert.equal(gate.isInFlight(), false);
  assert.deepEqual(await gate.run(async () => "third"), { executed: true, result: "third" });
  await assert.rejects(gate.run(async () => { throw new Error("boom"); }), /boom/);
  assert.equal(gate.isInFlight(), false);
});

test("select mode draft resets to active theme with first-item fallback on open", () => {
  assert.equal(initialSelectCandidateId(themes, "sphere"), "sphere");
  assert.equal(initialSelectCandidateId(themes, "missing"), "fuwari");
  assert.equal(initialSelectCandidateId(themes, ""), "fuwari");
  assert.equal(initialSelectCandidateId([], "sphere"), "sphere");
});

test("select mode draft candidate moves on every click and never toggles off", () => {
  let draft = initialSelectCandidateId(themes, "fuwari");
  draft = nextSelectCandidateId(draft, "firefly");
  assert.equal(draft, "firefly");
  draft = nextSelectCandidateId(draft, "firefly");
  assert.equal(draft, "firefly", "clicking the candidate again keeps it selected in select mode");
  draft = nextSelectCandidateId(draft, "");
  assert.equal(draft, "firefly");
  draft = nextSelectCandidateId(draft, "sphere");
  assert.equal(draft, "sphere");
});

test("select mode confirm commits draft once and cancel preserves external active theme", () => {
  let externalActive = "fuwari";
  const outcomes: string[] = [];
  const onSelect = (id: string) => {
    outcomes.push(id);
    externalActive = id;
  };

  // 草稿阶段点击切换不触发 onSelect，外部 activeThemeId 不变。
  let draft = initialSelectCandidateId(themes, externalActive);
  draft = nextSelectCandidateId(draft, "sphere");
  assert.equal(externalActive, "fuwari");
  assert.deepEqual(outcomes, []);

  // 取消（X / Esc / 遮罩）：不 commit，外部保持 fuwari。
  const cancelled = cancelSelectDraft(externalActive);
  assert.deepEqual(cancelled, { themeId: "fuwari", commit: false });
  assert.equal(cancelled.commit, false);
  assert.equal(externalActive, "fuwari");

  // 再次打开草稿重新以 activeThemeId 初始化；确认后提交草稿并关闭。
  draft = initialSelectCandidateId(themes, externalActive);
  draft = nextSelectCandidateId(draft, "firefly");
  const confirmed = confirmSelectDraft(draft);
  if (confirmed.commit) onSelect(confirmed.themeId);
  assert.deepEqual(outcomes, ["firefly"]);
  assert.equal(externalActive, "firefly");
  assert.equal(cancelled.themeId, "fuwari", "earlier cancel decision never mutates new state");
  assert.equal(confirmSelectDraft("").commit, false);
});

test("reconcileSelectCandidateId keeps draft aligned with visible filtered themes", () => {
  assert.equal(reconcileSelectCandidateId(["gyoza", "whono"], "sphere"), "gyoza");
  assert.equal(reconcileSelectCandidateId(["gyoza", "whono"], "whono"), "whono");
  assert.equal(reconcileSelectCandidateId([], "fuwari"), "");
});
