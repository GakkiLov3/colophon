import { useState } from "react";
import type { RunInfo, RunJob, Site } from "@colophon/core";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { failedStepName } from "./RunSteps";

interface Props {
  app: AppApi;
  site: Site;
  run: RunInfo;
  jobs: RunJob[];
}

/** 失败时的「报告这个问题」：先给预览，学生确认后才用他自己的账号开 issue */
export function ReportIssue({ app, site, run, jobs }: Props) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ url: string; existed: boolean } | null>(null);

  const short = (run.sha ?? "").slice(0, 7) || String(run.id);
  const theme = site.manifest.id ?? "theme";
  const title = `[deploy] ${theme} · ${site.owner}/${site.repo} · ${short}`;
  const step = failedStepName(jobs) ?? "unknown";
  const body = [
    `### 部署失败`,
    ``,
    `- 仓库：https://github.com/${site.owner}/${site.repo}`,
    `- 站点：${site.url}`,
    `- 提交：${run.sha ?? "unknown"}`,
    `- 主题：${theme}`,
    `- 失败步骤：${step}`,
    `- 构建记录：${run.url}`,
    `- 时间：${new Date().toISOString()}`,
    ``,
    `<sub>由 Colophon 的「报告这个问题」按钮生成，不含任何 token。</sub>`,
  ].join("\n");

  const send = async () => {
    setSending(true);
    const created = await app.createIssue(title, body);
    setSending(false);
    if (created) setResult(created);
  };

  if (!open) {
    return (
      <button
        type="button"
        className="btn btn-sm"
        onClick={() => {
          setResult(null);
          setOpen(true);
        }}
      >
        {t("run.report")}
      </button>
    );
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={t("run.reportTitle")}>
      <div className="modal" style={{ maxWidth: 640 }}>
        <h2 style={{ marginTop: 0 }}>{t("run.reportTitle")}</h2>
        <p className="hint">{t("run.reportNote")}</p>

        <pre className="report-preview" aria-label={t("run.reportPreview")}>{`${title}\n\n${body}`}</pre>

        {result ? (
          <p className="small">
            {result.existed ? t("run.reportExists") : t("run.reportSent")}{" "}
            <a href={result.url} target="_blank" rel="noreferrer">
              {t("run.reportOpen")}
            </a>
          </p>
        ) : null}

        <div className="row row--between" style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>
            {result ? t("common.close") : t("run.reportCancel")}
          </button>
          {!result && (
            <button type="button" className="btn btn-primary btn-sm" disabled={sending} onClick={send}>
              {sending ? t("common.sending") : t("run.reportSend")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
