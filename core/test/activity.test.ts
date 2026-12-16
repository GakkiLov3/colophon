import { describe, expect, it } from "vitest";
import { getSiteActivity } from "../src/activity";
import { makeGitHub, site } from "./helpers";

interface CommitStub {
  sha: string;
  login?: string | null;
  authorDate?: string;
  committerDate?: string;
}

function item(commit: CommitStub) {
  return {
    sha: commit.sha,
    author: commit.login === undefined ? null : { login: commit.login },
    commit: {
      author: commit.authorDate ? { date: commit.authorDate } : null,
      committer: commit.committerDate ? { date: commit.committerDate } : null,
    },
  };
}

const now = new Date("2026-12-16T12:00:00Z");
const recent = "2026-12-10T08:00:00Z";
const older = "2026-01-05T08:00:00Z";

describe("getSiteActivity", () => {
  it("returns owner-authored commits in the last year, filtered by author login and sorted newest first", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith(`/repos/${site.owner}/${site.repo}/commits?`)) {
        return {
          body: [
            item({ sha: "b", login: site.owner, authorDate: recent }),
            item({ sha: "c", login: "someone-else", authorDate: recent }),
            item({ sha: "d", login: null, authorDate: recent }),
            item({ sha: "a", login: site.owner.toUpperCase(), authorDate: older }),
            item({ sha: "e", login: site.owner, authorDate: "2025-01-01T00:00:00Z" }),
          ],
        };
      }
      return { status: 404, body: {} };
    });

    const result = await getSiteActivity(gh, site, { now });
    expect(result).toEqual({
      commits: [
        { sha: "b", authoredAt: recent },
        { sha: "a", authoredAt: older },
      ],
      truncated: false,
    });

    const url = new URL(calls[0]!.path, "https://api.github.com");
    expect(url.searchParams.get("sha")).toBe(site.branch);
    expect(url.searchParams.get("since")).toBe("2025-12-16T12:00:00.000Z");
    expect(url.searchParams.get("until")).toBe("2026-12-16T12:00:00.000Z");
    expect(url.searchParams.get("per_page")).toBe("100");
    expect(url.searchParams.get("page")).toBe("1");
  });

  it("excludes commits authored after the current time even if the API returns them", async () => {
    const { gh, calls } = makeGitHub(() => ({
      body: [
        item({ sha: "future", login: site.owner, authorDate: "2027-06-01T00:00:00Z" }),
        item({ sha: "boundary", login: site.owner, authorDate: "2026-12-16T12:00:00Z" }),
        item({ sha: "now-past", login: site.owner, authorDate: "2026-12-16T11:59:59Z" }),
      ],
    }));
    const result = await getSiteActivity(gh, site, { now });
    expect(result.commits.map((commit) => commit.sha)).toEqual(["boundary", "now-past"]);
    const url = new URL(calls[0]!.path, "https://api.github.com");
    expect(url.searchParams.get("until")).toBe(now.toISOString());
  });

  it("falls back to committer date when author date is missing or invalid and skips undated commits", async () => {
    const { gh } = makeGitHub(() => ({
      body: [
        item({ sha: "a", login: site.owner, committerDate: "2026-11-01T00:00:00Z" }),
        { sha: "empty", author: { login: site.owner }, commit: { author: { date: "" }, committer: { date: "2026-11-02T00:00:00Z" } } },
        { sha: "bad", author: { login: site.owner }, commit: { author: { date: "not-a-date" }, committer: { date: "2026-11-03T00:00:00Z" } } },
        item({ sha: "b", login: site.owner }),
      ],
    }));
    const result = await getSiteActivity(gh, site, { now });
    expect(result.commits).toEqual([
      { sha: "bad", authoredAt: "2026-11-03T00:00:00Z" },
      { sha: "empty", authoredAt: "2026-11-02T00:00:00Z" },
      { sha: "a", authoredAt: "2026-11-01T00:00:00Z" },
    ]);
  });

  it("compares the since window as instants, not raw offset strings", async () => {
    const { gh } = makeGitHub(() => ({
      body: [
        item({ sha: "old-offset", login: site.owner, authorDate: "2025-12-16T19:00:00+08:00" }),
        item({ sha: "boundary", login: site.owner, authorDate: "2025-12-16T12:00:00+00:00" }),
        item({ sha: "new-offset", login: site.owner, authorDate: "2025-12-16T20:01:00+08:00" }),
      ],
    }));
    const result = await getSiteActivity(gh, site, { now });
    expect(result.commits.map((commit) => commit.sha)).toEqual(["new-offset", "boundary"]);
  });

  it("paginates until a short page and dedupes shas", async () => {
    const page1 = Array.from({ length: 100 }, (_, index) =>
      item({ sha: `p1-${index}`, login: site.owner, authorDate: recent }),
    );
    const page2 = [
      item({ sha: "p1-0", login: site.owner, authorDate: recent }),
      item({ sha: "p2-1", login: site.owner, authorDate: older }),
    ];
    const { gh, calls } = makeGitHub((call) => {
      const url = new URL(call.path, "https://api.github.com");
      const page = url.searchParams.get("page");
      return { body: page === "1" ? page1 : page2 };
    });
    const result = await getSiteActivity(gh, site, { now });
    expect(calls).toHaveLength(2);
    expect(result.truncated).toBe(false);
    expect(result.commits).toHaveLength(101);
  });

  it("marks truncated when hitting maxPages with full pages", async () => {
    const full = Array.from({ length: 100 }, (_, index) =>
      item({ sha: `s-${index}`, login: site.owner, authorDate: recent }),
    );
    const { gh, calls } = makeGitHub((call) => {
      const page = new URL(call.path, "https://api.github.com").searchParams.get("page");
      return {
        body: Array.from({ length: 100 }, (_, index) =>
          item({ sha: `s-${page}-${index}`, login: site.owner, authorDate: recent }),
        ),
      };
    });
    const result = await getSiteActivity(gh, site, { now, maxPages: 3 });
    expect(calls).toHaveLength(4);
    expect(result.truncated).toBe(true);
    expect(result.commits).toHaveLength(300);
  });

  it("does not mark truncated when the maxPages-th page is exactly the last page", async () => {
    const { gh, calls } = makeGitHub((call) => {
      const page = Number(new URL(call.path, "https://api.github.com").searchParams.get("page"));
      return {
        body:
          page <= 2
            ? Array.from({ length: 100 }, (_, index) =>
                item({ sha: `s-${page}-${index}`, login: site.owner, authorDate: recent }),
              )
            : [],
      };
    });
    const result = await getSiteActivity(gh, site, { now, maxPages: 2 });
    expect(calls).toHaveLength(3);
    expect(result.truncated).toBe(false);
    expect(result.commits).toHaveLength(200);
  });

  it("returns an empty activity list for an empty repo history", async () => {
    const { gh } = makeGitHub(() => ({ body: [] }));
    expect(await getSiteActivity(gh, site, { now })).toEqual({ commits: [], truncated: false });
  });

  it("propagates API failures", async () => {
    const { gh } = makeGitHub(() => ({ status: 403, body: { message: "rate limited" } }));
    await expect(getSiteActivity(gh, site, { now })).rejects.toThrow();
  });
});
