import type { RunJob } from "@colophon/core";
import { t } from "../lib/i18n";

/** 一步一步显示这次构建走到哪了：✓ 完成、⟳ 进行中、✗ 失败、· 还没到 */
export function RunSteps({ jobs }: { jobs: RunJob[] }) {
  const steps = jobs.flatMap((job) =>
    job.steps.map((step) => ({
      key: `${job.name}-${step.number}`,
      name: step.name,
      conclusion: step.conclusion,
      running: step.status === "in_progress",
    })),
  );
  if (steps.length === 0) return null;

  return (
    <ol className="steps">
      {steps.map((step) => {
        const state = step.conclusion === "failure"
          ? "bad"
          : step.conclusion === "success"
            ? "ok"
            : step.running
              ? "run"
              : "idle";
        return (
          <li key={step.key} className={`step is-${state}`}>
            <span className="step-mark" aria-hidden>
              {state === "ok" ? "✓" : state === "bad" ? "✗" : state === "run" ? "⟳" : "·"}
            </span>
            <span className="step-name">{step.name}</span>
            <span className="sr-only">{state === "ok" ? t("run.stepDone") : state === "bad" ? t("run.stepFailed") : state === "run" ? t("run.stepRunning") : t("run.stepPending")}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** 失败的步骤名 → 一句人话 */
export function failureHint(jobs: RunJob[]): string | null {
  const failed = jobs
    .flatMap((job) => job.steps)
    .find((step) => step.conclusion === "failure");
  if (!failed) return null;
  const name = failed.name.toLowerCase();
  if (name.includes("install")) return t("run.hintInstall");
  if (name.includes("build")) return t("run.hintBuild");
  if (name.includes("deploy")) return t("run.hintDeploy");
  if (name.includes("setup") || name.includes("checkout")) return t("run.hintSetup");
  return t("run.hintGeneric");
}

export function failedStepName(jobs: RunJob[]): string | null {
  const failed = jobs.flatMap((job) => job.steps).find((step) => step.conclusion === "failure");
  return failed?.name ?? null;
}
