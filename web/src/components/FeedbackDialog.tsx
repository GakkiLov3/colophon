import { useEffect, useState } from "react";
import {
  APP_VERSION,
  FEEDBACK_MAX_CHARS,
  buildFeedbackIssue,
  feedbackLength,
  validateFeedbackText,
  type FeedbackContext,
  type FeedbackTextError,
} from "../lib/feedback";
import { SECURITY_ADVISORIES_URL } from "../lib/config";
import { getLocale, t } from "../lib/i18n";
import { normalizeAppRoute } from "../lib/visits";
import type { AppApi, IssueResult } from "../lib/useApp";
import { Modal } from "./Modal";

function collectFeedbackContext(app: AppApi, locale: "zh" | "en", submittedAt: string): FeedbackContext {
  return {
    appVersion: APP_VERSION,
    route: typeof location === "undefined" ? "overview" : normalizeAppRoute(location.hash),
    locale,
    theme: app.site?.manifest.id ?? null,
    site: app.site ? { owner: app.site.owner, repo: app.site.repo, url: app.site.url } : null,
    login: app.user?.login ?? "",
    userAgent: typeof navigator === "undefined" ? "" : navigator.userAgent,
    platform: typeof navigator === "undefined" ? "" : (navigator.platform || ""),
    viewport: {
      width: typeof window === "undefined" ? 0 : window.innerWidth,
      height: typeof window === "undefined" ? 0 : window.innerHeight,
    },
    screen: {
      width: typeof window === "undefined" ? 0 : (window.screen?.width ?? 0),
      height: typeof window === "undefined" ? 0 : (window.screen?.height ?? 0),
    },
    submittedAt,
  };
}

interface Props {
  app: AppApi;
  open: boolean;
  onClose: () => void;
}

type ErrorState = FeedbackTextError | "submit" | null;

export function FeedbackDialog({ app, open, onClose }: Props) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<ErrorState>(null);
  const [failure, setFailure] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<IssueResult | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [contextStamp, setContextStamp] = useState(() => new Date().toISOString());
  const [attempted, setAttempted] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setContextStamp(new Date().toISOString());
    setConfirmDiscard(false);
    setError(null);
    setAttempted(null);
  }, [open]);

  // 预览里的路由、窗口尺寸等上下文随真实环境变化；提交时还会重新采样一次。
  useEffect(() => {
    if (!open) return;
    const refresh = () => setContextStamp(new Date().toISOString());
    window.addEventListener("hashchange", refresh);
    window.addEventListener("resize", refresh);
    return () => {
      window.removeEventListener("hashchange", refresh);
      window.removeEventListener("resize", refresh);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(".feedback-dialog [data-autofocus]");
      target?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, confirmDiscard, result?.ok]);

  const locale = getLocale();
  const context = collectFeedbackContext(app, locale, contextStamp);
  const liveIssue = buildFeedbackIssue(draft, context);
  // 提交（含失败重试）时固定这一份，预览展示的正是实际 POST 的内容。
  const previewIssue = attempted ?? liveIssue;

  const reset = () => {
    setDraft("");
    setError(null);
    setFailure("");
    setResult(null);
    setConfirmDiscard(false);
    setSending(false);
    setAttempted(null);
  };

  const closeNow = () => {
    reset();
    onClose();
  };

  const attemptClose = () => {
    if (sending) return;
    if (result?.ok) {
      closeNow();
      return;
    }
    if (draft.trim()) {
      setConfirmDiscard(true);
      return;
    }
    closeNow();
  };

  const handleModalClose = () => {
    if (confirmDiscard) {
      setConfirmDiscard(false);
      return;
    }
    attemptClose();
  };

  const submit = async () => {
    if (sending) return;
    const invalid = validateFeedbackText(draft);
    if (invalid) {
      setError(invalid);
      setFailure("");
      return;
    }
    // 点击提交的这一刻重新采集全部上下文，并固定成将要 POST 的 issue。
    const submittedAt = new Date().toISOString();
    const contextNow = collectFeedbackContext(app, getLocale(), submittedAt);
    const issueNow = buildFeedbackIssue(draft, contextNow);
    setContextStamp(submittedAt);
    setAttempted(issueNow);
    setError(null);
    setFailure("");
    setSending(true);
    try {
      const outcome = await app.submitFeedback(issueNow.title, issueNow.body);
      setResult(outcome);
      if (outcome.ok) {
        setDraft("");
        setError(null);
      } else {
        setError("submit");
        setFailure(outcome.message);
      }
    } catch (e) {
      setError("submit");
      setFailure(e instanceof Error ? e.message : String(e));
      setResult({ ok: false, message: e instanceof Error ? e.message : String(e) });
    } finally {
      setSending(false);
    }
  };

  const validationError = error === "empty" || error === "tooShort" || error === "tooLong";
  const errorMessage = error === "submit"
    ? `${t("feedback.failed")}${failure ? ` ${failure}` : ""}`
    : error === "empty" ? t("feedback.empty")
      : error === "tooShort" ? t("feedback.tooShort")
        : error === "tooLong" ? t("feedback.tooLong")
          : "";

  return (
    <Modal
      open={open}
      onClose={handleModalClose}
      labelledBy="feedback-title"
      describedBy="feedback-desc"
      className="feedback-dialog"
    >
      {confirmDiscard ? (
        <>
          <div className="modal-head">
            <h2 id="feedback-title">{t("feedback.discardTitle")}</h2>
          </div>
          <p id="feedback-desc" className="hint">{t("feedback.discardDesc")}</p>
          <div className="feedback-actions">
            <button type="button" className="btn btn-sm btn--secondary" data-autofocus onClick={() => setConfirmDiscard(false)}>
              {t("feedback.keepEditing")}
            </button>
            <button type="button" className="btn btn-sm btn--ghost" onClick={closeNow}>
              {t("feedback.discard")}
            </button>
          </div>
        </>
      ) : result?.ok ? (
        <div className="feedback-success" role="status" aria-live="polite">
          <div className="feedback-success-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12.5 4.2 4L19 7" />
            </svg>
          </div>
          <h2 id="feedback-title" style={{ margin: 0 }}>{t("feedback.sentTitle")}</h2>
          <p id="feedback-desc">{t("feedback.sentDesc", { login: context.login || "GitHub" })}</p>
          <div className="feedback-actions">
            <a className="btn btn-primary btn-sm" href={result.url} target="_blank" rel="noopener noreferrer" data-autofocus>
              {t("feedback.openIssue")}
            </a>
            <button type="button" className="btn btn-sm btn--ghost" onClick={closeNow}>
              {t("common.close")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="modal-head">
            <div>
              <p className="updates-eyebrow">{t("feedback.eyebrow")}</p>
              <h2 id="feedback-title">{t("feedback.title")}</h2>
            </div>
            <button
              type="button"
              className="icon-btn modal-close"
              aria-label={t("common.close")}
              title={t("common.close")}
              disabled={sending}
              onClick={attemptClose}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <p id="feedback-desc" className="hint">{t("feedback.lede")}</p>

          <div className="feedback-field">
            <label htmlFor="feedback-text">{t("feedback.label")}</label>
            <textarea
              id="feedback-text"
              className="textarea"
              rows={6}
              placeholder={t("feedback.placeholder")}
              value={draft}
              disabled={sending}
              data-autofocus
              aria-invalid={validationError ? true : undefined}
              aria-describedby={errorMessage ? "feedback-counter feedback-error" : "feedback-counter"}
              onChange={(event) => {
                setDraft(event.target.value);
                setAttempted(null);
                setContextStamp(new Date().toISOString());
                if (error) {
                  setError(null);
                  setFailure("");
                }
              }}
            />
            <span id="feedback-counter" className="feedback-counter">
              {t("feedback.counter", { n: feedbackLength(draft), max: FEEDBACK_MAX_CHARS })}
            </span>
            {errorMessage && (
              <p id="feedback-error" className="feedback-error" role="alert">{errorMessage}</p>
            )}
          </div>

          <details className="feedback-details">
            <summary>{t("feedback.contextToggle")}</summary>
            <pre
              className="feedback-preview"
              role="region"
              aria-label={t("feedback.previewLabel")}
              tabIndex={0}
            >
              {`${previewIssue.title}\n\n${previewIssue.body}`}
            </pre>
          </details>

          <p className="feedback-notice">
            {t("feedback.notice")} {t("feedback.privateHint")}{" "}
            <a href={SECURITY_ADVISORIES_URL} target="_blank" rel="noopener noreferrer">
              {t("feedback.privateLink")}
            </a>
          </p>

          <div className="feedback-actions">
            <button type="button" className="btn btn-sm btn--ghost" disabled={sending} onClick={attemptClose}>
              {t("common.cancel")}
            </button>
            <button type="button" className="btn btn-primary btn-sm" disabled={sending} onClick={submit}>
              {sending ? t("feedback.submitting") : t("feedback.submit")}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
