import type { IssueResult } from "./useApp";

export type IssueRequest = <T>(method: string, path: string, body?: unknown) => Promise<T>;

/**
 * 用户反馈：直接 POST 一条 issue 到主仓。
 * 不做标题搜索、不做去重、失败不自动重试，避免一次反馈产生多条 issue。
 */
export async function submitFeedbackIssue(
  request: IssueRequest,
  title: string,
  body: string,
): Promise<IssueResult> {
  try {
    const created = await request<{ html_url: string }>(
      "POST",
      "/repos/GakkiLov3/colophon/issues",
      { title, body },
    );
    return { ok: true, url: created.html_url, existed: false };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}
