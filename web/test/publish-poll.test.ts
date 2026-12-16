import assert from "node:assert/strict";
import test from "node:test";
import type { RunInfo, RunJob } from "@colophon/core";
import { pollPublishRun } from "../src/lib/publish-poll.ts";

function run(id: number, status: RunInfo["status"], conclusion: RunInfo["conclusion"] = null): RunInfo {
  return {
    id,
    status,
    conclusion,
    createdAt: "2026-12-17T00:00:00Z",
    updatedAt: "2026-12-17T00:00:00Z",
    url: "https://github.com/example/actions/runs/1",
    branch: "main",
  };
}

function job(name: string, status: RunJob["status"], conclusion: RunJob["conclusion"] = null): RunJob {
  return { name, status, conclusion, startedAt: null, completedAt: null, steps: [] };
}

const stageOf = (r: RunInfo, jobs: RunJob[]): "queued" | "building" | "deploying" | "done" | "failed" | "cancelled" => {
  if (r.status === "completed") return r.conclusion === "success" ? "done" : "failed";
  if (jobs.some((j) => /build/i.test(j.name) && j.status === "in_progress")) return "building";
  return "queued";
};

function clock() {
  let now = 0;
  return {
    now: () => now,
    sleep: async (ms: number) => {
      now += ms;
    },
    advance: (ms: number) => {
      now += ms;
    },
  };
}

test("pollPublishRun reports building → done and tolerates initial lookup errors", async () => {
  const c = clock();
  let initialCalls = 0;
  let detailCalls = 0;
  const stages: string[] = [];
  const result = await pollPublishRun({
    sha: "abc",
    now: c.now,
    sleep: c.sleep,
    intervalMs: 10,
    getRunForCommit: async () => {
      initialCalls += 1;
      if (initialCalls === 1) throw new Error("temporary network error");
      return run(7, "in_progress");
    },
    stageOf,
    getRunJobs: async () => [job("build", "in_progress")],
    getRun: async () => {
      detailCalls += 1;
      return detailCalls === 1 ? run(7, "in_progress") : run(7, "completed", "success");
    },
    onProgress: ({ stage }) => stages.push(stage),
  });
  assert.equal(initialCalls, 2);
  assert.equal(result.cancelled, false);
  assert.equal(result.warning, undefined);
  assert.equal(result.stage, "done");
  assert.deepEqual(stages, ["building", "building", "done"]);
});

test("pollPublishRun returns no_run warning instead of throwing when the run never appears", async () => {
  const c = clock();
  let calls = 0;
  const result = await pollPublishRun({
    sha: "abc",
    now: c.now,
    sleep: c.sleep,
    startTimeoutMs: 3000,
    getRunForCommit: async () => {
      calls += 1;
      throw new Error("offline");
    },
    stageOf,
    getRunJobs: async () => [],
    getRun: async () => run(1, "in_progress"),
  });
  assert.equal(result.warning, "no_run");
  assert.equal(result.run, null);
  assert.equal(calls, 3);
});

test("pollPublishRun gives up after consecutive poll failures and returns poll_error", async () => {
  const c = clock();
  const stages: string[] = [];
  const result = await pollPublishRun({
    sha: "abc",
    now: c.now,
    sleep: c.sleep,
    intervalMs: 10,
    maxConsecutiveFailures: 3,
    getRunForCommit: async () => run(1, "in_progress"),
    stageOf,
    getRunJobs: async () => [job("build", "in_progress")],
    getRun: async () => {
      throw new Error("rate limited");
    },
    onProgress: ({ stage }) => stages.push(stage),
  });
  assert.equal(result.warning, "poll_error");
  assert.equal(result.stage, "building");
  assert.deepEqual(stages, ["building", "building", "building", "building"]);
});

test("pollPublishRun stops at the deadline with poll_timeout", async () => {
  const c = clock();
  let getRunCalls = 0;
  const result = await pollPublishRun({
    sha: "abc",
    now: c.now,
    sleep: c.sleep,
    intervalMs: 100,
    pollTimeoutMs: 250,
    getRunForCommit: async () => run(1, "in_progress"),
    stageOf,
    getRunJobs: async () => [],
    getRun: async () => {
      getRunCalls += 1;
      c.advance(0);
      return run(1, "in_progress");
    },
  });
  assert.equal(result.warning, "poll_timeout");
  assert.equal(result.stage, "queued");
  assert.ok(getRunCalls >= 2);
});

test("pollPublishRun tolerates job fetch errors on both progress and final reads", async () => {
  const c = clock();
  let detail = 0;
  const result = await pollPublishRun({
    sha: "abc",
    now: c.now,
    sleep: c.sleep,
    intervalMs: 10,
    getRunForCommit: async () => run(1, "in_progress"),
    stageOf,
    getRunJobs: async () => {
      throw new Error("jobs API down");
    },
    getRun: async () => {
      detail += 1;
      return detail === 1 ? run(1, "in_progress") : run(1, "completed", "success");
    },
  });
  assert.equal(result.warning, undefined);
  assert.equal(result.stage, "done");
});

test("pollPublishRun preserves failed conclusion and stops immediately when cancelled", async () => {
  const c = clock();
  const failed = await pollPublishRun({
    sha: "abc",
    now: c.now,
    sleep: c.sleep,
    getRunForCommit: async () => run(2, "completed", "failure"),
    stageOf,
    getRunJobs: async () => [job("build", "completed", "failure")],
    getRun: async () => run(2, "completed", "success"),
  });
  assert.equal(failed.stage, "failed");
  assert.equal(failed.warning, undefined);

  let progressed = false;
  const cancelled = await pollPublishRun({
    sha: "abc",
    now: c.now,
    sleep: c.sleep,
    intervalMs: 10,
    getRunForCommit: async () => run(3, "in_progress"),
    stageOf,
    getRunJobs: async () => [],
    getRun: async () => run(3, "completed", "success"),
    isCancelled: () => progressed,
    onProgress: () => {
      progressed = true;
    },
  });
  assert.equal(cancelled.cancelled, true);
  assert.equal(cancelled.warning, undefined);
});
