import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CoreError, type GitHub, type Issue } from "@colophon/core";
import { z } from "zod";
import { AuthError, makeGitHub, resolveAuth } from "./auth";
import { loadConfig, SERVER_NAME, SERVER_VERSION, type McpConfig } from "./config";
import { AgentSession, publicIssue, type UpsertPostInput, type UpdateProfileInput } from "./session";

export interface ColophonServerOptions {
  getGitHub?: () => Promise<GitHub>;
  config?: McpConfig;
  session?: AgentSession;
}

type ToolResult = {
  content: { type: "text"; text: string }[];
  isError?: boolean;
};

const AUTH_HINT = "先在终端运行 `colophon-mcp login` 完成 GitHub Device Flow 登录，或在启动 MCP 时设置环境变量 GITHUB_TOKEN。";
const CORE_HINTS: Record<string, string> = {
  unauthorized: AUTH_HINT,
  forbidden: "当前 GitHub 授权不足；确认 MCP 登录申请了 public_repo，且该仓库属于当前登录账号。",
  commit_conflict: "仓库在暂存之后有新提交。暂存改动仍保留；调用 discard_changes 后重新用 get_site 读取内容再改。",
  rate_limited: "GitHub 限流了，等一分钟再试。",
  network: "连不上 GitHub，检查网络后重试。",
  not_found: "目标仓库或内容不存在；用 get_site 查看可用站点。",
  repo_exists: "仓库名已经被占用，换一个 repo 名称。",
  template_unavailable: "主题 / 骨架仓暂时不可用；用 list_templates 确认主题 id。",
  pages_unavailable: "GitHub Pages 暂时没能开启，稍后重试或到仓库 Settings → Pages 检查。",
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

function failure(error: unknown): ToolResult {
  let payload: { code: string; message: string; hint?: string; issues?: ReturnType<typeof publicIssue>[] };
  if (error instanceof AuthError) {
    payload = { code: error.code, message: error.message, hint: AUTH_HINT };
  } else if (error instanceof CoreError) {
    const hint = CORE_HINTS[error.code];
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
    payload = { code: "internal", message: "Colophon MCP 内部错误，请重试或查看服务日志。" };
  }
  return { content: [{ type: "text", text: JSON.stringify({ error: payload }, null, 2) }], isError: true };
}

async function handle(fn: () => Promise<unknown>): Promise<ToolResult> {
  try {
    return success(await fn());
  } catch (error) {
    return failure(error);
  }
}

const SITE_ARG = (() =>
  z
    .string()
    .optional()
    .describe("站点标识：仓库名（如 colophon-demo）、owner/repo 或站点 URL。当前账号只有一个站点时可省略。"))();

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const STAGE_WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const EXTERNAL_WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true };

const INSTRUCTIONS = `Colophon 让每个人用自己的 GitHub 仓库拥有个人网站。当前版本是 0.5 Agent 契约（MCP）。
工作流程：
1. 用 list_templates / get_site 读取站点内容、主题与设置；不要索要或输出 GitHub token。
2. 所有内容修改先用 upsert_post / update_profile / update_options 暂存（只在当前 MCP 会话里，尚未写入 GitHub），再用 validate 校验。
3. 把完整的改动摘要和正文/设置变更展示给用户，明确询问是否发布。只有用户明确确认后，才调用 publish 且 confirm=true。
4. publish 成功后调用 get_status 查看 GitHub Actions 构建进度；不要声称已发布/已上线直到确认。
5. 用户没有确认或要求取消时，调用 discard_changes；不要 force push，不改主题文件/工作流/.site.json。
6. 小笺（notes）没有 tags；文章、作品、小笺日期用真实 YYYY-MM-DD；slug 只用英文小写、数字、连字符。
7. 新建站点用 create_site（会创建公开仓库并开启 Pages，调用前先向用户确认仓库名、主题和公开可见）。`;

function buildGetGitHub(options: ColophonServerOptions): () => Promise<GitHub> {
  if (options.getGitHub) return options.getGitHub;
  return async () => {
    const auth = await resolveAuth();
    if (!auth) throw new AuthError("auth_required", "还没有登录 GitHub。");
    return makeGitHub(auth.token);
  };
}

/** 创建 Colophon MCP server；测试时注入假 GitHub，生产默认按需读取登录 token。 */
export function createColophonServer(options: ColophonServerOptions = {}): McpServer {
  const config = options.config ?? loadConfig();
  const getGitHub = buildGetGitHub(options);
  const session = options.session ?? new AgentSession();
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { instructions: INSTRUCTIONS },
  );

  server.registerTool(
    "list_templates",
    {
      title: "List Colophon themes",
      description: "列出可用的 Colophon 主题（id、名称、说明、演示地址）。只读；建站前先让用户选择主题。",
      inputSchema: {},
      annotations: { ...READ_ONLY, title: "List themes" },
    },
    async () =>
      handle(async () => {
        const gh = await getGitHub();
        return session.listTemplates(gh, config);
      }),
  );

  server.registerTool(
    "create_site",
    {
      title: "Create a Colophon site",
      description:
        "用选定的主题在用户 GitHub 账号下创建公开站点仓库、写入主题与 AGENTS.md 并开启 Pages。会真实创建仓库并触发构建；调用前必须向用户确认仓库名、主题与公开可见。之后用 get_site 查看内容。",
      inputSchema: {
        theme: z.string().min(1).describe("主题 id（来自 list_templates）"),
        repo: z.string().min(1).max(100).describe("新 GitHub 仓库名，如 my-site；用户名.github.io 会得到根域名站点"),
        description: z.string().max(350).optional().describe("GitHub 仓库描述（可选）"),
      },
      annotations: { ...EXTERNAL_WRITE, title: "Create site" },
    },
    async (args) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.createSite(gh, config, args);
      }),
  );

  server.registerTool(
    "get_site",
    {
      title: "Read Colophon site",
      description:
        "不传 site 时列出当前账号的 Colophon 站点；传 site 时读取该站点的资料、文章、作品、小笺、站点设置、主题可用选项与暂存改动。只读。默认包含正文，include_content=false 只看元数据。",
      inputSchema: {
        site: SITE_ARG,
        include_content: z.boolean().optional().describe("是否包含正文，默认 true"),
      },
      annotations: { ...READ_ONLY, title: "Read site" },
    },
    async (args) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.getSite(gh, args.site, args.include_content ?? true);
      }),
  );

  server.registerTool(
    "upsert_post",
    {
      title: "Stage a post",
      description:
        "新建或更新一篇文章（Markdown）。只暂存在当前 MCP 会话，不写 GitHub；把预览给用户并经 validate / 用户确认后再 publish。省略 slug 会新建并自动生成；提供已存在 slug 时只更新传入字段，其余字段保留。",
      inputSchema: {
        site: SITE_ARG,
        slug: z.string().optional().describe("英文小写、数字、连字符的 slug；省略时新建文章"),
        title: z.string().optional().describe("标题（新建必填）"),
        published: z.string().optional().describe("发布日期 YYYY-MM-DD；新建缺省为本地今天"),
        description: z.string().optional().describe("列表摘要（建议 ≤200 字）"),
        tags: z.array(z.string()).optional().describe("标签数组；自动 trim / 去空 / 去重（建议 ≤10 个）"),
        cover: z.string().optional().describe("封面图：http(s) URL 或以 / 开头的站内路径"),
        body: z.string().optional().describe("Markdown 正文；更新时可省略以保留原文"),
      },
      annotations: { ...STAGE_WRITE, title: "Stage post" },
    },
    async (args) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.upsertPost(gh, args as UpsertPostInput);
      }),
  );

  server.registerTool(
    "update_profile",
    {
      title: "Stage profile update",
      description:
        "更新个人资料（姓名、简介、头像、邮箱、社交链接）。只暂存在当前 MCP 会话，不写 GitHub；只更新传入的字段，未传字段保留。social 传入时会整体替换社交数组。",
      inputSchema: {
        site: SITE_ARG,
        name: z.string().optional(),
        tagline: z.string().optional(),
        avatar: z.string().optional().describe("头像：http(s) URL 或 / 站内路径"),
        bio: z.string().optional(),
        email: z.string().optional(),
        social: z
          .array(z.object({ name: z.string(), url: z.string() }))
          .optional()
          .describe("社交链接数组；微信条目的 url 填微信号纯文本"),
      },
      annotations: { ...STAGE_WRITE, title: "Stage profile" },
    },
    async (args) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.updateProfile(gh, args as UpdateProfileInput);
      }),
  );

  server.registerTool(
    "update_options",
    {
      title: "Stage site settings update",
      description:
        "局部更新站点设置 / 主题选项 / 菜单 / 语言 / identity（写入 src/data/site.json 的逻辑规则由核心校验）。只暂存，不写 GitHub。支持点号键如 themeColorHue、features.rss；传 identity:null 或 menu:null 清空。改菜单时 menu 数组项为 {label,href}，href 必须在主题 routes 里。先用 get_site 查看可选主题选项与路由。",
      inputSchema: {
        site: SITE_ARG,
        patch: z.record(z.string(), z.unknown()).describe("站点设置补丁对象，例如 {\"lang\":\"en\"} 或 {\"menu\":[{\"label\":\"文章\",\"href\":\"/posts/\"}]}"),
      },
      annotations: { ...STAGE_WRITE, title: "Stage settings" },
    },
    async (args) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.updateOptions(gh, { site: args.site, patch: args.patch });
      }),
  );

  server.registerTool(
    "validate",
    {
      title: "Validate site",
      description:
        "校验站点内容（含当前尚未发布的暂存改动）：返回 error / warning 数量与结构化问题（scope、slug、field、code、message、hint）。只读，不写 GitHub；发布前调用。",
      inputSchema: { site: SITE_ARG },
      annotations: { ...READ_ONLY, title: "Validate site" },
    },
    async (args) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.validate(gh, args.site);
      }),
  );

  server.registerTool(
    "publish",
    {
      title: "Publish staged changes",
      description:
        "把当前暂存改动写成一个 GitHub commit 并触发部署。仅在把改动摘要/正文预览给用户、并得到用户明确确认后才能调用；confirm 必须为 true。若不通过校验或仓库有新提交会失败并保留暂存。不要自动调用；发布后用 get_status 查看构建。",
      inputSchema: {
        site: SITE_ARG,
        confirm: z.literal(true).describe("只有用户明确确认后才传 true；否则不要调用本工具"),
      },
      annotations: { ...EXTERNAL_WRITE, title: "Publish changes", destructiveHint: true },
    },
    async (args) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.publish(gh, args.site);
      }),
  );

  server.registerTool(
    "get_status",
    {
      title: "Get build and publish status",
      description:
        "查看站点最近一次 GitHub Actions 构建的阶段状态（准备 / 渲染 / 上线）、失败阶段和 Actions 链接；可传 commit_sha 查看某次发布。不写 GitHub。",
      inputSchema: {
        site: SITE_ARG,
        commit_sha: z.string().optional().describe("publish 返回的 commitSha；省略则看最新一次构建"),
      },
      annotations: { ...READ_ONLY, title: "Build status" },
    },
    async (args) =>
      handle(async () => {
        const gh = await getGitHub();
        return session.getStatus(gh, args.site, args.commit_sha);
      }),
  );

  server.registerTool(
    "discard_changes",
    {
      title: "Discard staged changes",
      description: "放弃当前 MCP 会话里尚未发布的暂存改动（不修改 GitHub）。用户决定不发布或要重新读取仓库时调用。",
      inputSchema: { site: SITE_ARG },
      annotations: { ...STAGE_WRITE, title: "Discard staged changes", destructiveHint: false },
    },
    async (args) =>
      handle(async () => {
        if (!session.hasPending) return session.discardChanges(null, args.site);
        const gh = await getGitHub();
        return session.discardChanges(gh, args.site);
      }),
  );

  return server;
}
