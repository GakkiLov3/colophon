# 踩过的坑

> 只记**「看起来该对，实际不对」**且仍适用的东西：症状 → 原因 → 以后怎么做。已经写进 [AGENTS.md](./AGENTS.md) 的规则不重复。

## 一、GitHub 与构建

1. **`run.status` 会说谎**：构建跑完、部署排队时它可能退回 `queued`。→ 看 `jobs` 的 conclusion，不只看 run。
2. **发布后按 commit sha 找 run**：刚 PATCH 完 ref 立刻查列表，最新一条往往还是上一轮。→ 按本轮 commit sha 匹配，匹配不到就等下一轮。
3. **日期差一天**：纯日期按本地时区、带时间按 UTC、`YYYY-MM-DD` 原样透传；混用会差一天。→ 按三种情况分别处理，不统一 `toISOString()`。
4. **换主题要删旧主题文件**：只写新文件会让两套页面共存。→ `applyTheme` 按其余主题路径清单清理。
5. **GitHub 二级限流**：连续切主题 / 保存可能收到 `You have exceeded a secondary rate limit`。→ 写操作之间停几秒，出现后等 60–90 秒，不重试轰炸。
6. **本地构建过不代表线上过**：没有内容的主题目录永远不会触发某些 static route 错误。→ 改完主题先在带文章的环境构建，再推。

## 二、主题与多语言

7. **上游主题的固定毛病**：接新主题先查这几项——文章标题是不是 `<h1>`、有没有默认 `og:image`、sitemap 有没有 `lastmod`、`<html lang>` 是否写死、界面文案是否全硬编码。
8. **数值选项沿用主题原交互**：原版是 0–360 色带就不要改成离散色点；否则表达不了中间值。
9. **根绝对路径不会自动加 base**：正文 / 链接里的 `/uploads/x.png` 在项目站会 404。→ 按每种语言的 base 重写 `href|src|srcset|url()`，且必须幂等。
10. **多语言 `_astro` 去重后引用也要改写**：只把 `/<lang>/_astro/...` 字面量换掉，不够——无扩展名归一到根 `_astro` 的 CSS / JS 里可能仍含语言前缀；Vite `preload-helper` 运行时拼接 `return "/<lang>/" + name` 也要把资源 helper 的 base 改回站点根（不要碰 `url-utils` 等页面链接 helper）。
11. **字体与资源体积**：KaTeX / Fontsource 只输出 woff2；跨 hash 同名内容按归一化后 SHA-256 合并到根 `_astro`。

## 三、编辑器与交互

12. **IME composing 期间的 Enter / Escape 不是提交 / 关闭**：标签输入、弹窗都要判 `isComposing`，否则打中文按回车会生成半个标签。
13. **预览和真站要同源渲染能力**：预览缺 KaTeX / 扩展时，用户会遇到“预览是 `$x^2$`，发布后是公式”。→ 预览补齐懒加载渲染。
14. **固定顶栏要配 `scroll-margin-top`**：锚点跳转标题被固定栏盖住，是“看起来能用、用起来别扭”的典型。

## 四、验收与工具

15. **“改了没变”先怀疑缓存**：Pages HTML / `_astro` 资源有缓存，同 URL 只改 hash 不会重载。→ 验收加随机 query，样式 / 脚本改动尤其要。
16. **截图会继承强制深色且是 CSS 像素**：截图前显式设 `prefers-color-scheme`；明暗两张用同一套 metrics。
17. **每项验收都要问“线上有没有证据”**：本地 `dist` grep 命中不等于线上；SEO / 可访问性审计必须同时看真实渲染结果，不能只读源码。
18. **`aria-label` 数量不等于可达性**：键盘 Tab 走一遍核心流程，比数属性有用；组件库式“看起来都合规”要逐个对。
19. **审计报告写清证据边界**：没跑的 Lighthouse / 没有的权限 / 没有的数据要明写，不猜排名收益。
20. **脚本小坑**：Python 字符串替换要 `assert old in s`；zsh 不要把循环变量命名为 `path`（会覆盖 `PATH`）；macOS 系统代理挂了会让浏览器全打不开，而 `curl` 直连正常——先分别测直连和代理，不改用户代理设置。
21. **Rust 桌面客户端必须显式开启系统代理**：`reqwest` 设 `default-features = false` 会顺带关掉 `system-proxy`，而 macOS / Windows 图形应用从访达/桌面启动时不继承终端的 `HTTPS_PROXY` 环境变量，会导致直连失败。→ 必须显式启用 `system-proxy`、`socks`、`rustls-tls-native-roots` 与 `rustls-tls-webpki-roots`，并用单测锁住 `Cargo.toml`。
