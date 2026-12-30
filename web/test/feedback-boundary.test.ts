import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const repo = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const ADVISORIES = "https://github.com/GakkiLov3/colophon/security/advisories/new";

test("config exposes the private Security Advisories URL", () => {
  const config = read("../src/lib/config.ts");
  assert.ok(config.includes("export const SECURITY_ADVISORIES_URL"));
  assert.ok(config.includes("security/advisories/new"));
});

test("feedback and deployment report dialogs disclose public context and link to private reporting", () => {
  const feedback = read("../src/components/FeedbackDialog.tsx");
  assert.match(feedback, /import \{ SECURITY_ADVISORIES_URL \} from "\.\.\/lib\/config"/);
  assert.match(feedback, /href=\{SECURITY_ADVISORIES_URL\}/);
  assert.match(feedback, /target="_blank" rel="noopener noreferrer"/);
  assert.match(feedback, /t\("feedback\.notice"\)/);
  assert.match(feedback, /t\("feedback\.privateHint"\)/);
  assert.match(feedback, /t\("feedback\.privateLink"\)/);

  const report = read("../src/components/ReportIssue.tsx");
  assert.match(report, /import \{ SECURITY_ADVISORIES_URL \} from "\.\.\/lib\/config"/);
  assert.match(report, /href=\{SECURITY_ADVISORIES_URL\}/);
  assert.match(report, /target="_blank" rel="noopener noreferrer"/);
  assert.match(report, /t\("run\.reportNote"\)/);
  assert.match(report, /t\("run\.reportPrivateHint"\)/);
  assert.match(report, /t\("run\.reportPrivateLink"\)/);

  const i18n = read("../src/lib/i18n.ts");
  for (const phrase of [
    "公开可见",
    "GitHub 用户名",
    "站点地址",
    "密码",
    "敏感信息",
    "私密报告",
    "publicly visible",
    "GitHub username",
    "site address",
    "passwords",
    "sensitive information",
    "private report",
  ]) {
    assert.ok(i18n.includes(phrase), `i18n missing ${phrase}`);
  }
});

test("sensitive issues route to Security Advisories across docs and issue templates", () => {
  const security = repo("SECURITY.md");
  assert.ok(security.includes(ADVISORIES));
  assert.match(security, /Privacy, account/);
  assert.match(security, /site-deletion/);
  assert.match(security, /非敏感/);
  assert.match(security, /GitHub Issues/);

  for (const path of ["../public/privacy/index.html", "../public/terms/index.html"]) {
    const page = read(path);
    assert.ok(page.includes(ADVISORIES));
    assert.ok(page.includes("https://github.com/GakkiLov3/colophon/issues"));
    assert.match(page, /非敏感|non-sensitive/i);
    assert.match(page, /账号、隐私、删站|account, privacy, site-deletion/i);
  }

  const faq = repo("docs/FAQ.md");
  assert.ok(faq.includes(ADVISORIES));
  assert.match(faq, /only for non-sensitive/i);
  assert.match(faq, /site-deletion/);

  const configYml = repo(".github/ISSUE_TEMPLATE/config.yml");
  assert.ok(configYml.includes(ADVISORIES));
  assert.match(configYml, /site deletion|site-deletion/i);
  for (const path of [".github/ISSUE_TEMPLATE/bug_report.yml", ".github/ISSUE_TEMPLATE/feature_request.yml"]) {
    const yml = repo(path);
    assert.ok(yml.includes(ADVISORIES));
    assert.match(yml, /publicly visible/i);
    assert.match(yml, /password|personal email/i);
  }
});
