import { useEffect, useRef, useState } from "react";
import type { RunInfo, RunJob, Site } from "@colophon/core";
import { t } from "../lib/i18n";
import type { AppApi, IssueResult } from "../lib/useApp";
import { failedStepName } from "./RunSteps";

interface Props {
  app: AppApi;
  site: Site;
  run: RunInfo;
  jobs: RunJob[];
  compact?: boolean;
}

/** 失败时的「报告这个问题」：先给预览，学生确认后才用他自己的账号开 issue */
export function ReportIssue({ app, site, run, jobs, compact }: Props) {
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<IssueResult | null>(null);
  const dialog = useRef<HTMLDivElement>(null);

  const short = (run.sha ?? "").slice(0, 7) || String(run.id);
  const theme = site.manifest.id ?? "theme";
  const title = `[deploy] ${theme} · ${site.owner}/${site.repo} · ${short}`;
  const step = failedStepName(run, jobs) ?? "unknown";
  const body = [
    `### 部署失败`,
    ``,
    `- 仓库：https://github.com/${site.owner}/${site.repo}`,
    `- 站点：${site.url}`,
    `- 提交：${run.sha ?? "unknown"}`,
    `- 主题：${theme}`,
    `- 失败步骤：${step}`,
    `- 构建记录：${run.url}`,
    `- 时间：${openedAt || run.updatedAt || ""}`,
    ``,
    `<sub>由 Colophon 的「报告这个问题」按钮生成，不含任何 token。</sub>`,
  ].join("\n");

  const close = () => {
    setOpen(false);
    setResult(null);
    // 按钮在弹窗打开时被卸载了，等重新渲染后再把焦点还回去
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>("[data-report-trigger]")?.focus();
    });
  };

  // 打开时把焦点放进弹窗，Esc 关闭
  useEffect(() => {
    if (!open) return;
    const node = dialog.current;
    const first = node?.querySelector<HTMLElement>("button, [href], input, select, textarea");
    first?.focus();
    const focusables = () => [...(node?.querySelectorAll<HTMLElement>("button:not(:disabled), [href], input:not(:disabled), select, textarea") ?? [])];
    const redirectFocus = (event: FocusEvent) => {
      if (!node || event.target === node || (event.target instanceof Node && node.contains(event.target))) {
        if (node && event.target === node) (focusables()[0] ?? node).focus();
        return;
      }
      (focusables()[0] ?? node).focus();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        return;
      }
      if (event.key !== "Tab" || !node) return;
      const list = focusables();
      if (list.length === 0) {
        event.preventDefault();
        node.focus();
        return;
      }
      const active = document.activeElement;
      const outside = active === node || !node.contains(active);
      if (event.shiftKey && (active === list[0] || outside)) {
        event.preventDefault();
        list[list.length - 1]!.focus();
      } else if (!event.shiftKey && (active === list[list.length - 1] || outside)) {
        event.preventDefault();
        list[0]!.focus();
      }
    };
    document.addEventListener("focusin", redirectFocus);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("focusin", redirectFocus);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const send = async () => {
    setSending(true);
    const outcome = await app.createIssue(title, body, run.sha ?? String(run.id));
    setSending(false);
    setResult(outcome);
  };

  if (!open) {
    return (
      <button
        type="button"
        className={compact ? "stage-report-btn" : "btn btn-sm"}
        data-report-trigger
        onClick={() => {
          setResult(null);
          setOpenedAt(new Date().toISOString());
          setOpen(true);
        }}
      >
        {compact ? t("run.reportShort") : t("run.report")}
      </button>
    );
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={t("run.reportTitle")}>
      <div
        className="modal"
        style={{ maxWidth: 640 }}
        ref={dialog}
        tabIndex={-1}
        onMouseDown={(event) => {
          const target = event.target as HTMLElement;
          if (!target.closest("button, a, input, select, textarea, [contenteditable='true']")) event.preventDefault();
        }}
      >
        <h2 style={{ marginTop: 0 }}>{t("run.reportTitle")}</h2>
        <p className="hint">{t("run.reportNote")}</p>

        <pre className="report-preview" aria-label={t("run.reportPreview")}>{`${title}\n\n${body}`}</pre>

        <div aria-live="polite">
          {result?.ok && (
            <p className="small">
              {result.existed ? t("run.reportExists") : t("run.reportSent")}{" "}
              <a href={result.url} target="_blank" rel="noreferrer">
                {t("run.reportOpen")}
              </a>
            </p>
          )}
          {result && !result.ok && (
            <div className="banner bad" role="alert">
              {t("run.reportFailed")}
              <div className="hint" style={{ marginTop: 4 }}>{result.message}</div>
            </div>
          )}
        </div>

        <div className="row row--between" style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-sm" onClick={close}>
            {result?.ok ? t("common.close") : t("run.reportCancel")}
          </button>
          {!result?.ok && (
            <button type="button" className="btn btn-primary btn-sm" disabled={sending} onClick={send}>
              {sending ? t("common.sending") : t("run.reportSend")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
