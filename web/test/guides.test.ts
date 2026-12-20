import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { GUIDE_BASE_URL, buildGuideUrl } from "../src/lib/guides.ts";

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

test("site guides resolve to the canonical colophon-demo bilingual URLs", () => {
  assert.equal(GUIDE_BASE_URL, "https://gakkilov3.github.io/colophon-demo");
  assert.equal(
    buildGuideUrl("seo", "zh"),
    "https://gakkilov3.github.io/colophon-demo/posts/colophon-search-console-guide/",
  );
  assert.equal(
    buildGuideUrl("seo", "en"),
    "https://gakkilov3.github.io/colophon-demo/en/posts/colophon-search-console-guide/",
  );
  assert.equal(
    buildGuideUrl("analytics", "zh"),
    "https://gakkilov3.github.io/colophon-demo/posts/colophon-goatcounter-guide/",
  );
  assert.equal(
    buildGuideUrl("analytics", "en"),
    "https://gakkilov3.github.io/colophon-demo/en/posts/colophon-goatcounter-guide/",
  );
  assert.equal(buildGuideUrl("seo", "zh-CN"), buildGuideUrl("seo", "zh"));
  assert.equal(buildGuideUrl("seo", "en-US"), buildGuideUrl("seo", "en"));
  assert.equal(buildGuideUrl("analytics", "fr"), buildGuideUrl("analytics", "en"));
  for (const topic of ["seo", "analytics"] as const) {
    for (const locale of ["zh", "en"]) {
      const url = buildGuideUrl(topic, locale);
      assert.match(url, /^https:\/\/gakkilov3\.github\.io\/colophon-demo\/(?:en\/)?posts\/[a-z0-9-]+\/$/);
    }
  }
});

test("Site page exposes two section-level external guide links with distinct labels", () => {
  const site = read("../src/pages/Site.tsx");
  assert.equal(site.match(/className="guide-link"/g)?.length, 2);
  assert.match(site, /href=\{buildGuideUrl\("seo", locale\)\}/);
  assert.match(site, /href=\{buildGuideUrl\("analytics", locale\)\}/);
  for (const key of ["site.seoGuideAria", "site.analyticsGuideAria"]) {
    assert.ok(site.includes(`t("${key}")`), `missing aria label ${key}`);
  }
  const links = [...site.matchAll(/<a\s+className="guide-link"[\s\S]*?<\/a>/g)].map((match) => match[0]);
  assert.equal(links.length, 2);
  for (const link of links) {
    assert.match(link, /target="_blank"/);
    assert.match(link, /rel="noopener noreferrer"/);
    assert.match(link, /aria-hidden="true">↗/);
    assert.match(link, /t\("site\.guideLink"\)/);
  }
  // 保留原有引导盒与字段说明，不把链接塞进每个字段。
  assert.ok(site.includes("data-search-console-guide"));
  assert.ok(site.includes('t("seo.guideStep1")'));
  assert.ok(site.includes('t("analytics.keyHint")'));
  const css = read("../src/atelier.css");
  const guide = /\.guide-link\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  assert.match(guide, /min-height:\s*36px/);
  assert.match(guide, /font-size:\s*0\.8125rem/);
  const i18n = read("../src/lib/i18n.ts");
  assert.match(i18n, /"site\.guideLink": \["查看教程", "View guide"\]/);
  assert.match(i18n, /"site\.seoGuideAria": \[\s*"查看教程：搜索引擎设置（在新标签页打开）",\s*"View guide: search engine setup \(opens in a new tab\)",/);
  assert.match(i18n, /"site\.analyticsGuideAria": \[\s*"查看教程：GoatCounter 接入（在新标签页打开）",\s*"View guide: GoatCounter setup \(opens in a new tab\)",/);
  // 只读 key 存在 sessionStorage（刷新保留、关标签页清除），提示不能误导为刷新即丢。
  assert.match(i18n, /"analytics\.keyHint": \[\s*"在 GoatCounter 右上角账号名 → Preferences → API 里生成只读 key。不会写进仓库，只在这个标签页有效，关闭标签页后需重填。",\s*"Create a read-only key under your GoatCounter account name → Preferences → API\. Never written to the repo; kept for this tab and lost when the tab closes\."/);
  assert.doesNotMatch(i18n, /刷新标签页就要重填/);
  assert.doesNotMatch(i18n, /设置 → API|settings → API/);
});
