import type { ThemeCapabilityInfo, ThemeInfo } from "@colophon/core";

export type { ThemeCapabilityInfo, ThemeInfo } from "@colophon/core";

export type PickerLocale = "zh" | "en";

function capabilityText(item: ThemeCapabilityInfo, locale: PickerLocale): string {
  return locale === "en" ? item.labelEn : item.label;
}

/** 主题在搜索/详情中展示的本地化能力名称（含中英双语与 key，便于输入搜索）。 */
export function pickerThemeSearchText(
  theme: ThemeInfo,
  capabilities: ThemeCapabilityInfo[],
  locale: PickerLocale,
): string {
  const keys = theme.capabilities ?? [];
  const capabilityWords = capabilities
    .filter((item) => keys.includes(item.key))
    .flatMap((item) => [item.key, item.label, item.labelEn]);
  return [
    theme.id,
    theme.name,
    theme.role ?? "",
    theme.roleEn ?? "",
    theme.description ?? "",
    theme.descriptionEn ?? "",
    ...keys,
    ...capabilityWords,
    ...(locale === "en" ? [theme.roleEn ?? ""] : [theme.role ?? ""]),
  ].join(" ").toLowerCase();
}

export interface PickerFilter {
  query: string;
  /** 额外能力 key；null 表示全部主题 */
  capabilityKey: string | null;
}

/** 可搜索、可按额外能力筛选的主题列表；筛选不改主题顺序，也不触发任何网络/部署。 */
export function filterPickerThemes(
  themes: ThemeInfo[],
  capabilities: ThemeCapabilityInfo[],
  filter: PickerFilter,
  locale: PickerLocale,
): ThemeInfo[] {
  const normalized = filter.query.trim().toLowerCase();
  return themes.filter((theme) => {
    const keys = theme.capabilities ?? [];
    if (filter.capabilityKey && !keys.includes(filter.capabilityKey)) return false;
    if (!normalized) return true;
    return pickerThemeSearchText(theme, capabilities, locale).includes(normalized);
  });
}

/** 点击当前主题视为取消待保存选择；点击其它主题只更新候选，不触发部署。 */
export function nextPendingThemeId(activeThemeId: string, clickedThemeId: string): string | null {
  if (!clickedThemeId || clickedThemeId === activeThemeId) return null;
  return clickedThemeId;
}

/** 过滤已不存在的/与当前主题相同的候选，避免界面把当前主题显示成待保存。 */
export function effectivePendingThemeId(activeThemeId: string, pendingThemeId: string | null): string | null {
  if (!pendingThemeId || pendingThemeId === activeThemeId) return null;
  return pendingThemeId;
}

export function themeExtraCapabilities(theme: ThemeInfo, capabilities: ThemeCapabilityInfo[]): ThemeCapabilityInfo[] {
  const keys = theme.capabilities ?? [];
  const ordered = [...capabilities].sort((a, b) => (a.tier === b.tier ? 0 : a.tier === "extra" ? -1 : 1));
  return ordered.filter((item) => item.tier === "extra" && keys.includes(item.key));
}

export function themeFloorSupport(
  theme: ThemeInfo,
  capabilities: ThemeCapabilityInfo[],
): { supported: number; total: number } {
  const keys = theme.capabilities ?? [];
  const floors = capabilities.filter((item) => item.tier === "floor");
  return { supported: floors.filter((item) => keys.includes(item.key)).length, total: floors.length };
}

export function capabilityLabel(item: ThemeCapabilityInfo, locale: PickerLocale): string {
  return capabilityText(item, locale);
}

export function themeRole(theme: ThemeInfo, locale: PickerLocale): string {
  return (locale === "en" ? theme.roleEn || theme.role : theme.role) || "";
}

export function themeDescription(theme: ThemeInfo, locale: PickerLocale): string {
  return (locale === "en" ? theme.descriptionEn || theme.description : theme.description) || "";
}

/** 只有存在与当前不同的候选、且当前可联网发起写入时才允许保存切换。 */
export function canStartThemeSwitch(args: {
  activeThemeId: string;
  pendingThemeId: string | null;
  busy: string;
  remoteReady: boolean;
}): boolean {
  return Boolean(effectivePendingThemeId(args.activeThemeId, args.pendingThemeId)) && args.busy === "" && args.remoteReady;
}

/** 保存成功清除待保存候选；失败 / 未执行时保留候选，方便重试或取消。 */
export function pendingAfterSwitchOutcome(pendingThemeId: string | null, switched: boolean): string | null {
  return switched ? null : pendingThemeId;
}

export type ThemePickerMode = "switch" | "select";

/** select 模式每次打开弹窗时的草稿初值：优先当前主题，不在列表里则用列表首项兜底。 */
export function initialSelectCandidateId(themes: readonly { id: string }[], activeThemeId: string): string {
  if (themes.length === 0 || themes.some((theme) => theme.id === activeThemeId)) return activeThemeId;
  return themes[0]?.id ?? activeThemeId;
}

/** select 模式点击列表项只移动草稿候选；再次点击同一项保持选中，不会像 switch 那样取消。 */
export function nextSelectCandidateId(currentCandidateId: string, clickedThemeId: string): string {
  return clickedThemeId || currentCandidateId;
}

export interface SelectDraftOutcome {
  /** 应生效的已选主题 id（取消时保持外部传入的原值） */
  themeId: string;
  /** 是否应回调 onSelect 通知外部更新已选主题 */
  commit: boolean;
}

/** select 模式确认：把草稿候选提交给外部并关闭弹窗。 */
export function confirmSelectDraft(candidateId: string): SelectDraftOutcome {
  return { themeId: candidateId, commit: candidateId !== "" };
}

/** 筛选或主题目录变化后收敛草稿候选：保证列表高亮、右侧详情与确认提交值永远一致。 */
export function reconcileSelectCandidateId(
  filteredIds: readonly string[],
  candidateId: string,
): string {
  if (filteredIds.includes(candidateId)) return candidateId;
  return filteredIds[0] ?? "";
}

/** select 模式取消（X / Esc / 遮罩）：只关闭弹窗，外部已选主题保持不变。 */
export function cancelSelectDraft(activeThemeId: string): SelectDraftOutcome {
  return { themeId: activeThemeId, commit: false };
}

export interface ThemeActionGate {
  isInFlight(): boolean;
  run<T>(action: () => Promise<T>): Promise<{ executed: boolean; result?: T }>;
}

/** 换主题 / 更新主题文件共用的单飞锁：double click 只允许第一次进入。 */
export function createThemeActionGate(): ThemeActionGate {
  let inFlight = false;
  return {
    isInFlight: () => inFlight,
    async run<T>(action: () => Promise<T>) {
      if (inFlight) return { executed: false };
      inFlight = true;
      try {
        return { executed: true, result: await action() };
      } finally {
        inFlight = false;
      }
    },
  };
}
