import type { Change, RunInfo, RunStage } from "@colophon/core";

/**
 * 同浏览器多标签页协调：
 * - localStorage 里放一份带过期时间的编辑租约（同一站点同时只有一个标签页持有）
 * - BroadcastChannel 广播站点切换、草稿、发布状态、租约接管与远端更新
 * - storage 事件作为跨标签页兜底（并驱动心跳观测）
 */

export interface SiteRef {
  owner: string;
  repo: string;
}

export interface LeaseRecord {
  tabId: string;
  expiresAt: number;
  epoch: number;
}

export const LEASE_PREFIX = "colophon.lease.v1.";
export const LEASE_TTL_MS = 6000;
export const HEARTBEAT_MS = 2000;
export const CLAIM_SETTLE_MS = 80;
export const SYNC_CHANNEL = "colophon.studio.v1";
export const REMOTE_CHECK_THROTTLE_MS = 1200;

export type TabMessage =
  | { type: "site"; tabId: string; site: SiteRef | null }
  | { type: "pending"; tabId: string; site: SiteRef; changes: Change[]; baseSha: string | null }
  | {
      type: "publish";
      tabId: string;
      site: SiteRef;
      active: boolean;
      stage?: RunStage | null;
      run?: RunInfo | null;
    }
  | {
      type: "lease";
      tabId: string;
      site: SiteRef;
      action: "claim" | "takeover" | "release";
      lease?: LeaseRecord | null;
    }
  | { type: "remote"; tabId: string; site: SiteRef; headSha: string };

export function siteKey(owner: string, repo: string): string {
  return `${owner.toLowerCase()}/${repo.toLowerCase()}`;
}

export function sameSite(a: SiteRef | null | undefined, b: SiteRef | null | undefined): boolean {
  if (!a || !b) return false;
  return siteKey(a.owner, a.repo) === siteKey(b.owner, b.repo);
}

export function parseSiteKey(raw: string | null | undefined): SiteRef | null {
  if (!raw) return null;
  const slash = raw.indexOf("/");
  if (slash <= 0 || slash === raw.length - 1) return null;
  return { owner: raw.slice(0, slash), repo: raw.slice(slash + 1) };
}

export function leaseKey(owner: string, repo: string): string {
  return `${LEASE_PREFIX}${siteKey(owner, repo)}`;
}

export function isLeaseRecord(value: unknown): value is LeaseRecord {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as LeaseRecord).tabId === "string" &&
    typeof (value as LeaseRecord).expiresAt === "number" &&
    typeof (value as LeaseRecord).epoch === "number"
  );
}

// 存储被禁用或配额满时退回本标签页内存租约：不能因为写不进 localStorage 就把自己永久锁在 claiming 状态。
const memoryLeaseRaw = new Map<string, string>();
function leaseReadRaw(key: string): string | null {
  try {
    const stored = localStorage.getItem(key);
    if (stored !== null) {
      memoryLeaseRaw.delete(key);
      return stored;
    }
  } catch {
    // fall back to in-memory copy when storage is unreadable
  }
  return memoryLeaseRaw.get(key) ?? null;
}
function leaseWriteRaw(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
    memoryLeaseRaw.delete(key);
  } catch {
    memoryLeaseRaw.set(key, value);
  }
}
function leaseRemoveRaw(key: string): void {
  memoryLeaseRaw.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function readLease(owner: string, repo: string): LeaseRecord | null {
  try {
    const raw = leaseReadRaw(leaseKey(owner, repo));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isLeaseRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function leaseIsValid(lease: LeaseRecord | null, now = Date.now()): boolean {
  return !!lease && lease.expiresAt > now;
}

/** 当前有效租约占用人；没有或已过期返回 null */
export function activeLease(owner: string, repo: string, now = Date.now()): LeaseRecord | null {
  const lease = readLease(owner, repo);
  return leaseIsValid(lease, now) ? lease : null;
}

/**
 * 抢占租约：写入后等待一小段时间再回读校验，避免两个标签页同时写入都误以为自己成功。
 * 失败时返回 null，调用方进入 blocked 状态。
 */
export async function claimLease(
  owner: string,
  repo: string,
  tabId: string,
  options?: { force?: boolean; now?: () => number; settleMs?: number },
): Promise<LeaseRecord | null> {
  const now = options?.now ?? Date.now;
  const existing = readLease(owner, repo);
  if (!options?.force && existing && existing.tabId !== tabId && existing.expiresAt > now()) {
    return null;
  }
  const epoch = (existing?.epoch ?? 0) + 1;
  const record: LeaseRecord = { tabId, expiresAt: now() + LEASE_TTL_MS, epoch };
  const settleMs = options?.settleMs ?? CLAIM_SETTLE_MS;
  // 跨进程旧心跳可能在写入后极短窗口内把旧 epoch 写回；强制接管与正常抢占都复核并重写几次，
  // 确保最终落盘的租约属于本次申领（主动接管方必须赢；正常抢占遇到别人有效租约则让出）。
  for (let attempt = 0; attempt < 3; attempt += 1) {
    leaseWriteRaw(leaseKey(owner, repo), JSON.stringify(record));
    await delay(settleMs);
    const check = readLease(owner, repo);
    if (check && check.tabId === tabId && check.epoch === epoch && check.expiresAt > now()) {
      return record;
    }
    if (!options?.force && check && check.expiresAt > now() && check.tabId !== tabId) {
      return null;
    }
  }
  return null;
}

/** 续约：只有租约仍属于自己且 epoch 未变时才写入新的过期时间 */
export function renewLease(
  owner: string,
  repo: string,
  tabId: string,
  epoch: number,
  now = Date.now(),
): LeaseRecord | null {
  const current = readLease(owner, repo);
  if (!current || current.tabId !== tabId || current.epoch !== epoch) return null;
  const next: LeaseRecord = { ...current, expiresAt: now + LEASE_TTL_MS };
  leaseWriteRaw(leaseKey(owner, repo), JSON.stringify(next));
  const saved = readLease(owner, repo);
  return saved && saved.tabId === tabId && saved.epoch === epoch ? saved : null;
}

/** 释放：只删除属于自己的、同一 epoch 的租约，绝不误删接管者的租约 */
export function releaseLease(owner: string, repo: string, tabId: string, epoch: number): void {
  try {
    const current = readLease(owner, repo);
    if (!current || current.tabId !== tabId || current.epoch !== epoch) return;
    leaseRemoveRaw(leaseKey(owner, repo));
  } catch {
    // ignore
  }
}

export function openSyncChannel(onMessage: (message: TabMessage) => void): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL);
    channel.onmessage = (event: MessageEvent<TabMessage>) => {
      const message = event.data;
      if (message && typeof message === "object" && typeof message.type === "string") onMessage(message);
    };
    return channel;
  } catch {
    return null;
  }
}

export function postSyncMessage(channel: BroadcastChannel | null, message: TabMessage): void {
  if (!channel) return;
  try {
    channel.postMessage(message);
  } catch {
    // 页面卸载或通道关闭时忽略
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
