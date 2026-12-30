import { useId, useState, type ReactNode } from "react";
import {
  summarizeRunStages,
  type FailureKind,
  type RunInfo,
  type RunJob,
  type StageId,
  type StageState,
  type StepKey,
} from "@colophon/core";
import { t, type MessageKey } from "../lib/i18n";

const STEP_LABEL: Record<StepKey, MessageKey> = {
  checkout: "step.checkout",
  config: "step.config",
  readConfig: "step.readConfig",
  node: "step.node",
  pm: "step.pm",
  install: "step.install",
  build: "step.build",
  rewrite: "step.rewrite",
  pages: "step.pages",
  upload: "step.upload",
  deploy: "step.deploy",
  other: "step.other",
};

const STAGE_NAME: Record<StageId, MessageKey> = {
  prepare: "run.stagePrepare",
  render: "run.stageRender",
  deploy: "run.stageDeploy",
};

const HINT_KEY: Record<FailureKind, MessageKey> = {
  setup: "run.hintSetup",
  install: "run.hintInstall",
  build: "run.hintBuild",
  deploy: "run.hintDeploy",
  generic: "run.hintGeneric",
};

function stageSubtitle(
  id: StageId,
  state: StageState,
  postCount: number,
  failureHintText: string | null,
  loadingFailed: boolean,
): string {
  if (loadingFailed) return id === "prepare" ? t("run.loadingSteps") : t("run.stageSkipped");
  if (state === "bad") return failureHintText ?? t("run.hintGeneric");
  if (state === "dim") return t("run.stageSkipped");
  if (id === "prepare") {
    return state === "ok" ? t("run.prepareOk") : state === "run" ? t("run.prepareRun") : t("run.prepareIdle");
  }
  if (id === "render") {
    if (state === "ok") {
      if (postCount <= 0) return t("run.renderOkEmpty");
      if (postCount === 1) return t("run.renderOkOne");
      return t("run.renderOk", { n: postCount });
    }
    return state === "run" ? t("run.renderRun") : t("run.renderIdle");
  }
  return state === "ok" ? t("run.deployOk") : state === "run" ? t("run.deployRun") : t("run.deployIdle");
}

function stageSrStatus(state: StageState): string {
  if (state === "ok") return t("run.stepDone");
  if (state === "bad") return t("run.stepFailed");
  if (state === "run") return t("run.stepRunning");
  if (state === "dim") return t("run.stageSkipped");
  return t("run.stepPending");
}

interface RunStepsProps {
  run: RunInfo;
  jobs: RunJob[];
  jobsLoaded?: boolean;
  postCount: number;
  report?: ReactNode;
}

/** 三阶段发布进度：准备 / 渲染 / 上线（成功即完成）；原始步骤收进「详情」折叠区 */
export function RunSteps({ run, jobs, jobsLoaded = true, postCount, report }: RunStepsProps) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const loadingFailed = !jobsLoaded && run.status === "completed" && run.conclusion === "failure";
  const summary = summarizeRunStages(run, jobs);
  const hint = summary.failureKind ? t(HINT_KEY[summary.failureKind]) : null;
  const hasDetails = !loadingFailed && (summary.steps.length > 0 || summary.failedStage !== null);

  const displayStages = loadingFailed
    ? ([
        { id: "prepare", state: "idle" },
        { id: "render", state: "idle" },
        { id: "deploy", state: "idle" },
      ] as const)
    : summary.stages;

  const liveSummary = loadingFailed
    ? t("run.loadingSteps")
    : summary.failedStage
      ? `${t("run.failedAt")}: ${summary.failedStepKey ? t(STEP_LABEL[summary.failedStepKey]) : t(STAGE_NAME[summary.failedStage])}. ${hint ?? ""}`
      : run.status === "completed" && run.conclusion === "success"
        ? t("run.deployOk")
        : (() => {
            const active = summary.stages.find((stage) => stage.state === "run");
            return active ? `${t(STAGE_NAME[active.id])}: ${stageSubtitle(active.id, active.state, postCount, null, false)}` : "";
          })();

  return (
    <div className="stage-box">
      <div
        className="sr-only"
        role={!loadingFailed && summary.failedStage ? "alert" : "status"}
        aria-live={!loadingFailed && summary.failedStage ? "assertive" : "polite"}
      >
        {liveSummary}
      </div>

      <ol className={!loadingFailed && summary.failedStage ? "stages has-failure" : "stages"}>
        {displayStages.map((stage) => {
          const subtitle = stageSubtitle(stage.id, stage.state, postCount, hint, loadingFailed);
          const mark =
            stage.state === "ok"
              ? "✓"
              : stage.state === "bad"
                ? "✗"
                : stage.state === "run"
                  ? "⟳"
                  : "·";
          return (
            <li key={stage.id} className={`stage is-${stage.state}`} data-stage={stage.id}>
              <span className="stage-mark" aria-hidden="true">
                {mark}
              </span>
              <div className="stage-body">
                <div className="stage-name">{t(STAGE_NAME[stage.id])}</div>
                <div className="stage-sub" title={subtitle}>
                  {subtitle}
                </div>
              </div>
              {stage.state !== "dim" && <span className="sr-only">{stageSrStatus(stage.state)}</span>}
            </li>
          );
        })}
      </ol>

      <div className="stage-foot">
        {hasDetails ? (
          <button
            type="button"
            className="stage-toggle"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen((prev) => !prev)}
          >
            {t("run.details")} {open ? "▴" : "▾"}
          </button>
        ) : (
          <span />
        )}
        <span className="stage-actions">
          {report}
          <a className="stage-link" href={run.url} target="_blank" rel="noreferrer">
            {t("run.fullLog")} ↗
          </a>
        </span>
      </div>

      {open && hasDetails && (
        <div id={detailsId} className="stage-details" tabIndex={0}>
          {summary.failedStage && (
            <div className="stage-fail-note">
              <div>
                {t("run.failedAt")}:{" "}
                <b>
                  {summary.failedStepKey ? t(STEP_LABEL[summary.failedStepKey]) : t(STAGE_NAME[summary.failedStage])}
                </b>
              </div>
              {hint && <div className="hint" style={{ marginTop: 4 }}>{hint}</div>}
            </div>
          )}
          {summary.steps.length > 0 && (
            <ol className="steps">
              {summary.steps.map((step) => {
                const label = t(STEP_LABEL[step.stepKey]);
                return (
                  <li key={step.key} className={`step is-${step.state}`}>
                    <span className="step-mark" aria-hidden="true">
                      {step.state === "ok" ? "✓" : step.state === "bad" ? "✗" : step.state === "run" ? "⟳" : "·"}
                    </span>
                    <span className="step-name" title={label}>
                      {label}
                    </span>
                    <span className="sr-only">{stageSrStatus(step.state)}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

/** 失败构建的一句人话原因（jobs 尚未拿到时退回通用提示）。 */
export function failureReasonText(run: RunInfo, jobs: RunJob[]): string {
  const summary = summarizeRunStages(run, jobs);
  return t(HINT_KEY[summary.failureKind ?? "generic"]);
}

/** 给问题报告用的失败步骤名（用友好名称，绝不透传原始 shell 命令；jobs 未拿到时返回 null） */
export function failedStepName(run: RunInfo, jobs: RunJob[]): string | null {
  if (jobs.length === 0) return null;
  const summary = summarizeRunStages(run, jobs);
  if (summary.failedStepKey) return t(STEP_LABEL[summary.failedStepKey]);
  if (summary.failedStage) return t(STAGE_NAME[summary.failedStage]);
  return null;
}
