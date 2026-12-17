/** 历史条目索引：history.state 自存一份；支持 Navigation API 时以浏览器的真实条目序号为准。 */
export const NAV_INDEX_KEY = "__colophonGuardIndex";

export interface NavigationLike {
  currentEntry?: { index?: unknown } | null;
}

function isHistoryIndex(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** 从任意 history.state 读取守卫索引；旧条目或畸形状态返回 null。 */
export function readGuardIndex(state: unknown): number | null {
  if (!state || typeof state !== "object" || Array.isArray(state)) return null;
  try {
    const value = (state as Record<string, unknown>)[NAV_INDEX_KEY];
    return isHistoryIndex(value) ? value : null;
  } catch {
    return null;
  }
}

/** 保留条目上其他状态的键，只写守卫索引；非普通对象状态按空对象处理。 */
export function withGuardIndex(state: unknown, index: number): Record<string, unknown> {
  const base =
    state && typeof state === "object" && !Array.isArray(state)
      ? (state as Record<string, unknown>)
      : {};
  return { ...base, [NAV_INDEX_KEY]: index };
}

/**
 * Navigation API 的 currentEntry.index 是当前文档在同一会话历史中的真实序号，
 * 能覆盖旧版本/清空 state 的条目缺失守卫索引的情况。不可用或值非法时返回 null。
 */
export function readNavigationApiIndex(nav: unknown): number | null {
  if (!nav || typeof nav !== "object") return null;
  try {
    const entry = (nav as NavigationLike).currentEntry;
    return isHistoryIndex(entry?.index) ? entry.index : null;
  } catch {
    return null;
  }
}

/** 优先使用 Navigation API 的真实序号，其次读条目自带的索引。 */
export function resolveIncomingIndex(state: unknown, navigationIndex: number | null): number | null {
  return isHistoryIndex(navigationIndex) ? navigationIndex : readGuardIndex(state);
}
