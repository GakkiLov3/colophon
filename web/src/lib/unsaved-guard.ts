export type SaveResult = boolean | Promise<boolean>;
export type LeaveDecision = "allow" | "ask" | "ignore";

export interface PendingLeave {
  id: number;
  from: string;
  to: string;
  /** 非路由导航的确认动作（切站 / 新建 / 退出登录）；存在时结果由 run 执行 */
  run?: () => void;
}

export interface UnsavedGuardSnapshot {
  pending: PendingLeave | null;
  saving: boolean;
  /** 当前表单是否提供“保存并离开”；只有未保存的主题选择时为 false */
  canSave: boolean;
  /** 主题切换 / 部署进行中：只允许留在当前页，不提供放弃或保存并离开 */
  locked: boolean;
  /** 当前表单的离开提示文案（用于主题待保存选择等场景） */
  message: string;
}

interface ActiveGuard {
  owner: symbol | null;
  dirty: boolean;
  message: string;
  save: (() => SaveResult) | null;
  locked: boolean;
}

export type SaveLeaveResult =
  | { outcome: "navigate"; to: string; run?: () => void }
  | { outcome: "stay" }
  | { outcome: "busy" };

/**
 * 纯状态机：未保存表单、待处理导航与保存结果。
 * 不碰 DOM，方便单元测试；DOM 事件在 useUnsavedGuard 中接线。
 */
export class UnsavedGuardStore {
  private active: ActiveGuard = { owner: null, dirty: false, message: "", save: null, locked: false };
  private pending: PendingLeave | null = null;
  private saving = false;
  private nextId = 1;
  private listeners = new Set<() => void>();
  private snapshot: UnsavedGuardSnapshot = { pending: null, saving: false, canSave: false, locked: false, message: "" };

  getSnapshot = (): UnsavedGuardSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    this.snapshot = {
      pending: this.pending ? { ...this.pending } : null,
      saving: this.saving,
      canSave: Boolean(this.active.save) && this.active.dirty && !this.active.locked,
      locked: this.active.locked,
      message: this.active.message,
    };
    for (const listener of [...this.listeners]) listener();
  }

  get isDirty(): boolean {
    return this.active.dirty;
  }

  /** 有任何未保存表单、待确认离开或正在保存时，DOM 路由守卫都必须拦截。 */
  get isBlocking(): boolean {
    return this.active.dirty || this.pending !== null || this.saving;
  }

  get message(): string {
    return this.active.message;
  }

  setActive(
    owner: symbol,
    dirty: boolean,
    message: string,
    save: (() => SaveResult) | null,
    locked = false,
  ): void {
    if (dirty) {
      this.active = { owner, dirty: true, message, save, locked };
      this.emit();
      return;
    }
    if (this.active.owner !== owner) return;
    if (this.pending && this.saving) {
      // 保存并离开进行中：React 的 dirty=false 不能提前拆掉 pending/owner，
      // 等 saveAndLeave 结果决定导航或停留。
      this.active = { ...this.active, dirty: false };
      return;
    }
    const hadPending = this.pending !== null;
    this.active = { owner: null, dirty: false, message: "", save: null, locked: false };
    if (hadPending) {
      // 页面自身保存先完成：表单已干净，待确认离开对话框应自动收起。
      this.pending = null;
      this.saving = false;
      this.emit();
    }
  }

  clearOwner(owner: symbol): void {
    if (this.active.owner !== owner) return;
    this.active = { owner: null, dirty: false, message: "", save: null, locked: false };
    if (this.pending) {
      this.pending = null;
      this.saving = false;
      this.emit();
    }
  }

  /** 保存成功后解除守卫，不取消调用方随后要完成的导航。 */
  dismiss(): void {
    if (!this.active.dirty) return;
    this.active = { ...this.active, dirty: false };
  }

  requestLeave(from: string, to: string, run?: () => void): LeaveDecision {
    if (!this.isBlocking) return "allow";
    if (!this.active.dirty || from === to || this.pending) return "ignore";
    this.pending = run ? { id: this.nextId++, from, to, run } : { id: this.nextId++, from, to };
    this.saving = false;
    this.emit();
    return "ask";
  }

  cancel(): boolean {
    if (!this.pending || this.saving) return false;
    this.pending = null;
    this.emit();
    return true;
  }

  discardAndLeave(): { outcome: "navigate"; to: string; run?: () => void } | { outcome: "stay" } {
    const pending = this.pending;
    if (!pending || this.saving || this.active.locked) return { outcome: "stay" };
    this.pending = null;
    this.saving = false;
    this.active = { owner: null, dirty: false, message: "", save: null, locked: false };
    this.emit();
    return pending.run ? { outcome: "navigate", to: pending.to, run: pending.run } : { outcome: "navigate", to: pending.to };
  }

  async saveAndLeave(): Promise<SaveLeaveResult> {
    const pending = this.pending;
    if (!pending || this.saving) return { outcome: "busy" };
    if (this.active.locked) return { outcome: "stay" };
    this.saving = true;
    this.emit();
    let ok = false;
    try {
      const save = this.active.save;
      ok = save ? Boolean(await save()) : false;
    } catch {
      ok = false;
    }
    if (!ok || this.pending !== pending) {
      if (this.pending === pending) {
        this.pending = null;
        this.saving = false;
        if (!this.active.dirty) {
          this.active = { owner: null, dirty: false, message: "", save: null, locked: false };
        }
        this.emit();
      }
      return { outcome: "stay" };
    }
    this.pending = null;
    this.saving = false;
    this.active = { owner: null, dirty: false, message: "", save: null, locked: false };
    this.emit();
    return pending.run ? { outcome: "navigate", to: pending.to, run: pending.run } : { outcome: "navigate", to: pending.to };
  }
}

export const unsavedGuard = new UnsavedGuardStore();

/** 需要离开当前表单的上下文操作（切换站点 / 新建站点 / 退出登录）：有未保存内容时走同一确认框。 */
export function runGuardedAction(key: string, action: () => void): void {
  const from = typeof location !== "undefined" ? location.hash || "#/" : "#/";
  const decision = unsavedGuard.requestLeave(from, `action:${key}`, action);
  if (decision === "allow") action();
}
