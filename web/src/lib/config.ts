export const SKELETON = { owner: "GakkiLov3", repo: "colophon-template" };
export const THEMES = { owner: "GakkiLov3", repo: "colophon-themes" };
export const DEFAULT_THEME = "fuwari";
export const SUGGESTED_REPO = "my-site";

export function userSiteRepo(login: string): string {
  return `${login}.github.io`;
}
