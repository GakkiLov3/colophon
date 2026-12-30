export const STAR_REPO = { owner: "GakkiLov3", repo: "colophon" } as const;
export const STAR_API_PATH = `/user/starred/${STAR_REPO.owner}/${STAR_REPO.repo}`;
export const STAR_REPO_URL = `https://github.com/${STAR_REPO.owner}/${STAR_REPO.repo}`;

export type StarRequest = <T>(method: string, path: string, body?: unknown) => Promise<T>;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** 按 GitHub 账号记忆「已点过 Star」，换站点/切路由不反复骚扰同一个人。 */
export function starStorageKey(login: string): string {
  return `colophon.star.done.${login}`;
}

export function readStarDone(login: string, storage?: StorageLike | null): boolean {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store || !login) return false;
  try {
    return store.getItem(starStorageKey(login)) === "1";
  } catch {
    return false;
  }
}

export function writeStarDone(login: string, storage?: StorageLike | null): void {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store || !login) return;
  try {
    store.setItem(starStorageKey(login), "1");
  } catch {
    // 存储不可用时只影响本次会话提示，不阻断功能。
  }
}

function statusOf(error: unknown): number | undefined {
  if (error && typeof error === "object" && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") return status;
  }
  return undefined;
}

/** 查询当前 GitHub 账号是否已给主仓点过 Star；查询失败返回 null（不阻塞展示入口）。 */
export async function fetchStarred(request: StarRequest): Promise<boolean | null> {
  try {
    await request<undefined>("GET", STAR_API_PATH);
    return true;
  } catch (error) {
    if (statusOf(error) === 404) return false;
    return null;
  }
}

/** 给主仓点 Star。只做一次 PUT，绝不调用取消 star，失败不自动重试。 */
export async function putStar(request: StarRequest): Promise<{ ok: boolean }> {
  try {
    await request<undefined>("PUT", STAR_API_PATH);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
