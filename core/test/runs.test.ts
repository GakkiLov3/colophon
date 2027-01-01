import { describe, expect, it } from "vitest";
import {
  getLatestRunForHead,
  getRunForCommit,
  listRuns,
  rerunFailedJobs,
  waitForCommitRun,
  waitForCommitRunAppear,
} from "../src/runs";
import { CoreError } from "../src/errors";
import { makeGitHub } from "./helpers";

const run = (sha: string, status = "completed", conclusion: string | null = "success") => ({
  id: Number(sha.slice(-2)) || 1,
  status,
  conclusion,
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-11T00:01:00Z",
  html_url: "https://github.com/x/y/actions/runs/1",
  head_branch: "main",
  head_sha: sha,
});

describe("runs", () => {
  it("matches the run for a commit, not just the newest run", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path.includes("/actions/runs?")) {
        return { body: { workflow_runs: [run("newsha01"), run("oldsha02")] } };
      }
      return { status: 404, body: {} };
    });

    const matched = await getRunForCommit(gh, "student", "site", "oldsha02");
    expect(matched?.id).toBe(2);
    expect(await getRunForCommit(gh, "student", "site", "missing")).toBeNull();
  });

  it("prefers the run for the current HEAD over a stale latest-run response", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path.includes("/actions/workflows?")) return { status: 404, body: {} };
      if (call.path.includes("/actions/runs?") && call.path.includes("per_page=50")) {
        return { body: { workflow_runs: [run("oldsha01"), run("headsha1", "in_progress", null)] } };
      }
      if (call.path.includes("/actions/runs?")) {
        return { body: { workflow_runs: [run("oldsha01")] } };
      }
      return { status: 404, body: {} };
    });

    const picked = await getLatestRunForHead(gh, "student", "site", "main", "headsha1");
    expect(picked?.status).toBe("in_progress");
    expect(picked?.sha).toBe("headsha1");

    const fallback = makeGitHub((call) => {
      if (call.path.includes("/actions/workflows?")) return { status: 404, body: {} };
      if (call.path.includes("/actions/runs?")) return { body: { workflow_runs: [run("oldsha01")] } };
      return { status: 404, body: {} };
    }).gh;
    expect((await getLatestRunForHead(fallback, "student", "site", "main", "headsha1"))?.sha).toBe("oldsha01");
  });

  it("waits for the commit's run to appear without waiting for it to finish", async () => {
    let polls = 0;
    const { gh } = makeGitHub((call) => {
      if (call.path.includes("/actions/runs?")) {
        polls += 1;
        return polls < 3
          ? { body: { workflow_runs: [run("othersha01")] } }
          : { body: { workflow_runs: [run("abc99", "in_progress", null)] } };
      }
      return { status: 404, body: {} };
    });

    const appeared = await waitForCommitRunAppear(gh, {
      owner: "student",
      repo: "site",
      commitSha: "abc99",
      intervalMs: 1,
      timeoutMs: 1000,
    });
    expect(polls).toBeGreaterThanOrEqual(3);
    expect(appeared?.id).toBe(99);
    expect(appeared?.status).toBe("in_progress");

    const missing = makeGitHub(() => ({ status: 404, body: {} })).gh;
    expect(
      await waitForCommitRunAppear(missing, {
        owner: "student",
        repo: "site",
        commitSha: "abc99",
        intervalMs: 1,
        timeoutMs: 50,
      }),
    ).toBeNull();
  });

  it("lists recent deploy runs newest first with branch and limit", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.includes("/actions/workflows?")) return { status: 404, body: {} };
      if (call.path.includes("/actions/runs?")) {
        return {
          body: {
            workflow_runs: [
              run("newsha01", "completed", "failure"),
              { ...run("ci000002"), name: "CI", path: ".github/workflows/ci.yml" },
              run("oldsha03", "completed", "success"),
            ],
          },
        };
      }
      return { status: 404, body: {} };
    });
    const runs = await listRuns(gh, "student", "site", { branch: "main", limit: 2 });
    expect(runs.map((item) => item.sha)).toEqual(["newsha01", "oldsha03"]);
    expect(runs[0]?.conclusion).toBe("failure");
    const runsCall = calls.find((call) => call.path.includes("/actions/runs?"));
    expect(runsCall?.path).toContain("branch=main");
    expect(runsCall?.path).toContain("per_page=20");
  });

  it("waits for the run to appear, then to finish", async () => {
    let polls = 0;
    const { gh } = makeGitHub((call) => {
      if (call.path.includes("/actions/runs?")) {
        polls += 1;
        return polls < 2 ? { body: { workflow_runs: [run("other", "completed", "success")] } } : { body: { workflow_runs: [run("abc01", "in_progress", null)] } };
      }
      if (call.path.endsWith("/actions/runs/1")) {
        return { body: run("abc01", "completed", "success") };
      }
      return { status: 404, body: {} };
    });

    const result = await waitForCommitRun(gh, {
      owner: "student",
      repo: "site",
      commitSha: "abc01",
      intervalMs: 1,
      timeoutMs: 2000,
    });
    expect(result.timedOut).toBe(false);
    expect(result.run.conclusion).toBe("success");
    expect(polls).toBeGreaterThanOrEqual(2);
  });
});

describe("rerunFailedJobs", () => {
  it("POSTs to the rerun-failed-jobs endpoint", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.method === "POST" && call.path === "/repos/student/site/actions/runs/42/rerun-failed-jobs") {
        return { status: 201, body: {} };
      }
      return { status: 404, body: {} };
    });
    await rerunFailedJobs(gh, "student", "site", 42);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      method: "POST",
      path: "/repos/student/site/actions/runs/42/rerun-failed-jobs",
    });
  });

  it("keeps CoreError semantics for 401, 403 and 422 responses", async () => {
    for (const [status, code] of [
      [401, "unauthorized"],
      [403, "forbidden"],
      [422, "unknown"],
    ] as const) {
      const { gh } = makeGitHub(() => ({ status, body: { message: "nope" } }));
      await expect(rerunFailedJobs(gh, "student", "site", 7)).rejects.toMatchObject({
        name: "CoreError",
        code,
        status,
      });
      await expect(rerunFailedJobs(gh, "student", "site", 7)).rejects.toBeInstanceOf(CoreError);
    }
  });

  it("accepts an empty 204 response from a rerun", async () => {
    const { gh } = makeGitHub(() => ({ status: 204, body: undefined }));
    await expect(rerunFailedJobs(gh, "student", "site", 9)).resolves.toBeUndefined();
  });
});

describe("runStage", () => {
  const info = (over: Partial<import("../src/types").RunInfo> = {}) => ({
    id: 1,
    status: "completed" as const,
    conclusion: "success" as const,
    createdAt: "",
    updatedAt: "",
    url: "",
    branch: "main",
    ...over,
  });
  const job = (name: string, status: string, conclusion: string | null = null) => ({
    name,
    status: status as never,
    conclusion: conclusion as never,
    startedAt: null,
    completedAt: null,
    steps: [],
  });

  it("maps jobs to a student-readable stage", async () => {
    const { runStage } = await import("../src/runs");
    expect(runStage(info({ status: "queued", conclusion: null }), [])).toBe("queued");
    expect(runStage(info({ status: "in_progress", conclusion: null }), [job("build", "in_progress")])).toBe("building");
    expect(
      runStage(info({ status: "queued", conclusion: null }), [
        job("build", "completed", "success"),
        job("deploy", "in_progress"),
      ]),
    ).toBe("deploying");
    expect(
      runStage(info(), [job("build", "completed", "success"), job("deploy", "completed", "success")]),
    ).toBe("done");
    expect(runStage(info({ conclusion: "failure" }), [job("build", "completed", "failure")])).toBe("failed");
  });
});

describe("getRunJobs", () => {
  it("carries each job's steps through, with their conclusions", async () => {
    const { getRunJobs } = await import("../src/runs");
    const { gh } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/o/r/actions/runs/7/jobs")) {
        return {
          body: {
            jobs: [
              {
                name: "build",
                status: "completed",
                conclusion: "failure",
                started_at: null,
                completed_at: null,
                steps: [
                  { number: 1, name: "Set up job", status: "completed", conclusion: "success" },
                  { number: 2, name: "Build", status: "completed", conclusion: "failure" },
                ],
              },
            ],
          },
        };
      }
      return { status: 404, body: {} };
    });

    const jobs = await getRunJobs(gh, "o", "r", 7);
    expect(jobs[0]?.steps).toEqual([
      { number: 1, name: "Set up job", status: "completed", conclusion: "success" },
      { number: 2, name: "Build", status: "completed", conclusion: "failure" },
    ]);
  });
});

describe("summarizeRunStages", () => {
  const mkRun = (over: Partial<import("../src/types").RunInfo> = {}) => ({
    id: 10,
    status: "completed" as const,
    conclusion: "success" as const,
    createdAt: "",
    updatedAt: "",
    url: "https://github.com/o/r/actions/runs/10",
    branch: "main",
    ...over,
  });

  const step = (number: number, name: string, status: "completed" | "in_progress" | "queued", conclusion: "success" | "failure" | "skipped" | null) => ({
    number,
    name,
    status,
    conclusion,
  });

  const fullJobs = () => [
    {
      name: "build",
      status: "completed" as const,
      conclusion: "success" as const,
      startedAt: null,
      completedAt: null,
      steps: [
        step(1, "Set up job", "completed", "success"),
        step(2, "Run actions/checkout@v4", "completed", "success"),
        step(3, 'Run if [ -f .site.json ]; then echo "ready=1"; fi', "completed", "success"),
        step(4, "Run node -e 'const m=require(\"./.site.json\")'", "completed", "success"),
        step(5, "Run actions/setup-node@v4", "completed", "success"),
        step(6, "Run pnpm/action-setup@v4", "completed", "skipped"),
        step(7, "Run oven-sh/setup-bun@v2", "completed", "skipped"),
        step(8, "Install", "completed", "success"),
        step(9, "Build", "completed", "success"),
        step(10, "Rewrite base path", "completed", "success"),
        step(11, "Run actions/configure-pages@v5", "completed", "success"),
        step(12, "Run actions/upload-pages-artifact@v3", "completed", "success"),
        step(13, "Post Run actions/setup-node@v4", "completed", "success"),
        step(14, "Post Run actions/checkout@v4", "completed", "success"),
        step(15, "Complete job", "completed", "success"),
      ],
    },
    {
      name: "deploy",
      status: "completed" as const,
      conclusion: "success" as const,
      startedAt: null,
      completedAt: null,
      steps: [
        step(1, "Set up job", "completed", "success"),
        step(2, "Run actions/deploy-pages@v4", "completed", "success"),
        step(3, "Complete job", "completed", "success"),
      ],
    },
  ];

  it("folds all 18 raw GitHub Actions steps into 3 completed stages and drops lifecycle/skipped steps", async () => {
    const { summarizeRunStages } = await import("../src/runs");
    const summary = summarizeRunStages(mkRun(), fullJobs());
    expect(summary.stages).toEqual([
      { id: "prepare", state: "ok" },
      { id: "render", state: "ok" },
      { id: "deploy", state: "ok" },
    ]);
    expect(summary.steps).toHaveLength(10);
    expect(summary.steps.map((s) => s.stepKey)).toEqual([
      "checkout",
      "config",
      "readConfig",
      "node",
      "install",
      "build",
      "rewrite",
      "pages",
      "upload",
      "deploy",
    ]);
    expect(summary.failedStage).toBeNull();
  });

  it("keeps completed earlier stages ok, marks the failing stage bad, and dims unreached stages", async () => {
    const { summarizeRunStages } = await import("../src/runs");
    const jobs = [
      {
        name: "build",
        status: "completed" as const,
        conclusion: "failure" as const,
        startedAt: null,
        completedAt: null,
        steps: [
          step(1, "Run actions/checkout@v4", "completed", "success"),
          step(2, "Install", "completed", "success"),
          step(3, "Build", "completed", "failure"),
          step(4, "Run actions/upload-pages-artifact@v3", "completed", "skipped"),
        ],
      },
    ];
    const summary = summarizeRunStages(mkRun({ conclusion: "failure" }), jobs);
    expect(summary.stages).toEqual([
      { id: "prepare", state: "ok" },
      { id: "render", state: "bad" },
      { id: "deploy", state: "dim" },
    ]);
    expect(summary.failedStage).toBe("render");
    expect(summary.failedStepKey).toBe("build");
    expect(summary.failureKind).toBe("build");
  });

  it("handles in-progress transitions and ignores queued deploy job while build is still running", async () => {
    const { summarizeRunStages } = await import("../src/runs");
    const running = mkRun({ status: "in_progress", conclusion: null });

    expect(summarizeRunStages(running, []).stages).toEqual([
      { id: "prepare", state: "run" },
      { id: "render", state: "idle" },
      { id: "deploy", state: "idle" },
    ]);

    expect(
      summarizeRunStages(running, [
        {
          name: "build",
          status: "in_progress",
          conclusion: null,
          startedAt: null,
          completedAt: null,
          steps: [
            step(1, "Run actions/checkout@v4", "completed", "success"),
            step(2, "Build", "in_progress", null),
          ],
        },
        {
          name: "deploy",
          status: "queued",
          conclusion: null,
          startedAt: null,
          completedAt: null,
          steps: [],
        },
      ]).stages,
    ).toEqual([
      { id: "prepare", state: "ok" },
      { id: "render", state: "run" },
      { id: "deploy", state: "idle" },
    ]);

    expect(
      summarizeRunStages(running, [
        {
          name: "build",
          status: "completed",
          conclusion: "success",
          startedAt: null,
          completedAt: null,
          steps: [step(1, "Build", "completed", "success")],
        },
      ]).stages,
    ).toEqual([
      { id: "prepare", state: "ok" },
      { id: "render", state: "ok" },
      { id: "deploy", state: "run" },
    ]);
  });

  it("classifies install failure, deploy failure, empty-jobs failure, skipped, and cancelled runs accurately", async () => {
    const { summarizeRunStages } = await import("../src/runs");

    const installFail = summarizeRunStages(mkRun({ conclusion: "failure" }), [
      {
        name: "build",
        status: "completed",
        conclusion: "failure",
        startedAt: null,
        completedAt: null,
        steps: [step(1, "Install", "completed", "failure")],
      },
    ]);
    expect(installFail.failureKind).toBe("install");
    expect(installFail.failedStage).toBe("render");

    const deployFail = summarizeRunStages(mkRun({ conclusion: "failure" }), [
      {
        name: "build",
        status: "completed",
        conclusion: "success",
        startedAt: null,
        completedAt: null,
        steps: [
          step(1, "Run actions/checkout@v4", "completed", "success"),
          step(2, "Build", "completed", "success"),
        ],
      },
      {
        name: "deploy",
        status: "completed",
        conclusion: "failure",
        startedAt: null,
        completedAt: null,
        steps: [step(1, "Run actions/deploy-pages@v4", "completed", "failure")],
      },
    ]);
    expect(deployFail.stages).toEqual([
      { id: "prepare", state: "ok" },
      { id: "render", state: "ok" },
      { id: "deploy", state: "bad" },
    ]);
    expect(deployFail.failedStage).toBe("deploy");
    expect(deployFail.failureKind).toBe("deploy");

    const emptyFail = summarizeRunStages(mkRun({ conclusion: "failure" }), []);
    expect(emptyFail.stages).toEqual([
      { id: "prepare", state: "bad" },
      { id: "render", state: "dim" },
      { id: "deploy", state: "dim" },
    ]);
    expect(emptyFail.failureKind).toBe("generic");

    // Cancelled after upload-pages-artifact (before deploy-pages) must NOT report deploy as ok
    const cancelledBeforeDeploy = summarizeRunStages(mkRun({ conclusion: "cancelled" }), [
      {
        name: "build",
        status: "completed",
        conclusion: "success",
        startedAt: null,
        completedAt: null,
        steps: [
          step(1, "Run actions/checkout@v4", "completed", "success"),
          step(2, "Build", "completed", "success"),
          step(3, "Run actions/configure-pages@v5", "completed", "success"),
          step(4, "Run actions/upload-pages-artifact@v3", "completed", "success"),
        ],
      },
      {
        name: "deploy",
        status: "completed",
        conclusion: "cancelled",
        startedAt: null,
        completedAt: null,
        steps: [],
      },
    ]);
    expect(cancelledBeforeDeploy.stages).toEqual([
      { id: "prepare", state: "ok" },
      { id: "render", state: "ok" },
      { id: "deploy", state: "dim" },
    ]);

    // Cancelled after Install with Build skipped must NOT report render as ok
    const cancelledMidRender = summarizeRunStages(mkRun({ conclusion: "cancelled" }), [
      {
        name: "build",
        status: "completed",
        conclusion: "cancelled",
        startedAt: null,
        completedAt: null,
        steps: [
          step(1, "Run actions/checkout@v4", "completed", "success"),
          step(2, "Install", "completed", "success"),
          step(3, "Build", "completed", "skipped"),
        ],
      },
    ]);
    expect(cancelledMidRender.stages).toEqual([
      { id: "prepare", state: "ok" },
      { id: "render", state: "dim" },
      { id: "deploy", state: "dim" },
    ]);

    // Skipped run is dimmed, not failed
    const skippedRun = summarizeRunStages(mkRun({ conclusion: "skipped" }), []);
    expect(skippedRun.stages).toEqual([
      { id: "prepare", state: "dim" },
      { id: "render", state: "dim" },
      { id: "deploy", state: "dim" },
    ]);
    expect(skippedRun.failedStage).toBeNull();
  });

  it("handles continue-on-error steps in success runs, reversed job ordering, and timed_out conclusions", async () => {
    const { getRunJobs, runStage, summarizeRunStages } = await import("../src/runs");

    // Success run with a continue-on-error failed step stays green
    const continueOnError = summarizeRunStages(mkRun({ conclusion: "success" }), [
      {
        name: "build",
        status: "completed",
        conclusion: "success",
        startedAt: null,
        completedAt: null,
        steps: [step(1, "Run optional-check", "completed", "failure")],
      },
    ]);
    expect(continueOnError.stages).toEqual([
      { id: "prepare", state: "ok" },
      { id: "render", state: "ok" },
      { id: "deploy", state: "ok" },
    ]);
    expect(continueOnError.failedStage).toBeNull();

    // Reversed [deploy, build] jobs still sort steps prepare -> render -> deploy
    const reversed = summarizeRunStages(mkRun({ conclusion: "success" }), [
      {
        name: "deploy",
        status: "completed",
        conclusion: "success",
        startedAt: null,
        completedAt: null,
        steps: [step(1, "Run actions/deploy-pages@v4", "completed", "success")],
      },
      {
        name: "build",
        status: "completed",
        conclusion: "success",
        startedAt: null,
        completedAt: null,
        steps: [
          step(1, "Run actions/checkout@v4", "completed", "success"),
          step(2, "Build", "completed", "success"),
        ],
      },
    ]);
    expect(reversed.steps.map((s) => s.stepKey)).toEqual(["checkout", "build", "deploy"]);

    // timed_out & startup_failure normalize to failure in getRunJobs; skipped maps to cancelled in runStage
    const { gh } = makeGitHub(() => ({
      body: {
        jobs: [
          {
            name: "deploy",
            status: "completed",
            conclusion: "timed_out",
            started_at: null,
            completed_at: null,
            steps: [{ number: 1, name: "Run actions/deploy-pages@v4", status: "completed", conclusion: "timed_out" }],
          },
        ],
      },
    }));
    const jobs = await getRunJobs(gh, "o", "r", 99);
    expect(jobs[0]?.conclusion).toBe("failure");
    expect(jobs[0]?.steps[0]?.conclusion).toBe("failure");
    expect(runStage(mkRun({ conclusion: "skipped" }), [])).toBe("cancelled");
  });

  it("never exposes raw commands for unrecognized steps and keeps failed lifecycle steps", async () => {
    const { classifyRunStep } = await import("../src/runs");
    expect(classifyRunStep("build", "Run some-weird-shell --secret=$TOKEN")).toEqual({
      stage: "prepare",
      stepKey: "other",
    });
    expect(classifyRunStep("deploy", "Run custom-deploy-step")).toEqual({
      stage: "deploy",
      stepKey: "other",
    });
    expect(classifyRunStep("build", "Set up job", false, false)).toBeNull();
    expect(classifyRunStep("build", "Set up job", false, true)).toEqual({
      stage: "prepare",
      stepKey: "other",
    });
  });
});
