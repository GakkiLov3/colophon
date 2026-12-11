export const TEMPLATE = { owner: "GakkiLov3", repo: "colophon-theme-fuwari" };
export const SUGGESTED_REPO = "my-site";

export function userSiteRepo(login: string): string {
  return `${login}.github.io`;
}
