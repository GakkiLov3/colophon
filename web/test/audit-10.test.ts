import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");
const repo = (relative: string) => readFileSync(new URL(`../../${relative}`, import.meta.url), "utf8");

test("overview keeps the wide workspace layout on both #/ and #/overview", async () => {
  const { layoutTab, mainClassName } = await import("../src/lib/layout-route.ts");
  assert.equal(layoutTab(""), "overview");
  assert.equal(layoutTab("overview"), "overview");
  assert.equal(layoutTab("overview/"), "overview");
  assert.equal(mainClassName(""), "main main--wide");
  assert.equal(mainClassName("overview"), "main main--wide");
  assert.equal(mainClassName("posts"), "main");
  assert.equal(mainClassName("site"), "main");
  assert.equal(mainClassName("history"), "main");
  assert.match(read("../src/atelier.css"), /\.main--wide\s*\{\s*max-width:\s*none;/);
});

test("modal focus releases when the workspace drops remoteReady", () => {
  const source = read("../src/components/ReportIssue.tsx");
  assert.match(source, /useModalFocus\(open && app\.remoteReady,/);
  assert.doesNotMatch(source, /useModalFocus\(open,/);
});

test("tour escape handler yields while paused", () => {
  const source = read("../src/components/TourOverlay.tsx");
  assert.ok(source.includes("if (modalOpen || systemModalPresent() || userPaused) return;"));
  assert.ok(source.includes("[modalOpen, menuOpen, onFinish, userPaused]"));
});

test("setup rename guidance is reachable, public repository is disclosed, and theme loading has retry", () => {
  const setup = read("../src/pages/Setup.tsx");
  assert.ok(setup.includes("{!rootAvailable && ("));
  assert.doesNotMatch(setup, /mode === "root" && !rootAvailable/);
  assert.ok(setup.includes('id="setup-public-note"'));
  assert.ok(setup.includes("setup.publicRepoNote"));
  assert.ok(setup.includes('app.themesError && ('));
  assert.ok(setup.includes('t("theme.loadingThemes")'));
  assert.ok(setup.includes('t("common.retry")'));
  assert.ok(setup.includes("app.ensureThemes()"));
  // 根地址被现有 Colophon 主站占用时只提示子路径，不引导用户去 GitHub 改名。
  assert.ok(setup.includes('setupRootNoticeKind(app.setup?.userSiteIsColophon) === "colophon-site"'));
  assert.ok(setup.includes('t("setup.rootInUseBySite")'));
  assert.ok(setup.includes('t("setup.renameHint")'));
  const i18n = read("../src/lib/i18n.ts");
  assert.ok(i18n.includes("创建的仓库是公开仓库"));
  assert.ok(i18n.includes("The repository created is public"));
});

test("history and theme pages have loading, error and retry states", () => {
  const history = read("../src/pages/History.tsx");
  assert.ok(history.includes("app.historyLoading"));
  assert.ok(history.includes("app.historyError"));
  assert.ok(history.includes("history.loadFailed"));
  assert.ok(history.includes("app.loadHistory()"));
  const theme = read("../src/pages/Theme.tsx");
  assert.ok(theme.includes("app.themesError"));
  assert.ok(theme.includes("app.ensureThemes()"));
  const app = read("../src/lib/useApp.ts");
  assert.ok(app.includes("historyLoading"));
  assert.ok(app.includes("historyError"));
  assert.ok(app.includes("themesLoading"));
  assert.ok(app.includes("themesError"));
});

test("auth topbar exposes a skip link and phase-aware titles", () => {
  const topbar = read("../src/components/AuthTopbar.tsx");
  assert.ok(topbar.includes('className="skip-link"'));
  assert.ok(topbar.includes('href="#main-content"'));
  const app = read("../src/App.tsx");
  assert.ok(app.includes('app.phase === "login"'));
  assert.ok(app.includes('app.phase === "setup"'));
  assert.ok(app.includes("[route, locale, app.phase]"));
});

test("site settings fix forget badge, placeholders, and single-language language hints", () => {
  const site = read("../src/pages/Site.tsx");
  assert.match(site, /setKeySaved\(false\);/);
  assert.ok(site.includes('placeholder={t("seo.verificationPlaceholder")}'));
  assert.ok(site.includes('aria-label={t("theme.language")}'));
  assert.ok(site.includes('id="site-visits"'));
  assert.ok(!site.includes('languages.length > 1 ? languages : ["zh_CN"]'));
  const i18n = read("../src/lib/i18n.ts");
  assert.ok(i18n.includes("theme.languageOnlyOne"));
  assert.ok(i18n.includes("只粘贴 content 的值"));
});

test("failed publish bar can be dismissed and overview states are actionable", () => {
  const layout = read("../src/components/Layout.tsx");
  assert.ok(layout.includes("app.dismissProgress"));
  const app = read("../src/lib/useApp.ts");
  assert.ok(app.includes("const dismissProgress = useCallback"));
  assert.ok(app.includes("progressRef.current?.stage !== \"failed\""));
  const overview = read("../src/pages/Overview.tsx");
  assert.ok(overview.includes("const showOnboarding = Boolean(state)"));
  assert.ok(overview.includes("tourBlockedReason && ("));
  assert.ok(overview.includes('statsState === "loading"'));
  assert.ok(overview.includes('statsState === "error"'));
  assert.ok(overview.includes('href="#/site"'));
});

test("editors and feedback context are locale-safe and do not leak slugs", () => {
  const wysiwyg = read("../src/editor/WysiwygEditor.tsx");
  assert.ok(wysiwyg.includes("| Column 1 | Column 2 | Column 3 |"));
  const markdown = read("../src/components/MarkdownEditor.tsx");
  assert.ok(markdown.includes("range.from + changes[index]!.insert.length - after.length"));
  assert.ok(!markdown.includes("selected ? after.length : 0"));
  const feedback = read("../src/components/FeedbackDialog.tsx");
  assert.ok(feedback.includes("normalizeAppRoute(location.hash)"));
  assert.ok(!feedback.includes("location.hash ||"));
});

test("admin statistics dashboard localizes aria/title and moves focus to dashboard heading", () => {
  const html = readFileSync(new URL("../admin/stats/index.html", import.meta.url), "utf8");
  assert.ok(html.includes("data-i18n-aria=\"rangeLabel\""));
  assert.ok(html.includes("data-i18n-aria=\"switchLang\""));
  assert.ok(html.includes("tabindex=\"-1\" data-i18n=\"dashboardTitle\""));
  assert.ok(html.includes("document.title = t(\"pageTitle\")"));
  assert.ok(html.includes("heading.focus({ preventScroll: true })"));
});

test("accessible loading and fallback focus fixes are present", () => {
  const boot = read("../src/components/BootSkeleton.tsx");
  assert.ok(boot.includes('role="status"'));
  assert.ok(boot.includes('aria-busy="true"'));
  const agent = read("../src/components/AgentConnectSection.tsx");
  assert.ok(agent.includes("data-autofocus"));
  const manifest = JSON.parse(read("../public/manifest.webmanifest")) as { description: string };
  assert.ok(manifest.description.includes("Turn your work into a website of your own."));
});

test("privacy notice matches real local storage and logout behavior", () => {
  const privacy = read("../public/privacy/index.html");
  assert.doesNotMatch(privacy, /当前站点与站点列表/);
  assert.doesNotMatch(privacy, /current site and site list/);
  assert.ok(privacy.includes("当前标签页的租约"));
  assert.ok(privacy.includes("the current tab's lease"));
  assert.ok(privacy.includes("colophon.changelog.v1."));
});

test("supply chain and endpoint hardening are pinned and enforced", () => {
  const ci = repo(".github/workflows/ci.yml");
  assert.ok(ci.includes("persist-credentials: false"));
  const corePkg = JSON.parse(repo("core/package.json")) as { version: string; devDependencies: Record<string, string> };
  const mcpPkg = JSON.parse(repo("mcp/package.json")) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
  const webPkg = JSON.parse(repo("web/package.json")) as { devDependencies: Record<string, string> };
  assert.match(corePkg.devDependencies.vitest!, /^\^5\./);
  assert.match(mcpPkg.devDependencies.vitest!, /^\^5\./);
  assert.match(mcpPkg.dependencies.zod!, /^\^4\./);
  assert.equal(webPkg.devDependencies.wrangler, "4.177.0");
  const statsScript = repo("scripts/stats-report.mjs");
  assert.ok(statsScript.includes('["exec", "wrangler", "d1", "execute", DATABASE, "--remote", "--json", "--command", sql]'));
  const token = read("../functions/api/token.ts");
  assert.ok(token.includes("request.body.getReader()"));
  assert.ok(token.includes("reader.cancel()"));
  assert.ok(repo("core/src/github.ts").includes(`CORE_VERSION = "${corePkg.version}"`));
  assert.ok(repo("scripts/sync-mcp-local.mjs").includes("const EXPECTED_TOOLS = 18;"));
  const mcpServer = repo("mcp/src/server.ts");
  assert.equal((mcpServer.match(/registerTool\(/g) ?? []).length, 18);
});
