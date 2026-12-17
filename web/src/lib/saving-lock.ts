/** 保存并离开期间锁背景与保存结束后恢复焦点的纯决策，便于单测和 DOM 层复用。 */

export interface SaveLockCandidate {
  classList: { contains(token: string): boolean };
}

/** .app 的直接子元素中，冲突确认框必须保持可交互，不进入 inert 列表。 */
export function selectSavingLockTargets<T extends SaveLockCandidate>(children: Iterable<T>): T[] {
  const targets: T[] = [];
  for (const child of children) {
    if (!child.classList.contains("conflict-backdrop")) targets.push(child);
  }
  return targets;
}

export type FocusRestoreDecision = "wait" | "restore" | "skip";

/**
 * 保存结束（失败/成功/冲突）后的焦点处理：
 * - 冲突弹窗还在：等它关闭后再决定，不能抢焦点
 * - 当前焦点已经不在 body（例如冲突处理后页面已设置焦点）：不抢
 * - 否则把焦点恢复到保存前的触发元素或主内容区
 */
export function decideFocusRestore(conflictDialogOpen: boolean, activeIsBody: boolean): FocusRestoreDecision {
  if (conflictDialogOpen) return "wait";
  return activeIsBody ? "restore" : "skip";
}
