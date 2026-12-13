# 踩过的坑

> 这里只记**「看起来该对，实际不对」**的东西：症状、原因、以后怎么做。
> 真正的缺陷（有编号、有修复提交）在 [BUGS.md](./BUGS.md)；
> 还没做的功能在 [PLAN.md](./PLAN.md)；工程规范在 [AGENTS.md](./AGENTS.md)。

分六组：GitHub 与构建、主题、编辑器、验收与取证、审计、工具与环境。

---

## 一、GitHub 与构建

**1. 顶层 `run.status` 会说谎**
构建跑完了、部署还在排队时，`run.status` 会退回 `queued`。只看它就会以为卡住了。
→ 必须看 `jobs`，以 job 的 conclusion 为准。

**2. 发布后按 commit sha 找 run，拿到的是上一次**
刚 PATCH 完 ref，立刻查 runs 时列表里最新的往往还是上一轮。
→ 用本轮 commit sha 匹配，匹配不到就等下一次轮询，别拿"最新一条"顶替。

**3. 日期差一天**
纯日期按本地时区、带时间的按 UTC、`YYYY-MM-DD` 原样透传——三种情况处理不同，混用会在东八区差一天。
→ 序列化时按这三种分别处理，别统一 `toISOString()`。

**4. 主题必须声明 `packageManager`**
不写，`pnpm/action-setup` 会报"版本缺失"，构建直接失败。

**5. 换主题要删掉旧主题的文件**
只写新文件，两套主题的页面会共存（旧的 `src/pages/*` 还在）。
→ `applyTheme` 里按其余主题的路径清单做删除。

**6. 主题的 projects 不要强制日期**
内容契约里 projects 没有 `published`，套用 posts 的校验会让作品页构建失败。

**7. GitHub 有二级限流**
连续切主题 / 连续保存，会收到 `You have exceeded a secondary rate limit`。
→ 每次写操作之间停几秒；这类错误等 60–90 秒自然恢复，不要重试轰炸。

**8. Pages 的 HTML 有 CDN 缓存（约 10 分钟）**
改完立刻访问可能还是旧的。
→ 验收时加随机 query，且不要用"看不到变化"直接判定失败。

---

## 二、主题

**9. 主题是复制进学生仓库的，不是引用**
所以：改主题仓之后，**老站点不会自动更新**，必须在应用里点一次「更新主题文件」。
这是唯一的升级入口——忘了它的存在，就会得出"改了没用"的错误结论。

**10. 本地 `pnpm build` 过，不代表线上能过**
一个页面级错误（`siteOptions is not defined`）只在 `astro build` 的 static routes 阶段暴露，而在主题仓里跑构建时目录里没有文章，永远不会走到那段代码。
→ **每套主题改完，先在带文章的环境里构建，再推**。

**11. 主题自带的 `robots.txt` 可能被集成覆盖**
Cactus 里有 `astro-robots-txt`，自己写的 `src/pages/robots.txt.ts` 会被它覆盖，且不报错。
→ 先看 `astro.config` 有没有相关集成；有就给集成传参数，别自己写路由。

**12. `<html lang>` 经常是写死的**
Cactus 写死 `zh-CN`、Sphere 写死 `en`。站点语言切了，HTML 语言属性不会跟着变。
→ 接主题时第一件事就是把 `lang` 接到 `site.json`。

**13. robots 的 Sitemap 要带 base**
项目站是 `/colophon-v2/`，直接拼 `SITE + "sitemap-index.xml"` 会指向域名根。
→ 拼 `BASE_URL`。

**14. 主题的 i18n 往往不存在**
Fuwari 有完整 i18n（25 键 × 10 语言）；Cactus、Sphere 是 0。它们的界面文案是硬编码英文。
→ 接一套新主题，先数一遍硬编码文案，再决定"声明支持英文"还是"只给中文"。

**15. 颜色这类"数值选项"要看主题原本怎么做**
Fuwari 原版是 0–360 的色带（`DisplaySettings.svelte`）。改成 12 个色点，就表达不了 250 这种中间值，还得多写一段"当前值不在格子里"的兜底。
→ 主题已有的交互形态，优先沿用。

---

## 三、编辑器（CodeMirror）

**16. `basicSetup` 会带来看不见的东西**
`foldGutter` 会在标题左侧渲染折叠箭头，看起来像"标题前面多了个竖线"。
→ 需要精确控制时，显式列出扩展，不要用 `basicSetup`。

**17. 状态存在 Compartment 里，切换要 reconfigure**
"显示标记 / 隐藏标记"只改 props 不会生效——装饰层在 `Compartment` 里，必须 `dispatch({ effects: compartment.reconfigure(...) })`。

**18. 装饰区间差一位就会露馅**
引用块藏 `> ` 时，起点算错一位会把 `>` 后面的正文藏掉、`>` 本身留着。
→ 区间用 `line.from + markerLength - 1` 起算，写测试盯住。

**19. 中文输入法下回车是"选词"，不是"提交"**
标签输入框必须判 `isComposing`（`compositionstart` / `compositionend`），否则打"随笔"按回车会生成半个标签。

**20. 批量写正文要用 paste，不要逐行 type**
CodeMirror 会自动续列表前缀（`- ` 后面换行又给一个 `- `），逐行输入会把结构写乱。
→ 整段替换用 `keyboard.paste` 或直接设 doc。

**21. 预览和真站必须同源渲染能力**
预览用 `marked`，真站用 Astro + `rehype-katex`，两边能力不一样时，学生会遇到"预览是 `$x^2$`，发布后是公式"。
→ 预览补上 KaTeX 与脚注，宁可多下载一个懒加载包。

**22. 根绝对路径不会自动加 base**
正文里的 `/uploads/x.png` 在项目站上解析到域名根，404。
→ 在每种语言的构建产物内，按各自的 base 重写 `href|src|srcset|url()`。

---

## 四、验收与取证

**23. 半截响应不能当证据**
`curl` 曾经拿到 6.8KB 的不完整页面（整页 12KB），据此判断"KaTeX 没生效"，重试后完全正常。
→ 规则：**响应必须以 `</html>` 收尾**才采纳；只看 `200` 和字节数 > 1000 不够。

**24. 浏览器里"改了没变"先怀疑缓存**
Pages 的 HTML、`_astro` 资源都有缓存；同一 URL 只改 hash 也不会重新加载。
→ `goto` 时加随机 query；样式/脚本类改动尤其。

**25. 截图会继承浏览器的强制深色**
浏览器 profile 开了强制深色时，即使页面是浅色主题，截出来也是暗的（`getComputedStyle(body).backgroundColor` 返回的不是你自己写的色值）。
→ 截图前 `Emulation.setEmulatedMedia` 显式设 `prefers-color-scheme`。

**26. 截图尺寸和 `deviceScaleFactor` 无关**
`page.screenshot()` 输出的是 CSS 像素，设 2 倍图并不会得到 2 倍尺寸。
→ 明暗两张必须用同一套 metrics 拍，否则切换时会"错位"。

**27. 主题预览图不要跟着访客明暗走**
它是"这个主题长什么样"的样本，不是"你现在的模式"。
→ 每套固定一张，拍之前先 `localStorage.clear()` 清掉 demo 站自己的偏好。

**28. 版式检查器不读 waivers**
`check.mjs` 会原样打印已知偏差，只有 `gate.mjs` 才读 `waivers.json`。
→ 看到"已豁免还报"，先确认是哪个脚本。

**29. 验收要问"这一项线上有没有证据"**
本地 `dist` 里的 `grep` 命中，不等于线上对。0.3 阶段有四项（验证码、robots、KaTeX、每页数）一开始只有本地证据。
→ 每一项都要有一条**线上**命令输出。

---

## 五、工具与环境

**30. `python` 的字符串替换会静默失败**
`str.replace` 找不到目标时什么也不说，改完的文件和没改一样。
→ 每次替换后 `assert old in s`。

**31. 在 zsh 里用 `path` 当循环变量会毁掉 PATH**
`for path in ...` 覆盖了 zsh 的特殊变量 `path`（= `PATH`），随后 `curl: command not found`。
→ 换名字，比如 `seg`。

**32. macOS 系统代理挂掉会让浏览器完全打不开**
系统代理开着但上游断了时，`ego-browser` 对所有 URL 报 `ERR_CONNECTION_CLOSED`，而 `curl` 直连正常。
→ 先分别测直连和代理；代理恢复后重试。**不要去改用户的代理设置**。

**33. 新版 macOS 自带 `qlmanage` 就够生成图标**
`qlmanage -t -s 512 -o . favicon.svg` 直接出 512 PNG，不用装 ImageMagick / rsvg。

**34. 版式检查脚本会留下 Chrome profile**
`web/.taste/` 会在每次跑检查后出现，不忽略就脏 `git status`。
→ 已在 `.gitignore` 里，别手动提交。

---

## 六、审计

**35. 只读源码做 SEO 审计，会漏掉最严重的问题**
"每篇文章没有 `<h1>`"这件事，看源码只是"标题用 div"这种风格问题，抓线上 HTML 一统计（`h1=0`）才知道它影响所有学生站。
→ SEO / 可访问性审计**必须同时看渲染结果**，不能只看代码。

**36. 上游 Astro 主题有一套固定的毛病**
我们现在遇到的四件，接新主题时按这张表先查一遍：

| 检查 | 常见情况 |
|---|---|
| 文章标题是不是 `<h1>` | 很多主题用 `<div>` 或 `<h2>` |
| 有没有默认 `og:image` | 一半主题只在有封面时输出 |
| sitemap 有没有 `lastmod` | 默认没有 |
| `<html lang>` 是不是写死的 | 常见写死 `en` 或 `zh-CN` |

**37. `aria-label` 的数量不等于可达性**
工作台 60 个 `<button>`、15 个 `aria-label`，看上去还行；但上传控件把 `<input type="file">` 设成 `display:none`，
整个功能键盘用户根本到不了。
→ 查一遍"只用 Tab 能不能完成核心流程"，比数 aria 属性有用。

**38. 固定顶栏一定要配 `scroll-margin-top`**
落地页顶栏 `position: fixed` 64px，锚点跳过去标题正好被盖住。这是"看起来能用、用起来别扭"的典型。

**39. 产品级 SEO 缺口要靠"清单反推"，不是找代码错误**
技能清单里的"图片 alt 描述内容""文件名有意义""分享有图"，对应到我们这边不是 bug，而是**应用里根本没有输入口**：
粘贴图片插入的是 `![]()`，上传文件名是随机串。
→ 审计分两层：**写错的**（进 BUGS）和**没给的**（进 PLAN）。

**40. 审计报告必须写清证据边界**
这次没跑 Lighthouse（工作台要登录）、没有 Search Console 权限、没有 CrUX / RUM 数据。
→ 报告里明写"这些没查"，否则读者会以为结论来自分数。也不要给"能涨多少排名"这种估计。

**41. 组件库式的"看起来都合规"最危险**
同一个文件里 8 个 `<label>` 写了 `htmlFor`、2 个没写；解决方式是逐个对，而不是抽样。
