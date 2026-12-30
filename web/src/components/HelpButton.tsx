import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { t } from "../lib/i18n";
import {
  TOUR_CHAPTERS,
  chapterProgress,
  resumeIndexFromProgress,
  type TourProgress,
  type TourStartChoice,
} from "../lib/tour";

interface Props {
  progress: TourProgress | null;
  blockedReason: string | null;
  onStart: (trigger: HTMLElement | null, choice: TourStartChoice) => void;
}

/** 工作台顶栏的「帮助」：承载全流程只看不写导览的开始 / 继续 / 从头开始 / 选择章节。 */
export function HelpButton({ progress, blockedReason, onStart }: Props) {
  const disabled = blockedReason !== null;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: Event) => {
      if (!(event.target instanceof Node)) return;
      if (rootRef.current?.contains(event.target)) return;
      setOpen(false);
      // 若点到了不可聚焦区域，关闭后把焦点还给帮助按钮，避免焦点落到 body。
      requestAnimationFrame(() => {
        if (!document.activeElement || document.activeElement === document.body) {
          buttonRef.current?.focus({ preventScroll: true });
        }
      });
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    const first = menuRef.current?.querySelector<HTMLElement>("button:not(:disabled), a[href]");
    first?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  const choose = (choice: TourStartChoice) => {
    setOpen(false);
    onStart(buttonRef.current, choice);
  };

  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const panel = menuRef.current;
    if (!panel) return;
    const items = [...panel.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")].filter((el) => !el.hasAttribute("hidden"));
    if (items.length === 0) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const label = disabled
    ? `${t("tour.help")} · ${t("tour.helpTitle")} · ${blockedReason}`
    : `${t("tour.help")} · ${t("tour.helpTitle")}`;
  const incomplete = progress !== null && !progress.completed;
  const resumeProgress = incomplete ? chapterProgress(resumeIndexFromProgress(progress)) : null;

  return (
    <div className="help-menu-root" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="icon-btn help-trigger"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={blockedReason ?? t("tour.helpTitle")}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.6 9.2a2.5 2.5 0 1 1 4.2 1.8c-.8.6-1.6 1.1-1.6 2.2" />
          <circle cx="12.1" cy="16.5" r=".8" fill="currentColor" stroke="none" />
        </svg>
        <span className="help-trigger-label">{t("tour.help")}</span>
      </button>
      {open && (
        <div ref={menuRef} className="help-menu" role="dialog" aria-label={t("tour.menuTitle")} onKeyDown={onMenuKeyDown}>
          <p className="help-menu__title">{t("tour.menuTitle")}</p>
          {resumeProgress && (
            <button
              type="button"
              className="btn btn--primary btn--sm help-menu__wide"
              onClick={() => choose({ kind: "resume" })}
            >
              {t("tour.menuContinue", {
                chapter: resumeProgress.chapter.number,
                current: resumeProgress.currentInChapter,
                total: resumeProgress.totalInChapter,
              })}
            </button>
          )}
          <button
            type="button"
            className={`btn btn--sm help-menu__wide${resumeProgress ? "" : " btn--primary"}`}
            onClick={() => choose({ kind: "fresh" })}
          >
            {progress ? t("tour.menuRestart") : t("tour.menuStart")}
          </button>
          <p className="help-menu__subtitle">{t("tour.menuChapters")}</p>
          <div className="help-menu__chapters">
            {TOUR_CHAPTERS.map((chapter) => (
              <button
                key={chapter.id}
                type="button"
                className="help-menu__chapter"
                onClick={() => choose({ kind: "chapter", chapter: chapter.id })}
              >
                {t("tour.chapterLabel", { chapter: chapter.number, title: t(chapter.titleKey) })}
              </button>
            ))}
          </div>
          <a
            className="help-menu__link"
            href="/terms/#leaving"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("legal.leaving")}
            <span aria-hidden="true"> ↗</span>
          </a>
        </div>
      )}
    </div>
  );
}
