import { AGENTS_GUIDE_END, AGENTS_GUIDE_PATH, AGENTS_GUIDE_START, renderAgentsGuide } from "./agents-guide";
import { validateIdentityAndMenu, validateOptions } from "./options";
import { isValidSlug, notesEnabled, profilePath } from "./content";
import { CoreError } from "./errors";
import type { GitHub } from "./github";
import { commitChangesDetailed, type CommitResult, type FileChange } from "./publish";
import type { Change, Issue, Site, SiteState } from "./types";
import { validateNote, validatePost, validateProfile, validateProject } from "./validate";

export const AGENT_OPTIONS_PATH = "src/data/site.json";

/** 校验站点整份内容（工作台与 MCP 共用同一套规则）。 */
export function validateSiteState(
  state: Pick<SiteState, "site" | "profile" | "posts" | "projects" | "notes" | "options" | "broken">,
): Issue[] {
  const issues: Issue[] = [];
  issues.push(...validateProfile(state.profile));
  for (const post of state.posts) issues.push(...validatePost(post));
  for (const project of state.projects) issues.push(...validateProject(project));
  if (notesEnabled(state.site.manifest)) {
    for (const note of state.notes) issues.push(...validateNote(note));
  }
  for (const item of state.broken ?? []) {
    issues.push({
      level: "error",
      path: item.path,
      code: "broken_content",
      message: `这个内容文件解析失败：${item.reason}`,
      hint: "修正 frontmatter 再保存。",
    });
  }
  issues.push(...validateOptions(state.options, state.site.manifest));
  issues.push(...validateIdentityAndMenu(state.options, state.site.manifest));
  return issues;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function trimSlash(value: string): string {
  return value.replace(/^\/+|\/+$/g, "");
}

function assertMarkdownIn(change: Change, dir: string, label: string): boolean {
  const prefix = `${trimSlash(dir)}/`;
  if (!change.path.startsWith(prefix) || !change.path.endsWith(".md")) return false;
  const rest = change.path.slice(prefix.length, -3);
  if (!rest || rest.includes("/") || !isValidSlug(rest)) {
    throw new CoreError("invalid_input", `${label}的文件名必须是不含目录的合法 slug。`);
  }
  return true;
}

/**
 * MCP / agent 的唯一提交入口：只允许内容文件与站点设置，一次提交，带父提交校验。
 * 不碰主题代码、工作流或任意仓库路径。
 */
export async function commitAgentChanges(
  gh: GitHub,
  site: Site,
  changes: Change[],
  options: { expectedParentSha?: string } = {},
): Promise<CommitResult> {
  if (changes.length === 0) throw new CoreError("invalid_input", "没有待发布的改动。");
  const seen = new Set<string>();
  const { manifest } = site;
  const profile = trimSlash(profilePath(manifest));
  const notesDir = notesEnabled(manifest) && manifest.content.notes ? trimSlash(manifest.content.notes) : null;
  const kinds = new Set<string>();
  const files: FileChange[] = [];

  for (const change of changes) {
    const path = change.path;
    if (
      !path ||
      path.startsWith("/") ||
      path.includes("..") ||
      path.includes("\\") ||
      seen.has(path)
    ) {
      throw new CoreError("invalid_input", "待发布改动里有不合法或重复的文件。");
    }
    seen.add(path);
    if (change.content === null || typeof change.content !== "string") {
      throw new CoreError("invalid_input", "Agent 只能新增或修改内容，不能删除文件。");
    }

    if (path === AGENTS_GUIDE_PATH) {
      const block = renderAgentsGuide(site);
      const start = change.content.indexOf(AGENTS_GUIDE_START);
      const end = change.content.indexOf(AGENTS_GUIDE_END);
      const unique =
        change.content.split(AGENTS_GUIDE_START).length === 2 &&
        change.content.split(AGENTS_GUIDE_END).length === 2 &&
        start >= 0 &&
        end > start &&
        change.content.slice(start, end + AGENTS_GUIDE_END.length) === block;
      if (!unique) {
        throw new CoreError("invalid_input", "AGENTS.md 只能通过 Colophon 管理的指南块更新。");
      }
      kinds.add("agent guide");
    } else if (path === AGENT_OPTIONS_PATH) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(change.content);
      } catch {
        throw new CoreError("invalid_input", "站点设置不是合法的 JSON。");
      }
      if (!isPlainObject(parsed)) throw new CoreError("invalid_input", "站点设置格式不对。");
      kinds.add("site settings");
    } else if (path === profile) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(change.content);
      } catch {
        throw new CoreError("invalid_input", "个人资料不是合法的 JSON。");
      }
      if (!isPlainObject(parsed)) throw new CoreError("invalid_input", "个人资料格式不对。");
      kinds.add("profile");
    } else if (assertMarkdownIn(change, manifest.content.posts, "文章")) {
      kinds.add("posts");
    } else if (assertMarkdownIn(change, manifest.content.projects, "作品")) {
      kinds.add("projects");
    } else if (notesDir && assertMarkdownIn(change, notesDir, "小笺")) {
      kinds.add("notes");
    } else {
      throw new CoreError("invalid_input", "Agent 只能修改 Colophon 内容文件或站点设置。");
    }
    files.push({ path, content: change.content });
  }

  const parts = [...kinds];
  const message = `colophon: agent update ${parts.join(", ")} (${files.length} ${files.length === 1 ? "file" : "files"})`;
  return commitChangesDetailed(gh, { owner: site.owner, repo: site.repo, branch: site.branch }, files, message, {
    ...(options.expectedParentSha ? { expectedParentSha: options.expectedParentSha } : {}),
    conflictMessage: "仓库刚才有新提交，这次 Agent 改动没有提交。请重新读取站点内容后再试。",
  });
}
