/**
 * 真实环境的冒烟测试：不需要启动 UI，直接对着 GitHub 跑一遍 core。
 *
 *   gh auth token | pnpm smoke                 # 只读：读站点、校验、看最近构建
 *   pnpm smoke -- --publish                    # 读写：改 profile → 发布 → 等构建 → 还原
 *
 * 默认目标是演示站 GakkiLov3/colophon-demo，可以用 --owner / --repo 换。
 * 写模式会真的产生两个 commit（改一次、还原一次），请不要指向学生的正式站点。
 */
import { execFileSync } from "node:child_process";
import {
  GitHub,
  connectSite,
  getSite,
  profileChange,
  publish,
  runStage,
  getRunJobs,
  validateManifest,
  validatePost,
  validateProfile,
  validateProject,
  waitForCommitRun,
} from "../src/index.ts";

const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(name);
const value = (name: string, fallback: string): string => {
  const index = argv.indexOf(name);
  return index >= 0 && argv[index + 1] ? argv[index + 1]! : fallback;
};

const owner = value("--owner", "GakkiLov3");
const repo = value("--repo", "colophon-demo");
const write = flag("--publish");

function token(): string {
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  try {
    return execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim();
  } catch {
    console.error("需要 GitHub token：export GH_TOKEN=... 或者先 `gh auth login`。");
    process.exit(1);
  }
}

const gh = new GitHub({ token: token() });
const user = await gh.user();
console.log(`\n登录身份：${user.login}`);

const site = await connectSite(gh, owner, repo);
console.log(`站点：${site.owner}/${site.repo}`);
console.log(`地址：${site.url}`);
console.log(`主题：${site.manifest.name} · ${site.manifest.build.packageManager} · Node ${site.manifest.build.node}`);
console.log(`内容：posts=${site.manifest.content.posts} projects=${site.manifest.content.projects}`);

const manifestIssues = validateManifest(site.manifest);
if (manifestIssues.length) console.log("manifest 问题：", manifestIssues);

const state = await getSite(gh, site);
console.log(`\n资料：${state.profile.name} · ${state.profile.tagline || "(没有 tagline)"}`);
console.log(`文章：${state.posts.length} 篇 ${state.posts.map((p) => p.slug).join(", ")}`);
console.log(`作品：${state.projects.length} 个 ${state.projects.map((p) => p.slug).join(", ")}`);

const issues = [
  ...state.posts.flatMap(validatePost),
  ...state.projects.flatMap(validateProject),
  ...validateProfile(state.profile),
];
console.log(`校验：${issues.length === 0 ? "全部通过" : `${issues.length} 条问题`}`);
for (const issue of issues) console.log(`  [${issue.level}] ${issue.path} — ${issue.message}`);

if (state.lastRun) {
  const jobs = await getRunJobs(gh, site.owner, site.repo, state.lastRun.id);
  console.log(
    `\n最近一次构建：#${state.lastRun.id} ${runStage(state.lastRun, jobs)} (${state.lastRun.conclusion ?? state.lastRun.status})`,
  );
  console.log(`  ${state.lastRun.url}`);
}

if (!write) {
  console.log("\n只读检查完成。要测完整发布链路：pnpm smoke -- --publish\n");
  process.exit(0);
}

// ---- 写入链路 ----
const original = state.profile;
const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
const updated = { ...original, tagline: `smoke test ${stamp}` };

console.log("\n发布中…");
const started = Date.now();
let published = false;
let buildFailed = false;
try {
  const result = await publish(gh, site, [profileChange(site.manifest, updated)]);
  if (!result) throw new Error("没有产生任何改动");
  published = true;
  console.log(`  commit ${result.commitSha.slice(0, 7)} · ${result.files} 个文件`);

  const watched = await waitForCommitRun(gh, {
    owner: site.owner,
    repo: site.repo,
    commitSha: result.commitSha,
    intervalMs: 3000,
    onUpdate: (run) => console.log(`  ${run.status} ${run.conclusion ?? ""} +${Math.round((Date.now() - started) / 1000)}s`),
  });
  console.log(`构建：${watched.run.conclusion} · ${Math.round((Date.now() - started) / 1000)} 秒`);
  if (watched.run.conclusion !== "success") {
    buildFailed = true;
    console.error("构建失败，保留现场，自己去 Actions 页面看：", watched.run.url);
  }
} finally {
  if (published) {
    const revert = await publish(gh, site, [profileChange(site.manifest, original)]);
    if (revert) {
      const back = await waitForCommitRun(gh, {
        owner: site.owner,
        repo: site.repo,
        commitSha: revert.commitSha,
        intervalMs: 3000,
      });
      console.log(`还原：${back.run.conclusion}\n`);
    }
  }
}
if (buildFailed) process.exitCode = 1;
