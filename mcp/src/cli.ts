import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  AuthError,
  authFilePath,
  deviceFlowClientId,
  deviceFlowLogin,
  removeStoredToken,
  resolveAuth,
  verifyGitHubToken,
  writeStoredToken,
} from "./auth";
import { SERVER_VERSION } from "./config";
import { createColophonServer } from "./server";

export interface CliDeps {
  env?: NodeJS.ProcessEnv;
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

const USAGE = `Colophon MCP ${SERVER_VERSION}

用法（下面把 colophon-mcp 换成 node /path/to/server.mjs 也完全等价，单文件安装推荐这样用）：
  colophon-mcp                 在 stdio 上启动 MCP server（给 Claude Code / Cursor 等客户端）
  colophon-mcp serve           同上
  colophon-mcp login           用 GitHub Device Flow 登录（保存 token 到用户配置目录，权限 0600）
  colophon-mcp logout          删除本地登录 token
  colophon-mcp status          查看当前登录账号与 token 来源（绝不打印 token）

环境变量：
  GITHUB_TOKEN                 逃生舱 / CI：优先于本地登录文件，不再需要 Device Flow
  COLOPHON_CLIENT_ID           覆盖 OAuth App Client ID（默认使用 Colophon 公开的 Client ID）
  COLOPHON_MCP_AUTH_FILE       覆盖本地 token 文件路径
  COLOPHON_SKELETON_REPO       覆盖骨架仓（默认 GakkiLov3/colophon-template）
  COLOPHON_THEMES_REPO         覆盖主题仓（默认 GakkiLov3/colophon-themes）
  COLOPHON_NO_TELEMETRY        设为 1 时关闭 create_site 匿名建站计数上报

登录后 scopes 只需要 public_repo；token 用于访问 GitHub API（使用官方默认配置执行 create_site 时会发送到 colophonapp.pages.dev/api/site-created 核验匿名建站计数，不落盘、不打印）。`;

export async function runCli(argv: string[], deps: CliDeps = {}): Promise<number> {
  const env = deps.env ?? process.env;
  const out = deps.stdout ?? ((line: string) => process.stdout.write(`${line}\n`));
  const err = deps.stderr ?? ((line: string) => process.stderr.write(`${line}\n`));
  const [command, ...rest] = argv;

  if (command === "--help" || command === "-h" || command === "help") {
    out(USAGE);
    return 0;
  }
  if (command === "--version" || command === "-v") {
    out(SERVER_VERSION);
    return 0;
  }
  if (command && !["serve", "login", "logout", "status"].includes(command)) {
    err(`未知命令：${command}\n`);
    err(USAGE);
    return 2;
  }

  if (!command || command === "serve") {
    try {
      const server = createColophonServer();
      const transport = new StdioServerTransport();
      await server.connect(transport);
      return 0;
    } catch (error) {
      err(`Colophon MCP server 启动失败：${error instanceof Error ? error.message : "未知错误"}`);
      return 1;
    }
  }

  if (command === "login") {
    if (rest.length > 0) {
      err("login 不接受参数。\n");
      return 2;
    }
    try {
      if (env.GITHUB_TOKEN?.trim()) {
        err("注意：环境变量 GITHUB_TOKEN 已设置，MCP server 会优先使用它。");
      }
      const result = await deviceFlowLogin({
        clientId: deviceFlowClientId(env),
        ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
        ...(deps.sleep ? { sleep: deps.sleep } : {}),
        ...(deps.now ? { now: deps.now } : {}),
        onCode: ({ userCode, verificationUri, expiresIn }) => {
          out(`打开浏览器访问：${verificationUri}`);
          out(`输入一次性代码：${userCode}`);
          out(`代码约 ${Math.round(expiresIn / 60)} 分钟内有效；在 GitHub 页面确认授权后会自动继续。`);
        },
      });
      const scopeList = result.scope.split(/[\s,]+/).filter(Boolean);
      if (!scopeList.includes("public_repo") && !scopeList.includes("repo")) {
        throw new AuthError(
          "auth_config",
          `GitHub 返回的 scopes 是「${result.scope || "(空)"}」，缺少 public_repo，无法发布站点；请检查 OAuth App 权限后重新登录。`,
        );
      }
      const user = await verifyGitHubToken(result.accessToken, deps.fetchImpl);
      const file = authFilePath(env);
      await writeStoredToken(result.accessToken, { login: user.login }, file);
      out(`已登录为 @${user.login}。`);
      out(`凭据已保存到 ${file}（仅当前用户可读写）。`);
      return 0;
    } catch (error) {
      if (error instanceof AuthError) {
        err(`登录失败：${error.message}`);
        return 1;
      }
      err("登录失败：发生未知错误。");
      return 1;
    }
  }

  if (command === "logout") {
    if (rest.length > 0) {
      err("logout 不接受参数。\n");
      return 2;
    }
    try {
      const removed = await removeStoredToken(authFilePath(env));
      out(removed ? "已删除本地保存的 GitHub 登录。" : "本地没有保存登录。");
      if (env.GITHUB_TOKEN?.trim()) {
        out("提示：环境变量 GITHUB_TOKEN 仍然生效，MCP server 会继续使用它。");
      }
      return 0;
    } catch {
      err("删除本地登录失败，请检查配置目录权限。");
      return 1;
    }
  }

  // status
  if (rest.length > 0) {
    err("status 不接受参数。\n");
    return 2;
  }
  try {
    const auth = await resolveAuth(env);
    if (!auth) {
      out("未登录。请运行 colophon-mcp login，或设置 GITHUB_TOKEN。");
      return 1;
    }
    const user = await verifyGitHubToken(auth.token, deps.fetchImpl);
    out(`已登录为 @${user.login}（来源：${auth.source === "env" ? "GITHUB_TOKEN" : authFilePath(env)}）。`);
    return 0;
  } catch (error) {
    if (error instanceof AuthError) {
      err(error.message);
      return 1;
    }
    err("无法确认登录状态。");
    return 1;
  }
}
