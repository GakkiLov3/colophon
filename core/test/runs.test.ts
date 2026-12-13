import { describe, expect, it } from "vitest";
import { getRunForCommit, waitForCommitRun } from "../src/runs";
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
      if (call.path === "/repos/o/r/actions/runs/7/jobs") {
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
