import { useState } from "react";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { FeedbackDialog } from "./FeedbackDialog";

/** 登录后工作台顶栏的反馈入口：自然语言描述 → 预览上下文 → 用当前 GitHub 账号提交 issue。 */
export function FeedbackButton({ app }: { app: AppApi }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="icon-btn feedback-trigger"
        aria-label={t("feedback.button")}
        title={t("feedback.button")}
        onClick={() => setOpen(true)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 5.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8l-4.5 3v-3H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z" />
          <path d="M8 9.5h8M8 13h5" />
        </svg>
        <span className="feedback-trigger-label">{t("feedback.button")}</span>
      </button>
      <FeedbackDialog app={app} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
