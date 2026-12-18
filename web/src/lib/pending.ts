import type { Change } from "@colophon/core";

/**
 * 持久化尚未点击「发布」的待发布改动（B27）。
 * 按 owner/repo 隔离存储，刷新页面或中途上传图片不会丢失草稿。
 * 0.3.8 起同时记录草稿基于的 HEAD（base SHA），用于跨设备冲突检测与跨标签页同步。
 */

const PREFIX = "colophon.pending.v1.";
const BASE_PREFIX = "colophon.pendingBase.v1.";

export function pendingKey(owner: string, repo: string): string {
  return `${PREFIX}${owner}/${repo}`;
}

export function pendingBaseKey(owner: string, repo: string): string {
  return `${BASE_PREFIX}${owner}/${repo}`;
}

export function readPending(owner: string, repo: string): Change[] {
  try {
    const raw = localStorage.getItem(pendingKey(owner, repo));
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

export function readPendingBase(owner: string, repo: string): string | null {
  try {
    const raw = localStorage.getItem(pendingBaseKey(owner, repo));
    return raw && /^[0-9a-f]{7,64}$/i.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writePendingBase(owner: string, repo: string, baseSha: string | null): void {
  try {
    if (!baseSha) localStorage.removeItem(pendingBaseKey(owner, repo));
    else localStorage.setItem(pendingBaseKey(owner, repo), baseSha);
  } catch {
    // ignore
  }
}

export function writePending(owner: string, repo: string, changes: Change[]): boolean {
  try {
    if (changes.length === 0) {
      localStorage.removeItem(pendingKey(owner, repo));
      localStorage.removeItem(pendingBaseKey(owner, repo));
    } else {
      localStorage.setItem(pendingKey(owner, repo), JSON.stringify(changes));
    }
    return true;
  } catch {
    // localStorage 不可用或配额满时仍保留内存态，不中断编辑；调用方不能据此把旧存储当最新状态。
    return false;
  }
}

export function clearPending(owner: string, repo: string): void {
  try {
    localStorage.removeItem(pendingKey(owner, repo));
    localStorage.removeItem(pendingBaseKey(owner, repo));
  } catch {
    // ignore
  }
}

export function clearAllPending(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(PREFIX) || k.startsWith(BASE_PREFIX))) keys.push(k);
    }
    for (const k of keys) localStorage.removeItem(k);
  } catch {
    // ignore
  }
}

export interface PendingSnapshot<T extends Change = Change> {
  changes: T[];
  baseSha: string | null;
}

/** Storage can be stale after a quota failure; while this tab owns the active lease, memory is authoritative. */
export function pendingSourceFollowsMemory(phaseReady: boolean, ownsLease: boolean, fromStorage = false): boolean {
  return phaseReady && ownsLease && !fromStorage;
}

export function choosePendingSnapshot<T extends Change>(options: {
  fromMemory: boolean;
  memory: PendingSnapshot<T>;
  storage: PendingSnapshot<T>;
}): PendingSnapshot<T> {
  return options.fromMemory ? options.memory : options.storage;
}

/** Base SHA selection mirrors draft ownership: a lease owner prefers its in-memory base over possibly stale storage. */
export function selectPendingBaseForDraft(
  memoryBase: string | null,
  storageBase: string | null,
  ownsLease: boolean,
): string | null {
  return ownsLease ? memoryBase ?? storageBase : storageBase ?? memoryBase;
}
