export const SKELETON = { owner: "GakkiLov3", repo: "colophon-template" };
export const THEMES = { owner: "GakkiLov3", repo: "colophon-themes" };
export const DEFAULT_THEME = "fuwari";
export const SUGGESTED_REPO = "my-site";

export function userSiteRepo(login: string): string {
  return `${login}.github.io`;
}

/** 学生点「报告这个问题」时，issue 发到这个仓库（公开仓库，public_repo 够用） */
export const ISSUE_REPO = { owner: "GakkiLov3", repo: "colophon" };

/** 安全、隐私、账号与删站等敏感问题的私密报告入口 */
export const SECURITY_ADVISORIES_URL = `https://github.com/${ISSUE_REPO.owner}/${ISSUE_REPO.repo}/security/advisories/new`;
