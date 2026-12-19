import { t } from "../lib/i18n";

interface Props {
  onStart: (trigger: HTMLElement | null) => void;
  blockedReason: string | null;
}

/** 工作台顶栏的「帮助」：随时重新开始工作台新手教程。 */
export function HelpButton({ onStart, blockedReason }: Props) {
  const disabled = blockedReason !== null;
  return (
    <button
      type="button"
      className="icon-btn help-trigger"
      aria-label={disabled ? `${t("tour.helpTitle")}: ${blockedReason}` : t("tour.helpTitle")}
      title={blockedReason ?? t("tour.helpTitle")}
      disabled={disabled}
      onClick={(event) => onStart(event.currentTarget)}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M9.6 9.2a2.5 2.5 0 1 1 4.2 1.8c-.8.6-1.6 1.1-1.6 2.2" />
        <circle cx="12.1" cy="16.5" r=".8" fill="currentColor" stroke="none" />
      </svg>
      <span className="help-trigger-label">{t("tour.help")}</span>
    </button>
  );
}
