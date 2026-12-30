export interface PreviewRun {
  id: number;
  status: string;
  conclusion?: string | null;
}

/**
 * 给预览 iframe 加一次性查询参数，绕过浏览器缓存强制重新请求。
 * 不改写站点原始 URL 的路径，子路径站点也适用。
 */
export function previewSrc(url: string, nonce: number): string {
  if (!nonce) return url;
  try {
    const target = new URL(url);
    target.searchParams.set("colophon_preview", String(nonce));
    return target.toString();
  } catch {
    return url;
  }
}

export function previewRunKey(run: PreviewRun | null | undefined): string | null {
  return run ? `${run.id}:${run.status}:${run.conclusion ?? ""}` : null;
}

/**
 * 发布从进行中变为成功（或换成新的成功 run）时自动刷新一次预览；
 * 首次挂载只记录当前状态，避免页面打开时 iframe 连续加载两次。
 */
export function shouldRefreshPreview(
  previousKey: string | null | undefined,
  nextKey: string | null,
  run: PreviewRun | null | undefined,
): boolean {
  if (previousKey === undefined || previousKey === nextKey) return false;
  return Boolean(run && run.status === "completed" && run.conclusion === "success");
}
