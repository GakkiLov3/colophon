/** Colophon MCP 单文件入口的默认公开地址（随 Web 一起部署到 Pages）。 */
export const MCP_STANDALONE_URL = "https://colophonapp.pages.dev/mcp/colophon-mcp.mjs";

export interface AgentPromptSite {
  owner: string;
  repo: string;
  url: string;
}

export interface AgentConnectPromptOptions {
  site?: AgentPromptSite | null;
  locale?: "zh" | "en";
  /** 分发地址；改了 MCP 的部署方式时只改这里（或调用方传入）。 */
  serverUrl?: string;
}

function zhPrompt(site: AgentPromptSite | null | undefined, serverUrl: string): string {
  const target = site
    ? `请帮我连接 Colophon MCP，管理我的 Colophon 网站：${site.url}（仓库：${site.owner}/${site.repo}）。`
    : "请帮我连接 Colophon MCP，管理我的 Colophon 个人网站。连接后先列出我账号下的 Colophon 站点；如果我还没有站点，先问我要不要新建，不要擅自建站。";
  const readStep = site
    ? `连上后先只读调用 get_site({ site: "${site.repo}" })，告诉我站点当前的主题、文章与作品数量、最近构建状态和是否有待发布改动；先不要修改任何内容。`
    : "连上后先只读调用 get_site({}) 列出我的站点；如果有站点，再读取它并告诉我当前状态，先不要修改任何内容。";
  return [
    target,
    "",
    "请按下面的步骤接入，不要让我手动研究 MCP 配置：",
    `1. 先检查你当前是否已经有 Colophon MCP 工具（例如 get_site、upsert_post、update_options）。如果已经有，直接跳到第 4 步。`,
    `2. 如果没有，请下载 Colophon MCP 单文件服务器：${serverUrl} 。把它保存到你的用户配置目录，例如 ~/.config/colophon-mcp/server.mjs（Windows 用对应用户目录；目录不存在就创建）。不要 clone 仓库，也不需要我手动安装依赖。`,
    "3. 按你所在客户端支持的方式，把它接入为 stdio MCP server：command 为 node，参数是下载后的 server.mjs 路径。只要在这个会话里能用就行；全局 MCP 还是项目级 MCP 由你自己选最自然的方式，不用问我。如果需要重载或新开对话才能出现工具，请告诉我。",
    "4. 连接后如果工具返回 auth_required，或还没登录 GitHub：运行 node <server.mjs 路径> login，把显示的一次性代码和链接发给我，等我完成 GitHub 授权后再继续。不要向我索要或打印 token，也不要把 token 发到聊天或仓库里。",
    `5. ${readStep}`,
    "6. 以后每次帮我改内容，先用 upsert_post、upsert_project、upsert_note、upload_image、update_profile 或 update_options 暂存，并用 preview_changes 展示字段变化、将写入的完整内容和 AGENTS.md 更新；只有我明确确认后，才调用 publish 且 confirm=true。发布后调用 get_status 告诉我构建结果。小笺只接受 date 和 Markdown 正文，不要传 tags、标题、摘要、描述或封面。要删除内容时，先用 get_site 查看并向我展示目标，取得我明确确认后再调用 delete_content（confirm=true）暂存删除，并用 preview_changes 展示将删除的字段与内容；删除同样只在 publish 且 confirm=true 后生效；图片只通过 upload_image 传入 base64 数据（二进制 ≤5MB，仅 png/jpg/gif/webp/avif，拒绝 SVG），不要读取任意本地路径或代抓远程 URL，也不要打印 base64。读内容时可用 get_site 的 query 全文搜索；改标签用 rename_tag，删标签先展示并确认再用 delete_tag(confirm=true)，同样只暂存。",
    "7. 如果我要新建网站，先用 list_templates 和我确认主题、仓库名和网站公开可见，再调用 create_site 且 confirm=true；不要擅自创建公开仓库。",
    "8. 如果我要换主题，先用 list_templates 和我确认目标主题、能力以及保留内容的承诺，再调用 set_theme 且 confirm=true；有未发布暂存时先发布或放弃；仓库有新提交时不要强推，重新读取后再试。",
    "9. 如果我要给文章或作品添加译文 / 翻译，先用 get_site 读取主条目，保留 Markdown 原结构（标题层级、链接、图片、视频、代码、公式与媒体地址不变），只把标题、摘要与正文翻译成目标语言，再用 upsert_post 或 upsert_project 的 lang（主语言）与 translations 提交；封面、标签、日期、链接、排序与作品时段等共享字段始终由主条目提供，不要重复改写或删除图片。删除某语言译文传 null；preview_changes 会逐条列出译文文件，经我确认后才能 publish。",
    "",
    "如果你当前客户端不允许你添加 MCP server 或运行命令，请直接告诉我需要点什么、粘贴什么，不要假装已经连上。",
  ].join("\n");
}

function enPrompt(site: AgentPromptSite | null | undefined, serverUrl: string): string {
  const target = site
    ? `Please connect Colophon MCP to manage my Colophon site: ${site.url} (repository: ${site.owner}/${site.repo}).`
    : "Please connect Colophon MCP to manage my Colophon personal website. After connecting, first list my Colophon sites. If I have no site yet, ask whether I want to create one; do not create one on your own.";
  const readStep = site
    ? `After connecting, first call get_site({ site: "${site.repo}" }) read-only and tell me the current theme, post and project counts, latest build status, and whether there are staged changes. Do not modify anything yet.`
    : "After connecting, first call get_site({}) read-only to list my sites. If I have one, read it and summarize its current state. Do not modify anything yet.";
  return [
    target,
    "",
    "Please set this up for me; I do not want to study MCP configuration manually:",
    "1. First check whether Colophon MCP tools (for example get_site, upsert_post, update_options) are already available to you. If they are, skip to step 4.",
    `2. Otherwise download the single-file Colophon MCP server from ${serverUrl} and save it under your user config directory, for example ~/.config/colophon-mcp/server.mjs on macOS/Linux, or the equivalent on Windows. Create the directory if needed. Do not clone the repository and do not ask me to install dependencies manually.`,
    "3. Add it as a stdio MCP server using whatever mechanism your client supports: command is node and the argument is the downloaded server.mjs path. It only needs to work in this session. Choose global or project scope yourself; do not ask me. If the client needs a reload or a new conversation before the tools appear, tell me exactly what to do.",
    "4. If a tool returns auth_required or GitHub is not signed in yet: run node <path-to-server.mjs> login, show me the one-time code and link, and wait until I finish GitHub authorization. Never ask me to paste a token in chat and never print or commit a token.",
    `5. ${readStep}`,
    "6. For every future content change, first stage it with upsert_post, upsert_project, upsert_note, upload_image, update_profile, or update_options, and use preview_changes to show me field diffs, the exact content to be written and any AGENTS.md guide update. Only call publish with confirm=true after I explicitly confirm. Then call get_status and tell me how the build is doing. Notes accept only date and a Markdown body; do not pass tags, title, summary, description, or cover. Before deleting content, inspect and show the target with get_site and get my explicit confirmation, then call delete_content with confirm=true to stage it; use preview_changes to show the fields/content to be deleted. Deletion also becomes final only with publish(confirm=true). For images use upload_image with base64 data only (binary <=5MB, png/jpg/gif/webp/avif only, no SVG); never read arbitrary local paths, fetch remote URLs on my behalf, or print base64. Use get_site query for full-text search; use rename_tag to rename a tag and delete_tag(confirm=true) to remove one after showing and confirming, both staged only.",
    "7. If I want to create a new site, first confirm the theme, repository name and public visibility with me using list_templates, then call create_site with confirm=true; never create a public repository on your own.",
    "8. If I want to switch themes, first confirm the target theme, capabilities and content-preservation promise with me using list_templates, then call set_theme with confirm=true; publish or discard any staged changes first; if the repository moved, do not force anything—re-read and retry.",
    "9. If I want to translate a post or project, first read the primary entry with get_site, keep the original Markdown structure intact (headings, links, images, video, code, math and media URLs unchanged), translate only title, description and prose into the target locale, then submit with upsert_post or upsert_project using lang (primary language) and translations. Shared fields such as cover, tags, dates, links, order and project period always come from the primary entry; never rewrite or drop images. Pass null to delete a translation. preview_changes lists each translation file; publish only after I explicitly confirm.",
    "",
    "If your current client does not let you add an MCP server or run commands, tell me exactly what to click or paste instead. Do not pretend to be connected.",
  ].join("\n");
}

/** 生成给用户直接粘给 AI 客户端的 Colophon MCP 接入提示词；不包含任何凭据。 */
export function buildAgentConnectPrompt(options: AgentConnectPromptOptions = {}): string {
  const locale = options.locale ?? "zh";
  const site = options.site ?? null;
  const serverUrl = options.serverUrl?.trim() || MCP_STANDALONE_URL;
  return locale === "en" ? enPrompt(site, serverUrl) : zhPrompt(site, serverUrl);
}
