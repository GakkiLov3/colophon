# Colophon 重设计本地预览（branch `design/landing-app-concepts`）

本地启动 Vite 后打开方案总览：<http://127.0.0.1:5173/preview/index.html>

```bash
pnpm --filter @colophon/web dev --host 127.0.0.1 --port 5173
```

## 三套方向（落地页 + 工作台联动）

| 方向 | 气质 | 落地页 | 工作台 |
|---|---|---|---|
| A · Atelier | 暖纸色、衬线标题、森林绿，像编辑室手记 | `/preview/landing-atelier.html` | `/preview/app-atelier.html` |
| B · Ledger | 白底、钴蓝、清晰网格、信息密度高 | `/preview/landing-ledger.html` | `/preview/app-ledger.html` |
| C · Mint Studio | 浅薄荷底、圆角卡片、明亮绿色强调 | `/preview/landing-mint.html` | `/preview/app-mint.html` |

- 每套落地页都是完整单页：Hero（真实工作台 HTML 示意）、上线流程、所见即所得编辑器、更多能力（6 项）、三套主题、文件归属、收尾 CTA；支持中 / 英文切换与明 / 暗切换。
- 每套工作台页面为高保真本地交互原型，顶部可切换 A / B / C 与明暗 / 语言；页面内可切换「概览 / 编辑文章 / 主题设置」三个视图，侧栏文章 / 主题入口与标签页联动，标签状态会同步到 URL hash。
- 工作台方案是**无需登录的静态交互原型**，用于先选视觉方向；选定后再落到真实 React 工作台。

## 文案方向（2026-12-15 调整）

- 不再强调“学生”，面向**任何人 / 每个人**的个人网站工作台；
- 强调**所见即所得**：直接写、看不到 Markdown 标记，工具栏 / 快捷键覆盖标题、列表、引用、表格、代码块、提示块、公式、视频与图片；
- 参考 Gridea 的特性表达方式，列出 Colophon 真实具备的能力：所见即所得编辑器、主题与可视化设置、一键发布到 GitHub Pages、内置 SEO / 分享卡片、Markdown 仓库归属、多语言界面；未实现的能力（评论、AI/MCP、闪念等）不写入宣传。

## Bug 修复

- **Cactus 导航中英混用**：演示站 `GakkiLov3/colophon-cactus` 使用的旧主题配置硬编码 `Home / About / Blog / 作品`；已在演示仓 `src/site.config.ts` 统一为 `首页 / 关于 / 文章 / 作品`（commit `40cccde`），GitHub Actions run `49479737814` 成功，线上导航已核实为纯中文。当前 `colophon-themes` Cactus 源码默认菜单已使用 i18n `t()`，新站点不会混用。
- **落地页 Sphere 主题演示无法跳转**：`web/index.html` 里指向 `/colophon-theme-sphere/`（404），已改为实际演示站 `https://gakkilov3.github.io/colophon-sphere/`；同时将 Fuwari 卡片从旧 `colophon-demo` 对齐到 `colophon-fuwari`。三套方案中的主题卡片均使用正确地址（Sphere 200）。

## web-design-guidelines UX review 与已做的优化

按 `web-design-guidelines` 规则逐文件检查后修正：

- 所有概念页补齐 `<meta name="theme-color">`、`color-scheme`、`touch-action: manipulation`；切换明暗时同步 `color-scheme` 与 `theme-color`；
- 图标按钮（主题 / 语言）带 `aria-label` 与 `aria-pressed` / 动态无障碍名称；装饰性 SVG 均 `aria-hidden="true"`；
- 工作台原型的标签页使用 `role="tablist"` / `role="tab"` / `role="tabpanel"`，补全 `aria-controls` / `aria-labelledby`，支持左右方向键切换，并把当前标签写入 URL hash；非交互侧栏项改为 `span`，可交互项使用 `a` 且与标签页联动；
- 表单字段全部使用可见 `<label for>`，无仅 placeholder 的输入；主题图片均有 `alt`、`width`、`height`、`loading="lazy"`、`decoding="async"`；
- 保留 skip link、`:focus-visible` 可见焦点、`prefers-reduced-motion` 静止规则；修复 320–380px 下导航 CTA 超出视口和移动端点击目标高度不足 44px 的问题；
- `copy-lint.mjs --kind software`：三套落地页 **0 FAIL**（仅剩 eyebrow 数量 / 步骤编号等非阻断 WARN）。
