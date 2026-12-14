import type { Change } from "@colophon/core";

/**
 * 持久化尚未点击「发布」的待发布改动（B27）。
 * 按 owner/repo 隔离存储，刷新页面或中途上传图片不会丢失草稿。
 */

const PREFIX = "colophon.pending.v1.";

function key(owner: string, repo: string): string {
  return `${PREFIX}${owner}/${repo}`;
}

export function readPending(owner: string, repo: string): Change[] {
  try {
    const raw = localStorage.getItem(key(owner, repo));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Change =>
        !!item &&
        typeof item === "object" &&
        typeof (item as Change).path === "string" &&
        ((item as Change).content === null || typeof (item as Change).content === "string"),
    );
  } catch {
    return [];
  }
}

export function writePending(owner: string, repo: string, changes: Change[]): void {
  try {
    if (changes.length === 0) {
      localStorage.removeItem(key(owner, repo));
    } else {
      localStorage.setItem(key(owner, repo), JSON.stringify(changes));
    }
  } catch {
    // localStorage 不可用或配额满时仍保留内存态，不中断编辑
  }
}

export function clearPending(owner: string, repo: string): void {
  try {
    localStorage.removeItem(key(owner, repo));
  } catch {
    // ignore
  }
}

export function clearAllPending(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    for (const k of keys) localStorage.removeItem(k);
  } catch {
    // ignore
  }
}
