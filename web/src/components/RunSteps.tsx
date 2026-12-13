import type { RunJob } from "@colophon/core";
import { t } from "../lib/i18n";

/** 把 Action 里那串原始命令翻译成一句人话；认不出来的就截断 */
function friendlyName(name: string): string | null {
  const raw = name.replace(/^Run\s+/, "").trim();
  if (/^Post\s/i.test(name)) return null; // Post Run ... 是收尾动作，学生不需要看
  if (/^(Set up job|Complete job)$/i.test(name)) return null;

  if (/actions\/checkout/i.test(raw)) return t("step.checkout");
  if (/\.site\.json/.test(raw) && raw.startsWith("if")) return t("step.config");
  if (/node -e/.test(raw)) return t("step.readConfig");
  if (/actions\/setup-node/i.test(raw)) return t("step.node");
  if (/action-setup/.test(raw)) return t("step.pm");
  if (/setup-bun/i.test(raw)) return t("step.pm");
  if (/configure-pages/i.test(raw)) return t("step.pages");
  if (/upload-pages-artifact/i.test(raw)) return t("step.upload");
  if (/deploy-pages/i.test(raw)) return t("step.deploy");
  if (/^Install$/i.test(raw)) return t("step.install");
  if (/^Build$/i.test(raw)) return t("step.build");
  if (/^Rewrite base path$/i.test(raw)) return t("step.rewrite");

  const short = raw.length > 42 ? `${raw.slice(0, 40)}…` : raw;
  return short || null;
}

/** 一步一步显示这次构建走到哪了：✓ 完成、⟳ 进行中、✗ 失败、· 还没到 */
export function RunSteps({ jobs }: { jobs: RunJob[] }) {
  const steps = jobs
    .flatMap((job) =>
      job.steps.map((step) => ({
        key: `${job.name}-${step.number}`,
        label: friendlyName(step.name),
        conclusion: step.conclusion,
        running: step.status === "in_progress",
      })),
    )
    .filter((step): step is typeof step & { label: string } => step.label !== null)
    // 条件不满足的步骤（比如另一套包管理器、不需要重写路径）不占列表位置
    .filter((step) => step.conclusion !== "skipped");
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
            <span className="step-name">{step.label}</span>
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
