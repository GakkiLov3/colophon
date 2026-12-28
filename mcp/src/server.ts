import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CoreError, type GitHub, type Issue } from "@colophon/core";
import { z } from "zod";
import { AuthError, makeGitHub, resolveAuth } from "./auth";
import { loadConfig, SERVER_NAME, SERVER_VERSION, type McpConfig } from "./config";
import { AgentSession, publicIssue, type DeleteContentInput, type DeleteTagInput, type RenameTagInput, type SetThemeInput, type UploadImageInput, type UpsertNoteInput, type UpsertPostInput, type UpsertProjectInput, type UpdateProfileInput } from "./session";
import { reportSiteCreated } from "./visit-stats";

export interface ColophonServerOptions {
  getGitHub?: () => Promise<GitHub>;
  config?: McpConfig;
  session?: AgentSession;
  /** 测试可注入的建站统计上报；生产默认向 Colophon 平台发送一次 fire-and-forget。 */
  reportSiteCreated?: (token: string) => void;
}

const bi = (zh: string, en: string): string => `${en}\n${zh}`;

type ToolResult = {
  content: { type: "text"; text: string }[];
  isError?: boolean;
};

const AUTH_HINT = bi(
  "先在终端运行 `node <server.mjs> login`（单文件安装路径）或 `colophon-mcp login` 完成 GitHub Device Flow 登录，或在启动 MCP 时设置环境变量 GITHUB_TOKEN。",
  "Run `node <server.mjs> login` (for the single-file install) or `colophon-mcp login` in a terminal to complete GitHub Device Flow, or set GITHUB_TOKEN when starting MCP.",
);
const CORE_HINTS: Record<string, string> = {
  unauthorized: AUTH_HINT,
  forbidden: bi(
    "当前 GitHub 授权不足；确认 MCP 登录申请了 public_repo，且该仓库属于当前登录账号。",
    "GitHub authorization is insufficient; ensure MCP login requested public_repo and the repository belongs to the signed-in account.",
  ),
  commit_conflict: bi(
    "仓库在暂存之后有新提交。暂存改动仍保留；调用 discard_changes 后重新用 get_site 读取内容再改。",
    "The repository received new commits after staging. Your staged changes are kept; call discard_changes, then read the site again with get_site before editing.",
  ),
  rate_limited: bi("GitHub 限流了，等一分钟再试。", "GitHub rate-limited the request; wait a minute and retry."),
  network: bi("连不上 GitHub，检查网络后重试。", "Could not reach GitHub; check your connection and retry."),
  not_found: bi("目标仓库或内容不存在；用 get_site 查看可用站点。", "The repository or content was not found; use get_site to list available sites."),
  repo_exists: bi("仓库名已经被占用，换一个 repo 名称。", "That repository name is already taken; choose another repo name."),
  repo_archived: bi(
    "该站点仓库已归档，请在 GitHub 取消归档后再用 Colophon 编辑；已归档仓库不会出现在站点列表中。",
    "This site repository is archived. Unarchive it on GitHub before editing with Colophon; archived repositories are omitted from the site list.",
  ),
  template_unavailable: bi("主题 / 骨架仓暂时不可用；用 list_templates 确认主题 id。", "The theme or skeleton repository is unavailable; check theme ids with list_templates."),
  pages_unavailable: bi("GitHub Pages 暂时没能开启，稍后重试或到仓库 Settings → Pages 检查。", "GitHub Pages could not be enabled yet; retry later or check Settings → Pages in the repository."),
  unsupported_capability: bi("当前主题不支持这个能力；先在浏览器工作台换到支持它的主题。", "The current theme does not support this capability; switch to a supporting theme in the browser Studio first."),
};

const AUTH_ERROR_EN: Record<string, string> = {
  auth_required: "Not signed in to GitHub. Run `node <server.mjs> login` (or `colophon-mcp login`) or set GITHUB_TOKEN.",
  auth_failed: "GitHub authentication failed. Run `node <server.mjs> login` (or `colophon-mcp login`) again and check your connection.",
  auth_config: "GitHub login is not configured correctly. Check the OAuth app and Device Flow settings.",
};

function success(data: unknown): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function issuesFromDetails(details: unknown): ReturnType<typeof publicIssue>[] | undefined {
  if (!details || typeof details !== "object" || Array.isArray(details)) return undefined;
  const raw = (details as { issues?: unknown }).issues;
  if (!Array.isArray(raw)) return undefined;
  const issues: Issue[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Partial<Issue>;
    if (
      (candidate.level === "error" || candidate.level === "warning") &&
      typeof candidate.path === "string" &&
      typeof candidate.code === "string" &&
      typeof candidate.message === "string"
    ) {
      issues.push({
        level: candidate.level,
        path: candidate.path,
        code: candidate.code,
        message: candidate.message,
        ...(typeof candidate.hint === "string" ? { hint: candidate.hint } : {}),
      });
    }
  }
  return issues.length > 0 ? issues.map(publicIssue) : undefined;
}

function failure(error: unknown, toolHint?: string): ToolResult {
  let payload: { code: string; message: string; hint?: string; issues?: ReturnType<typeof publicIssue>[] };
  if (error instanceof AuthError) {
    payload = { code: error.code, message: bi(error.message, AUTH_ERROR_EN[error.code] ?? "GitHub authentication failed."), hint: AUTH_HINT };
  } else if (error instanceof CoreError) {
    const hint = error.code === "commit_conflict" && toolHint ? toolHint : CORE_HINTS[error.code];
    payload = {
      code: error.code,
      message: error.message,
      ...(hint ? { hint } : {}),
      ...(error.code === "invalid_input" ? (() => {
        const issues = issuesFromDetails(error.details);
        return issues ? { issues } : {};
      })() : {}),
    };
  } else {
    // 不向客户端或日志输出堆栈、token 或第三方原始响应
    payload = { code: "internal", message: bi("Colophon MCP 内部错误，请重试或查看服务日志。", "Colophon MCP internal error. Retry or check the server log.") };
  }
  return { content: [{ type: "text", text: JSON.stringify({ error: payload }, null, 2) }], isError: true };
}

async function handle(fn: () => Promise<unknown>, toolHint?: string): Promise<ToolResult> {
  try {
    return success(await fn());
  } catch (error) {
    return failure(error, toolHint);
  }
}

const SITE_ARG = (() =>
  z
    .string()
    .optional()
    .describe(bi(
      "站点标识：仓库名（如 colophon-demo）、owner/repo 或站点 URL。当前账号只有一个站点时可省略。",
      "Site identifier: repository name (e.g. colophon-demo), owner/repo, or site URL. Optional when the account has only one site.",
    )))();

const TAG_ARG = z
  .string()
  .transform((value) => value.trim())
  .pipe(z.string().min(1).max(30));

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const STAGE_WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const EXTERNAL_WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true };

const INSTRUCTIONS = `Colophon lets everyone own a personal website backed by their own GitHub repository. Current version: ${SERVER_VERSION} Agent contract (MCP).
Workflow:
1. Use list_templates / get_site to read site content, theme capabilities and settings; get_site supports kind, kinds, kind+slug and full-text query filters. Never ask for or output a GitHub token.
1b. Tags are a post-only field in Colophon core (projects and notes have no core tags). Use rename_tag or delete_tag to stage tag changes across posts; both are staged only and still require preview_changes, validate, explicit user confirmation and publish(confirm=true).
2. Stage all content and media changes with upsert_post / upsert_project / upsert_note / upload_image / delete_content / update_profile / update_options (kept only in this MCP session, not written to GitHub yet). Use preview_changes to show deterministic before/after values and the exact content to be written; image entries show the planned /uploads path, bytes and SHA-256 (never dump base64), then run validate.
3. Show the user the complete preview and explicitly ask whether to publish. Only call publish with confirm=true after the user explicitly confirms.
4. After publish succeeds, call get_status to inspect GitHub Actions build progress; do not claim published/live until confirmed.
5. If the user does not confirm or asks to cancel, call discard_changes; never force push, and never edit theme files, workflows or .site.json directly.
6. Notes (小笺) have no tags, title, summary, description or cover; upsert_note accepts only date and Markdown body. Dates and slugs must be real and safe; slugs use lowercase ASCII letters, digits and hyphens only.
7. Upload images only with upload_image using name + base64 image data (png/jpg/gif/webp/avif, <= 5MB binary, no SVG). Never read arbitrary local paths or fetch remote URLs on the user's behalf; images are committed with publish in the same commit.
8. To delete content: first inspect and show the target with get_site, get explicit confirmation from the user, then call delete_content with confirm=true to stage it; inspect the staged deletion with preview_changes and run validate before asking for the final publish confirmation. Deletion is staged and only becomes final with publish(confirm=true); never delete a whole site. Git history still keeps deleted content.
9. Use set_theme to switch a site's theme only after showing the target theme name/capabilities and the content-preservation promise from list_templates/get_site and getting explicit user confirmation; pass confirm=true. It requires no staged changes and uses a fresh HEAD/expectedParentSha, so remote changes cause a conflict instead of overwriting content. Then use get_status.
10. Use create_site to create a new site (creates a public repository and enables Pages; confirm the repo name, theme and public visibility with the user first, then pass confirm=true).
11. History rollback/rollbackTo is intentionally not exposed through MCP; use the browser Studio. Never delete a whole site or edit theme source/workflows through MCP.
12. Posts and projects support per-entry translations (sibling files created automatically by upsert_post / upsert_project). To translate, read the entry with get_site, keep its Markdown structure intact (headings, links, images, video, code, math), translate only title, description and prose into the requested locale, then call upsert_post / upsert_project with slug plus translations: {"<locale>": {"title": "...", "description": "...", "body": "..."}}. Set lang for the primary language when missing. Shared metadata (published, tags, cover, order, start, end, link) always comes from the primary entry; never drop or rewrite images/media URLs. Use null for a locale to delete that translation. preview_changes lists each translation file separately; show the full preview and get explicit user confirmation before publish.

---
Colophon 让每个人用自己的 GitHub 仓库拥有个人网站。当前版本是 ${SERVER_VERSION} Agent 契约（MCP）。
工作流程：
1. 用 list_templates / get_site 读取站点内容、主题能力与设置；get_site 支持 kind、kinds、kind+slug 与全文 query 过滤。不要索要或输出 GitHub token。
1b. 标签在 Colophon core 中只属于文章（作品与小笺没有 core 标签）。用 rename_tag / delete_tag 跨文章暂存标签修改；它们同样只暂存，仍需 preview_changes、validate、用户明确确认与 publish(confirm=true)。
2. 所有内容与媒体修改先用 upsert_post / upsert_project / upsert_note / upload_image / delete_content / update_profile / update_options 暂存（只在当前 MCP 会话里，尚未写入 GitHub），再用 preview_changes 展示确定性字段前后值与将写入的完整内容；图片条目显示计划写入的 /uploads 路径、字节数与 SHA-256（不要打印 base64），然后运行 validate。
3. 把完整预览展示给用户，明确询问是否发布。只有用户明确确认后，才调用 publish 且 confirm=true。
4. publish 成功后调用 get_status 查看 GitHub Actions 构建进度；不要声称已发布/已上线直到确认。
5. 用户没有确认或要求取消时，调用 discard_changes；不要 force push，不直接改主题文件/工作流/.site.json。
6. 小笺（notes）没有 tags、标题、摘要、描述或封面；upsert_note 只接受 date 与 Markdown 正文。日期和 slug 必须真实安全；slug 只用英文小写、数字、连字符。
7. 图片只能用 upload_image 传 name 与 base64 图片数据（png/jpg/gif/webp/avif，二进制不超过 5MB，不支持 SVG）。不要替用户读取任意本地路径或抓取远程 URL；图片随 publish 在同一次提交写入。
8. 删除内容前先用 get_site 查看并展示目标，取得用户明确确认后再调用 delete_content 传 kind、slug 与 confirm=true 暂存删除；随后用 preview_changes 展示将删除的字段/内容并运行 validate，再询问最终发布确认。删除只在暂存中，最终由 publish(confirm=true) 提交；不要删除整站。Git 历史仍保留已删内容。
9. 换主题前先用 list_templates / get_site 向用户展示目标主题名称、能力与保留内容的承诺并取得明确确认，再调用 set_theme 且 confirm=true；要求当前没有暂存改动，并使用 fresh HEAD / expectedParentSha，远端有新提交时返回冲突、不覆盖内容。提交后调用 get_status。
10. 新建站点用 create_site（会创建公开仓库并开启 Pages；调用前先向用户确认仓库名、主题和公开可见，确认后传 confirm=true）。
11. 历史回退（rollback / rollbackTo）明确不通过 MCP 开放，请用浏览器工作台。不要通过 MCP 删除整站或改主题源码/工作流。
12. 文章和作品支持逐条多语言（译文由 upsert_post / upsert_project 自动写入同目录 <slug>.<locale>.md）。需要翻译时，先用 get_site 读取主条目，保留 Markdown 结构（标题层级、链接、图片、视频、代码、公式），只把 title、description 与正文翻译成目标语言，再调用 upsert_post / upsert_project 传 slug 与 translations: {"<locale>": {"title": "...", "description": "...", "body": "..."}}；主条目未声明语言时同时传 lang。published / tags / cover / order / start / end / link 等共享字段始终来自主条目；不得删改图片与媒体地址。某个语言传 null 可删除译文。preview_changes 会逐条列出译文文件，展示完整预览并取得用户明确确认后才能 publish。`;;

function buildGetGitHub(options: ColophonServerOptions): () => Promise<GitHub> {
  if (options.getGitHub) return options.getGitHub;
  return async () => {
    const auth = await resolveAuth();
    if (!auth) throw new AuthError("auth_required", "还没有登录 GitHub。");
    return makeGitHub(auth.token, fetch, auth.source);
  };
}

/** 创建 Colophon MCP server；测试时注入假 GitHub，生产默认按需读取登录 token。 */
const translationPatchSchema = z.object({
  title: z.string().optional().describe(bi("译文标题", "Translated title")),
  description: z.string().optional().describe(bi("译文摘要", "Translated summary")),
  body: z.string().optional().describe(bi("译文 Markdown 正文；保留标题层级、链接、图片、视频、代码与公式结构", "Translated Markdown body; keep headings, links, images, video, code and math structure")),
});

const translationsInputSchema = z
  .record(z.string(), translationPatchSchema.nullable())
  .optional()
  .describe(
    bi(
      "按语言代码提交译文补丁（如 {\"en\": {\"title\": \"...\", \"body\": \"...\"}}）；省略语言字段保留原译文，null 删除该译文；未提供字段从现有译文或主语言复制。",
      "Translation patches keyed by locale (e.g. {\"en\": {\"title\": \"...\", \"body\": \"...\"}}); omitted fields keep existing translation or copy the primary language; null removes that translation.",
    ),
  );

const primaryLangInputSchema = z
  .string()
  .optional()
  .describe(bi("主语言代码（如 zh_CN、en、ko）；传空字符串清除主语言声明", "Primary language code (e.g. zh_CN, en, ko); empty string clears it"));

export function createColophonServer(options: ColophonServerOptions = {}): McpServer {
  const config = options.config ?? loadConfig();
  const getGitHub = buildGetGitHub(options);
  const session = options.session ?? new AgentSession({ reportSiteCreated: options.reportSiteCreated ?? reportSiteCreated });
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { instructions: INSTRUCTIONS },
  );

  server.registerTool(
    "list_templates",
    {
      title: "List Colophon themes",
      description: bi(
        "列出可用的 Colophon 主题：id、名称、说明、演示地址、支持语言、路由、是否支持小笺、能力目录与选项摘要（key/type/默认值/requires）。只读；建站或换主题前先让用户选择主题。",
        "List available Colophon themes with id, name, description, demo URL, supported languages, routes, notes support, capability catalog and option summaries (key/type/default/requires). Read-only; ask the user to choose before creating or switching a site's theme.",
      ),
      inputSchema: {},
      annotations: { ...READ_ONLY, title: "List themes" },
    },
    async (_args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.listTemplates(gh, config, extra.signal);
      }),
  );

  server.registerTool(
    "create_site",
    {
      title: "Create a Colophon site",
      description: bi(
        "用选定的主题在用户 GitHub 账号下创建公开站点仓库、写入主题与 AGENTS.md 并开启 Pages。会真实创建仓库并触发构建；调用前必须向用户确认仓库名、主题与公开可见，并传 confirm=true。之后用 get_site 查看内容。",
        "Create a public site repository under the user's GitHub account using the selected theme, write the theme and AGENTS.md, and enable Pages. This really creates a repository and triggers a build; confirm the repo name, theme and public visibility with the user first, then pass confirm=true. Use get_site afterwards.",
      ),
      inputSchema: {
        theme: z.string().min(1).describe(bi("主题 id（来自 list_templates）", "Theme id (from list_templates)")),
        repo: z.string().min(1).max(100).describe(bi("新 GitHub 仓库名，如 my-site；用户名.github.io 会得到根域名站点", "New GitHub repository name, e.g. my-site; username.github.io gives the root site URL")),
        description: z.string().max(350).optional().describe(bi("GitHub 仓库描述（可选）", "GitHub repository description (optional)")),
        confirm: z.literal(true).describe(bi("只有用户明确确认仓库名、主题和公开可见后才传 true；否则不要调用本工具", "Pass true only after the user explicitly confirms repo name, theme and public visibility; otherwise do not call this tool")),
      },
      annotations: { ...EXTERNAL_WRITE, title: "Create site", destructiveHint: true },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.createSite(gh, config, args, extra.signal);
      }),
  );

  server.registerTool(
    "get_site",
    {
      title: "Read Colophon site",
      description: bi(
        "不传 site 时列出当前账号的 Colophon 站点；传 site 时读取该站点的资料、文章、作品、小笺、站点设置、主题可用选项与暂存改动。只读。默认包含正文与逐条译文（translations），include_content=false 只返回元数据（含 lang 与译文标题/摘要）。可用 kinds 过滤内容类型（只返回所选类型，其余为空数组），或用 kind + slug 只读取单条；query 在所选类型中对标题、slug、摘要、标签、正文与译文做不区分大小写的全文搜索（include_content=false 时仍搜索正文，但不返回正文），先过滤再分页且 total 为命中数；与 slug 同传时要求该条命中，否则返回 not_found。结果带 total 匹配总数。",
        "Without site, list Colophon sites in the signed-in account. With site, read that site's profile, posts, projects, notes, settings, available theme options and staged changes. Read-only. Includes bodies and per-entry translations by default; set include_content=false for metadata only (including lang and translation titles/summaries). Use kinds to keep only selected content kinds (other arrays are empty), or kind + slug to read one item; query performs a case-insensitive full-text search across title, slug, description, tags, body and translations within the selected kinds (body is searched even when include_content=false, but not returned), filters before pagination, and total counts matches; with slug the single item must match or not_found is returned. The response includes total matches.",
      ),
      inputSchema: {
        site: SITE_ARG,
        include_content: z.boolean().optional().describe(bi("是否包含正文，默认 true", "Include content bodies; default true")),
        kind: z
          .enum(["post", "project", "note"])
          .optional()
          .describe(bi("只看一种内容类型；与 slug 同传时只返回那一条", "Limit to one content kind; with slug, return only that item")),
        slug: z.string().optional().describe(bi("单条内容的 slug；必须同时传 kind", "Slug of one item; requires kind")),
        kinds: z
          .array(z.enum(["post", "project", "note"]))
          .optional()
          .describe(bi("按多个内容类型过滤，例如 [\"post\",\"note\"]；与 kind 不能同时传", "Filter by multiple kinds, e.g. [\"post\",\"note\"]; cannot be combined with kind")),
        query: z
          .string()
          .min(1)
          .max(200)
          .optional()
          .describe(bi("可选全文搜索（不区分大小写，1–200 字符）；搜索标题、slug、摘要、标签、正文与译文，在分页前过滤并计入 total", "Optional full-text query (case-insensitive, 1–200 chars); searches title, slug, description, tags, body and translations before pagination and counts matches in total")),
        limit: z.number().int().min(1).max(100).optional().describe(bi("返回内容条数上限，默认 50，最大 100", "Maximum number of content items to return; default 50, max 100")),
        offset: z.number().int().min(0).optional().describe(bi("跳过前面的内容条数，默认 0", "Number of content items to skip; default 0")),
      },
      annotations: { ...READ_ONLY, title: "Read site" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.getSite(gh, args.site, args.include_content ?? true, {
          ...(args.kind !== undefined ? { kind: args.kind } : {}),
          ...(args.slug !== undefined ? { slug: args.slug } : {}),
          ...(args.kinds !== undefined ? { kinds: args.kinds } : {}),
          ...(args.query !== undefined ? { query: args.query } : {}),
          ...(args.limit !== undefined ? { limit: args.limit } : {}),
          ...(args.offset !== undefined ? { offset: args.offset } : {}),
        }, extra.signal);
      }),
  );

  server.registerTool(
    "preview_changes",
    {
      title: "Preview staged changes",
      description: bi(
        "只读预览当前 MCP 会话暂存改动：逐项返回 kind / action（create / update / delete）/ slug / title / date（译文条目另带 locale）、字段前后值、将写入的完整文本内容与（如需）AGENTS.md 指南更新；图片条目只返回文件名、计划站内路径、字节数与 SHA-256，不返回 base64；按确定性顺序排列，并与 publish 实际提交内容一致。无暂存时返回空列表。不写 GitHub。展示给用户确认后才调用 publish。",
        "Read-only preview of staged changes in this MCP session: each entry has kind/action (create/update/delete), slug/title/date (translation entries also include locale), before/after field values, the exact text content that will be written, and any AGENTS.md guide update; image entries return only filename, planned site path, byte size and SHA-256, never base64; deterministic order and matches what publish commits. Returns an empty list when nothing is staged. Does not write GitHub. Show it to the user before asking to publish.",
      ),
      inputSchema: { site: SITE_ARG },
      annotations: { ...READ_ONLY, title: "Preview staged changes" },
    },
    async (args, extra) =>
      handle(async () => session.previewChanges(getGitHub, args.site, extra.signal)),
  );

  server.registerTool(
    "upsert_project",
    {
      title: "Stage a project",
      description: bi(
        "新建或更新一个作品（Markdown，支持正文与逐条多语言）。只暂存在当前 MCP 会话，不写 GitHub；把预览给用户并经 validate / 用户确认后再 publish。省略 slug 会新建并自动生成；已有 slug 只更新传入字段并保留其它字段与未知扩展字段。start / end 用 YYYY-MM 或 end=\"present\"；传空字符串可清除对应时间段。多语言：用 lang 声明主语言，用 translations 按语言提交译文（适合由 AI 代理翻译）；共享字段始终取主条目，传 null 删除该译文。",
        "Create or update a project entry (Markdown, with a full body and per-entry translations). Staged only in this MCP session, not written to GitHub; show the preview to the user, validate, and publish only after confirmation. Omit slug to create with a generated slug; an existing slug updates only supplied fields and keeps the rest plus unknown extension fields. start/end use YYYY-MM or end=\"present\"; pass an empty string to clear a period field. Translations: set lang for the primary language and pass translations keyed by locale (well suited for AI-agent translation); shared fields always come from the primary entry, and null deletes a translation.",
      ),
      inputSchema: {
        site: SITE_ARG,
        slug: z.string().optional().describe(bi("英文小写、数字、连字符的 slug；省略时新建作品", "Slug using lowercase ASCII letters, digits and hyphens; omit for a new project")),
        title: z.string().optional().describe(bi("作品标题（新建必填）", "Project title (required when creating)")),
        description: z.string().optional().describe(bi("作品简介", "Project description")),
        cover: z.string().optional().describe(bi("封面图：http(s) URL 或 / 开头站内路径", "Cover image: http(s) URL or site-relative path starting with /")),
        link: z.string().optional().describe(bi("项目链接：http(s)、mailto: 或 / 开头站内路径；留空可清除", "Project link: http(s), mailto: or / site-relative path; empty clears it")),
        order: z.number().optional().describe(bi("排序数字；升序显示；新建省略时排在现有作品之后", "Sort number; ascending; omitted new projects go after existing ones")),
        start: z.string().optional().describe(bi("开始月份 YYYY-MM（可选）；传空字符串清除", "Start month YYYY-MM (optional); empty string clears it")),
        end: z.string().optional().describe(bi("结束月份 YYYY-MM 或 present（表示至今）；传空字符串清除", "End month YYYY-MM or present; empty string clears it")),
        body: z.string().optional().describe(bi("Markdown 正文；更新时可省略以保留原文", "Markdown body; omit on update to keep the existing body")),
        lang: primaryLangInputSchema,
        translations: translationsInputSchema,
      },
      annotations: { ...STAGE_WRITE, title: "Stage project" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.upsertProject(gh, args as UpsertProjectInput, undefined, extra.signal);
      }),
  );

  server.registerTool(
    "upsert_note",
    {
      title: "Stage a note",
      description: bi(
        "新建或更新一条小笺（Markdown）。只暂存在当前 MCP 会话，不写 GitHub；把预览给用户并经 validate / 用户确认后再 publish。小笺只支持 date（YYYY-MM-DD）与 Markdown 正文，不支持 tags / 标题 / 摘要 / 描述 / 封面；传入这些字段会被拒绝。主题必须声明并启用 notes 能力，否则返回 unsupported_capability。省略 slug 会新建并用核心规则生成；已有 slug 只更新传入字段。",
        "Create or update a note (Markdown). Staged only in this MCP session, not written to GitHub; show the preview to the user, validate, and publish only after confirmation. Notes support only date (YYYY-MM-DD) and Markdown body; tags, title, summary, description and cover are unsupported and rejected. The current theme must enable the notes capability or unsupported_capability is returned. Omit slug to create one using core slug rules; an existing slug updates only supplied fields.",
      ),
      inputSchema: {
        site: SITE_ARG,
        slug: z.string().optional().describe(bi("英文小写、数字、连字符的 slug；省略时新建小笺", "Slug using lowercase ASCII letters, digits and hyphens; omit for a new note")),
        date: z.string().optional().describe(bi("日期 YYYY-MM-DD（真实日历日期）；新建默认本地今天", "Date YYYY-MM-DD (real calendar date); defaults to local today when creating")),
        body: z.string().optional().describe(bi("Markdown 正文（新建必填；更新时可省略）", "Markdown body (required when creating; may omit on update)")),
        tags: z.unknown().optional().describe(bi("不支持：小笺没有 tags；传入会被拒绝", "Not supported: notes have no tags; passing this is rejected")),
        title: z.unknown().optional().describe(bi("不支持：小笺没有标题；传入会被拒绝", "Not supported: notes have no title; passing this is rejected")),
        summary: z.unknown().optional().describe(bi("不支持：小笺没有摘要；传入会被拒绝", "Not supported: notes have no summary; passing this is rejected")),
        description: z.unknown().optional().describe(bi("不支持：小笺没有描述；传入会被拒绝", "Not supported: notes have no description; passing this is rejected")),
        cover: z.unknown().optional().describe(bi("不支持：小笺没有封面；传入会被拒绝", "Not supported: notes have no cover; passing this is rejected")),
      },
      annotations: { ...STAGE_WRITE, title: "Stage note" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.upsertNote(gh, args as UpsertNoteInput, undefined, extra.signal);
      }),
  );

  server.registerTool(
    "rename_tag",
    {
      title: "Stage a tag rename",
      description: bi(
        "把当前站点所有文章（posts）里的标签 from 改名为 to：只暂存，不改 GitHub。标签在 Colophon core 中只属于文章（作品与小笺没有 core 标签）；按去除首尾空白后的精确文本匹配，大小写敏感；from 与 to 长度 1–30 且不能相同；改名后自动去重并保留其余标签顺序，同时更新文章所有译文文件中的共享标签。返回受影响文章；用 preview_changes 展示逐篇字段变化并运行 validate，取得用户明确确认后再 publish(confirm=true) 原子提交。没有匹配时是 no-op，不创建暂存。",
        "Rename tag from to to across all posts of the current site: staged only, not written to GitHub. Tags are post-only in Colophon core (projects and notes have no core tags); matching is exact after trimming, case-sensitive; from and to must be 1–30 characters and different; duplicates are removed while preserving other tag order, and shared tags in translation files are updated too. Returns affected posts; show preview_changes diffs, run validate, and call publish(confirm=true) only after explicit user confirmation. No match is a no-op and creates no staged changes.",
      ),
      inputSchema: {
        site: SITE_ARG,
        from: TAG_ARG.describe(bi("要重命名的现有标签（去除首尾空白后精确匹配，大小写敏感）", "Existing tag to rename (exact match after trimming, case-sensitive)")),
        to: TAG_ARG.describe(bi("新标签（去除首尾空白后 1–30 字符，必须与 from 不同）", "New tag (1–30 chars after trimming, must differ from from)")),
      },
      annotations: { ...STAGE_WRITE, title: "Stage tag rename" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.renameTag(gh, args as RenameTagInput, extra.signal);
      }),
  );

  server.registerTool(
    "delete_tag",
    {
      title: "Stage a tag deletion",
      description: bi(
        "从当前站点所有文章（posts）暂存移除标签 tag：只暂存在当前 MCP 会话，不改 GitHub。标签在 Colophon core 中只属于文章（作品与小笺没有 core 标签）；按去除首尾空白后的精确文本匹配，大小写敏感，长度 1–30。调用前先用 get_site 展示受影响文章并取得用户明确确认，再传 confirm=true；随后用 preview_changes 查看逐篇变化并运行 validate，最后经 publish(confirm=true) 才真正提交。无匹配时是 no-op。",
        "Stage removal of tag from all posts of the current site: staged only in this MCP session, not written to GitHub. Tags are post-only in Colophon core (projects and notes have no core tags); matching is exact after trimming, case-sensitive, 1–30 characters. First show affected posts with get_site and get explicit user confirmation before passing confirm=true; then inspect per-post diffs with preview_changes, run validate, and commit only with publish(confirm=true). No match is a no-op.",
      ),
      inputSchema: {
        site: SITE_ARG,
        tag: TAG_ARG.describe(bi("要移除的标签（去除首尾空白后精确匹配，大小写敏感）", "Tag to remove (exact match after trimming, case-sensitive)")),
        confirm: z.literal(true).describe(bi("先展示受影响文章并取得用户明确确认后才传 true", "Show affected posts and get explicit user confirmation before passing true")),
      },
      annotations: { ...STAGE_WRITE, destructiveHint: true, idempotentHint: false, title: "Stage tag deletion" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.deleteTag(gh, args as DeleteTagInput, extra.signal);
      }),
  );

  server.registerTool(
    "upload_image",
    {
      title: "Stage an image",
      description: bi(
        "把一张 base64 图片暂存到当前 MCP 会话（不写 GitHub），最终随 publish(confirm=true) 与其它改动在同一次提交写入 public/uploads/。只支持 png / jpg / gif / webp / avif，二进制 ≤5MB，拒绝 SVG；校验真实文件魔数、重名自动加 -2/-3。返回可读文件名、站内路径、字节数和 SHA-256；不读取本地路径、不代抓远程 URL。先用 preview_changes 展示，再经用户确认发布。",
        "Stage one base64 image in this MCP session (not written to GitHub); publish(confirm=true) commits it with any other staged changes in one commit under public/uploads/. Supports only png / jpg / gif / webp / avif, <=5MB binary, rejects SVG, checks real magic bytes and deduplicates names with -2/-3. Returns a readable filename, site path, byte size and SHA-256; never reads local paths or fetches remote URLs. Show preview_changes, then publish after explicit confirmation.",
      ),
      inputSchema: {
        site: SITE_ARG,
        name: z.string().min(1).max(255).describe(bi("原文件名，含扩展名（如 photo.png）", "Original filename with extension (e.g. photo.png)")),
        base64: z.string().min(1).max(7_200_000).describe(bi("图片的 base64 数据（不要带 data: URL 前缀）；由客户端读取文件内容后传入", "Base64 image data (no data: URL prefix); the client reads the file and passes this value")),
        title: z.string().max(200).optional().describe(bi("可选的可读标题，用于生成上传文件名", "Optional readable title used for the uploaded filename")),
        date: z.string().optional().describe(bi("可选的本地日期 YYYY-MM-DD，用于上传文件名", "Optional local date YYYY-MM-DD used for the uploaded filename")),
      },
      annotations: { ...STAGE_WRITE, idempotentHint: false, title: "Stage image" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.uploadImage(gh, args as UploadImageInput, extra.signal);
      }),
  );

  server.registerTool(
    "delete_content",
    {
      title: "Stage content deletion",
      description: bi(
        "暂存删除一篇文章、作品或小笺（Markdown；删除文章/作品时也会一并删除它的所有译文）：只在当前 MCP 会话暂存，尚未修改 GitHub。先用 get_site 查看并展示目标、取得用户明确确认，再调用本工具传 confirm=true；随后用 preview_changes 展示将删除的字段/内容并运行 validate，最后经 publish(confirm=true) 才真正提交。不能删除整站、配置、主题源码、工作流或上传图片；Git 历史仍保留已删内容。历史回退仍只在浏览器工作台。",
        "Stage deletion of one post, project or note (Markdown; posts and projects also remove all their translations): staged only in this MCP session, not yet changed on GitHub. First inspect and show the target with get_site and get explicit user confirmation before calling this tool with confirm=true; then show the staged deletion and fields/content with preview_changes, run validate, and only commit with publish(confirm=true). Cannot delete a whole site, settings, theme source, workflows or uploaded images; Git history keeps deleted content. History rollback stays browser-only.",
      ),
      inputSchema: {
        site: SITE_ARG,
        kind: z.enum(["post", "project", "note"]).describe(bi("要删除的内容类型", "Content kind to delete")),
        slug: z.string().min(1).describe(bi("目标的 slug；必须存在于当前站点内容", "Target slug; must exist in the current site content")),
        confirm: z.literal(true).describe(bi("只有用户明确确认删除目标后才传 true；否则不要调用本工具", "Pass true only after the user explicitly confirms deleting the target; otherwise do not call this tool")),
      },
      annotations: { ...STAGE_WRITE, destructiveHint: true, idempotentHint: false, title: "Stage content deletion" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.deleteContent(gh, args as DeleteContentInput, extra.signal);
      }),
  );

  server.registerTool(
    "upsert_post",
    {
      title: "Stage a post",
      description: bi(
        "新建或更新一篇文章（Markdown，支持正文与逐条多语言）。只暂存在当前 MCP 会话，不写 GitHub；把预览给用户并经 validate / 用户确认后再 publish。省略 slug 会新建并自动生成；提供已存在 slug 时只更新传入字段，其余字段保留。多语言：用 lang 声明主语言，用 translations 按语言提交译文（适合由 AI 代理翻译）；共享字段始终取主条目，传 null 删除该译文。",
        "Create or update a Markdown post (with a full body and per-entry translations). Staged only in this MCP session, not written to GitHub; show the preview to the user, validate, and publish only after confirmation. Omit slug to create a new post with a generated slug; an existing slug updates only the supplied fields and keeps the rest. Translations: set lang for the primary language and pass translations keyed by locale (well suited for AI-agent translation); shared fields always come from the primary entry, and null deletes a translation.",
      ),
      inputSchema: {
        site: SITE_ARG,
        slug: z.string().optional().describe(bi("英文小写、数字、连字符的 slug；省略时新建文章", "Slug using lowercase ASCII letters, digits and hyphens; omit for a new post")),
        title: z.string().optional().describe(bi("标题（新建必填）", "Title (required when creating)")),
        published: z.string().optional().describe(bi("发布日期 YYYY-MM-DD；新建缺省为本地今天", "Publication date YYYY-MM-DD; defaults to local today when creating")),
        description: z.string().optional().describe(bi("列表摘要（建议 ≤200 字）", "List summary (recommended ≤200 characters)")),
        tags: z.array(z.string()).optional().describe(bi("标签数组；自动 trim / 去空 / 去重（建议 ≤10 个）", "Tag array; trimmed, emptied and deduplicated automatically (suggest ≤10)")),
        cover: z.string().optional().describe(bi("封面图：http(s) URL 或以 / 开头的站内路径", "Cover image: http(s) URL or site-relative path starting with /")),
        body: z.string().optional().describe(bi("Markdown 正文；更新时可省略以保留原文", "Markdown body; omit on update to keep the existing body")),
        lang: primaryLangInputSchema,
        translations: translationsInputSchema,
      },
      annotations: { ...STAGE_WRITE, title: "Stage post" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.upsertPost(gh, args as UpsertPostInput, undefined, extra.signal);
      }),
  );

  server.registerTool(
    "update_profile",
    {
      title: "Stage profile update",
      description: bi(
        "更新个人资料（姓名、简介、头像、邮箱、社交链接）。只暂存在当前 MCP 会话，不写 GitHub；只更新传入的字段，未传字段保留。social 传入时会整体替换社交数组。",
        "Update the profile (name, tagline, avatar, email, social links). Staged only in this MCP session, not written to GitHub; only supplied fields change and omitted fields are kept. Passing social replaces the whole social array.",
      ),
      inputSchema: z
        .object({
          site: SITE_ARG,
          name: z.string().optional(),
          tagline: z.string().optional(),
          avatar: z.string().optional().describe(bi("头像：http(s) URL 或 / 站内路径", "Avatar: http(s) URL or / site-relative path")),
          bio: z.string().optional(),
          email: z.string().optional(),
          social: z
            .array(z.object({ name: z.string(), url: z.string() }))
            .optional()
            .describe(bi("社交链接数组；微信条目的 url 填微信号纯文本", "Social links array; for WeChat entries put the WeChat ID text in url")),
        })
        .strict(),
      annotations: { ...STAGE_WRITE, title: "Stage profile" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.updateProfile(gh, args as UpdateProfileInput, extra.signal);
      }),
  );

  server.registerTool(
    "update_options",
    {
      title: "Stage site settings update",
      description: bi(
        "局部更新站点设置 / 主题选项 / 菜单 / 语言 / identity（写入 src/data/site.json 的逻辑规则由核心校验）。只暂存，不写 GitHub。支持点号键如 themeColorHue、features.rss；传 identity:null 或 menu:null 清空。改菜单时 menu 数组项为 {label,href}，href 必须在主题 routes 里。先用 get_site 查看可选主题选项与路由。",
        "Partially update site settings / theme options / menu / language / identity (core validates the src/data/site.json rules). Staged only, not written to GitHub. Supports keys such as themeColorHue and features.rss; pass identity:null or menu:null to clear them. Menu entries use {label,href}, and href must be in the theme's routes. Use get_site first to inspect available theme options and routes.",
      ),
      inputSchema: {
        site: SITE_ARG,
        patch: z.record(z.string(), z.unknown()).describe(bi("站点设置补丁对象，例如 {\"lang\":\"en\"} 或 {\"menu\":[{\"label\":\"文章\",\"href\":\"/posts/\"}]}", "Site settings patch object, e.g. {\"lang\":\"en\"} or {\"menu\":[{\"label\":\"Posts\",\"href\":\"/posts/\"}]}")),
      },
      annotations: { ...STAGE_WRITE, title: "Stage settings" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.updateOptions(gh, { site: args.site, patch: args.patch }, extra.signal);
      }),
  );

  server.registerTool(
    "set_theme",
    {
      title: "Switch site theme",
      description: bi(
        "切换站点主题（真实外部写入，创建一次 commit）。theme 必须是 list_templates 返回的 id；调用前先向用户展示目标主题名称、语言/能力与保留内容（文章、作品、小笺、资料、站点设置、about 与已上传图片）的承诺并取得明确确认，再传 confirm=true。要求当前 MCP 会话没有暂存改动；以 fresh HEAD / expectedParentSha 提交，仓库有新提交时失败且不覆盖内容；更新受管 AGENTS.md，不直接编辑主题源码或工作流。返回 commit SHA 与文件数，之后调用 get_status 查看构建。",
        "Switch the site theme (a real external write that creates one commit). theme must be an id returned by list_templates; before calling, show the user the target theme name, languages/capabilities and the promise to keep content (posts, projects, notes, profile, site settings, about and uploaded images), get explicit confirmation, then pass confirm=true. Requires no staged changes in this MCP session; commits with a fresh HEAD / expectedParentSha and fails without overwriting if the repository moved. Updates the managed AGENTS.md and never edits theme source or workflows directly. Returns the commit SHA and file count; call get_status afterwards.",
      ),
      inputSchema: {
        site: SITE_ARG,
        theme: z.string().min(1).describe(bi("目标主题 id，来自 list_templates（如 fuwari、firefly、gyoza、whono、constructa、starfolio、misthaven、zaggonaut、multiterm、cactus、sphere）", "Target theme id from list_templates (e.g. fuwari, firefly, gyoza, whono, constructa, starfolio, misthaven, zaggonaut, multiterm, cactus, sphere)")),
        confirm: z.literal(true).describe(bi("先展示目标主题并取得用户明确确认后才传 true；否则不要调用本工具", "Pass true only after showing the target theme and getting explicit user confirmation; otherwise do not call this tool")),
      },
      annotations: { ...EXTERNAL_WRITE, title: "Switch theme", destructiveHint: true },
    },
    async (args, extra) =>
      handle(
        async () => {
          const gh = await getGitHub();
          return session.setTheme(gh, config, args as SetThemeInput, extra.signal);
        },
        bi(
          "仓库在换主题前有新提交，主题没有切换，也不会覆盖新提交。请重新用 get_site 读取主题与内容后再试。",
          "The repository received new commits before the theme switch. The theme was not changed and the new commits were not overwritten. Re-read the site with get_site and try again.",
        ),
      ),
  );

  server.registerTool(
    "validate",
    {
      title: "Validate site",
      description: bi(
        "校验站点内容（含当前尚未发布的暂存改动）：返回 error / warning 数量与结构化问题（scope、slug、field、code、message、hint）。只读，不写 GitHub；发布前调用。",
        "Validate site content (including staged changes not yet published): returns error/warning counts and structured issues (scope, slug, field, code, message, hint). Read-only, does not write GitHub; call before publish.",
      ),
      inputSchema: { site: SITE_ARG },
      annotations: { ...READ_ONLY, title: "Validate site" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.validate(gh, args.site, extra.signal);
      }),
  );

  server.registerTool(
    "publish",
    {
      title: "Publish staged changes",
      description: bi(
        "把当前暂存改动写成一个 GitHub commit 并触发部署。仅在把改动摘要/正文预览给用户、并得到用户明确确认后才能调用；confirm 必须为 true。若不通过校验或仓库有新提交会失败并保留暂存。不要自动调用；发布后用 get_status 查看构建。",
        "Commit staged changes as one GitHub commit and trigger deployment. Call only after showing the change summary/body preview to the user and receiving explicit confirmation; confirm must be true. Validation failures or new remote commits fail while keeping the staged changes. Never call automatically; check the build with get_status after publishing.",
      ),
      inputSchema: {
        site: SITE_ARG,
        confirm: z.literal(true).describe(bi("只有用户明确确认后才传 true；否则不要调用本工具", "Pass true only after explicit user confirmation; otherwise do not call this tool")),
      },
      annotations: { ...EXTERNAL_WRITE, title: "Publish changes", destructiveHint: true },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.publish(gh, args.site, extra.signal);
      }),
  );

  server.registerTool(
    "get_status",
    {
      title: "Get build and publish status",
      description: bi(
        "查看站点最近一次 GitHub Actions 构建的阶段状态（准备 / 渲染 / 上线）、失败阶段和 Actions 链接；可传 commit_sha 查看某次发布。不写 GitHub。",
        "Read the latest GitHub Actions build stage status (prepare / render / deploy), failed stage and Actions link; pass commit_sha to inspect a specific publish. Does not write GitHub.",
      ),
      inputSchema: {
        site: SITE_ARG,
        commit_sha: z.string().optional().describe(bi("publish 返回的 commitSha；省略则看最新一次构建", "commitSha returned by publish; omit for the latest build")),
      },
      annotations: { ...READ_ONLY, title: "Build status" },
    },
    async (args, extra) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.getStatus(gh, args.site, args.commit_sha, extra.signal);
      }),
  );

  server.registerTool(
    "discard_changes",
    {
      title: "Discard staged changes",
      description: bi("放弃当前 MCP 会话里尚未发布的暂存改动（不修改 GitHub）。用户决定不发布或要重新读取仓库时调用。", "Discard unpublished staged changes in this MCP session (does not modify GitHub). Use when the user decides not to publish or wants to re-read the repository."),
      inputSchema: { site: SITE_ARG },
      annotations: { ...STAGE_WRITE, title: "Discard staged changes", destructiveHint: false },
    },
    async (args, extra) =>
      handle(async () => session.discardChanges(getGitHub, args.site, extra.signal)),
  );

  return server;
}
