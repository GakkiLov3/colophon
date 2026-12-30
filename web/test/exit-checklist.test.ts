import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const repo = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("terms and FAQ provide the complete six-step exit checklist and Git history warning", () => {
  const terms = read("../public/terms/index.html");
  assert.match(terms, /id="leaving"/);
  const section = terms.slice(terms.indexOf('id="leaving"'), terms.indexOf('id="acceptable-use"'));
  assert.match(section, /<ol>[\s\S]*<\/ol>/);
  assert.equal((section.match(/<li>/g) ?? []).length, 6);
  for (const required of [
    "下载或克隆",
    "git clone",
    "Download or clone",
    "停用 GitHub Pages",
    "Disable GitHub Pages",
    "撤销 GitHub OAuth 授权",
    "Revoke the GitHub OAuth grant",
    "删除仓库",
    "Delete the repository",
    "清理浏览器本地数据",
    "Clear browser-local data",
    "清理 MCP 凭据",
    "Remove MCP credentials",
    "auth.json",
    "Git 历史",
    "Git history",
    "缓存",
    "caches",
  ]) {
    assert.equal(section.includes(required), true, `terms #leaving missing ${required}`);
  }

  const faq = repo("docs/FAQ.md");
  assert.match(faq, /<a id="leaving"><\/a>/);
  const faqStart = faq.indexOf('<a id="leaving"></a>');
  const faqEnd = faq.indexOf("## What about cookies", faqStart);
  assert.ok(faqStart >= 0 && faqEnd > faqStart);
  const faqSection = faq.slice(faqStart, faqEnd);
  for (const step of [
    /^1\.\s+\*\*Download or clone/m,
    /^2\.\s+\*\*Disable GitHub Pages/m,
    /^3\.\s+\*\*Revoke the GitHub OAuth grant/m,
    /^4\.\s+\*\*Delete the repository/m,
    /^5\.\s+\*\*Clear browser-local data/m,
    /^6\.\s+\*\*Remove MCP credentials/m,
  ]) {
    assert.match(faqSection, step);
  }
  assert.match(faqSection, /Git history/);
  assert.match(faqSection, /forks or clones|GitHub Actions logs|CDN caches/i);
  assert.match(faqSection, /terms\/#leaving/);
});

test("README, privacy notice and workspace menus link to the exit checklist", () => {
  for (const path of ["README.md", "README.zh.md"]) {
    const doc = repo(path);
    assert.match(doc, /terms\/#leaving/);
    assert.match(doc, /FAQ\.md#leaving/);
  }

  const privacy = read("../public/privacy/index.html");
  assert.match(privacy, /href="\/terms\/#leaving"/);
  assert.match(privacy, /Git 历史/);
  assert.match(privacy, /Git history/);
  assert.match(privacy, /六步退出清单|six-step exit checklist/i);

  const menu = read("../src/components/AccountMenu.tsx");
  assert.match(menu, /href="\/terms\/#leaving"[\s\S]*?target="_blank"[\s\S]*?rel="noopener noreferrer"/);
  assert.match(menu, /t\("legal\.leaving"\)/);

  const help = read("../src/components/HelpButton.tsx");
  assert.match(help, /href="\/terms\/#leaving"/);
  assert.match(help, /target="_blank"/);
  assert.match(help, /rel="noopener noreferrer"/);
  assert.match(help, /querySelector<HTMLElement>\("button:not\(:disabled\), a\[href\]"\)/);
  assert.match(help, /querySelectorAll<HTMLElement>\("button:not\(:disabled\), a\[href\]"\)/);

  const i18n = read("../src/lib/i18n.ts");
  assert.match(i18n, /"legal\.leaving": \["退出与带走数据", "Leaving & taking your data"\]/);
});

test("exit checklist external links open new tabs with safe rel", () => {
  for (const path of ["../public/privacy/index.html", "../public/terms/index.html"]) {
    const html = read(path);
    for (const tag of html.match(/<a\b[^>]*target="_blank"[^>]*>/g) ?? []) {
      assert.match(tag, /rel="noopener noreferrer"/);
    }
  }
});
