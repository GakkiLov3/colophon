#!/usr/bin/env node
// Verify that an existing remote GitHub release tag (annotated or lightweight) points to the
// exact commit SHA being built, preventing workflow_dispatch from overwriting an older tag's release.
// Usage: node scripts/verify-release-tag.mjs --tag vX.Y.Z --sha <40-hex-sha> [--repo owner/name]
import path from "node:path";
import { fileURLToPath } from "node:url";

const TAG_RE = /^v\d+\.\d+\.\d+$/;
const SHA_RE = /^[0-9a-f]{40}$/i;
const REPO_RE = /^[^/\s]+\/[^/\s]+$/;
const MAX_TAG_DEREF_DEPTH = 5;

function buildHeaders(token) {
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "colophon-release-workflow",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchJson(url, { headers, fetchImpl }) {
  const res = await fetchImpl(url, { headers });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`GitHub API ${res.status} for ${url}${body ? `: ${body.slice(0, 200)}` : ""}`);
  }
  return res.json();
}

/**
 * Resolve `refs/tags/<tag>` on GitHub (dereferencing annotated tag objects to their commit SHA).
 * - If the tag does not exist remotely, returns `{ exists: false, resolvedSha: null }`.
 * - If the tag exists and points to `expectedSha`, returns `{ exists: true, resolvedSha }`.
 * - If the tag exists and points to a different commit (or a non-commit object), throws.
 */
export async function verifyTagCommit({
  tag,
  expectedSha,
  repo,
  apiUrl = "https://api.github.com",
  token = "",
  fetchImpl = globalThis.fetch,
}) {
  if (!TAG_RE.test(String(tag ?? ""))) {
    throw new Error(`Invalid release tag "${tag}": expected vX.Y.Z`);
  }
  if (!SHA_RE.test(String(expectedSha ?? ""))) {
    throw new Error(`Invalid commit SHA "${expectedSha}": expected 40-char hex SHA`);
  }
  if (!REPO_RE.test(String(repo ?? ""))) {
    throw new Error(`Invalid repository "${repo}": expected owner/repo`);
  }

  const base = apiUrl.replace(/\/+$/, "");
  const headers = buildHeaders(token);
  const expected = expectedSha.toLowerCase();

  // Use matching-refs instead of git/ref so sibling prefix tags (e.g. v1.0.2-desktop-preview.1)
  // never trigger ambiguous responses; filter for an exact refs/tags/<tag> match.
  const refsUrl = `${base}/repos/${repo}/git/matching-refs/tags/${encodeURIComponent(tag)}`;
  const refs = await fetchJson(refsUrl, { headers, fetchImpl });
  if (!Array.isArray(refs)) {
    throw new Error(`Unexpected response from ${refsUrl}: expected an array`);
  }

  const exactRef = `refs/tags/${tag}`;
  const match = refs.find((entry) => entry && entry.ref === exactRef);
  if (!match) {
    return { exists: false, tag, expectedSha: expected, resolvedSha: null };
  }

  let obj = match.object;
  let depth = 0;
  while (obj && obj.type === "tag") {
    depth += 1;
    if (depth > MAX_TAG_DEREF_DEPTH) {
      throw new Error(`Tag ${tag} exceeded maximum annotated-tag dereference depth (${MAX_TAG_DEREF_DEPTH})`);
    }
    if (!SHA_RE.test(String(obj.sha ?? ""))) {
      throw new Error(`Tag ${tag} returned invalid tag object SHA "${obj.sha}"`);
    }
    const tagObj = await fetchJson(`${base}/repos/${repo}/git/tags/${encodeURIComponent(obj.sha)}`, {
      headers,
      fetchImpl,
    });
    obj = tagObj?.object;
  }

  if (!obj || obj.type !== "commit" || !SHA_RE.test(String(obj.sha ?? ""))) {
    throw new Error(`Existing tag ${tag} does not resolve to a commit (type=${obj?.type ?? "unknown"})`);
  }

  const resolvedSha = obj.sha.toLowerCase();
  if (resolvedSha !== expected) {
    throw new Error(
      `Existing tag ${tag} points to ${resolvedSha}, which does not match build commit ${expected}. Re-run from refs/tags/${tag} or bump to a new version.`,
    );
  }

  return { exists: true, tag, expectedSha: expected, resolvedSha };
}

function readFlag(args, name) {
  const idx = args.indexOf(name);
  if (idx < 0) return "";
  return args[idx + 1] ?? "";
}

async function main() {
  const args = process.argv.slice(2);
  const tag = readFlag(args, "--tag");
  const expectedSha = readFlag(args, "--sha") || process.env.GITHUB_SHA || "";
  const repo = readFlag(args, "--repo") || process.env.GITHUB_REPOSITORY || "";
  const apiUrl = readFlag(args, "--api-url") || process.env.GITHUB_API_URL || "https://api.github.com";
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "";

  const result = await verifyTagCommit({ tag, expectedSha, repo, apiUrl, token });
  if (result.exists) {
    console.log(`verify-release-tag: ${result.tag} matches commit ${result.resolvedSha}`);
  } else {
    console.log(`verify-release-tag: ${result.tag} does not exist yet (will target ${result.expectedSha})`);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(`::error::${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
