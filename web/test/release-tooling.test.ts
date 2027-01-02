import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  VERSION_TARGETS,
  prependChangelogSkeleton,
  renderReleaseNotes,
  validateVersion,
} from "../../scripts/bump-version-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const readRepo = (rel: string) => readFileSync(path.join(root, rel), "utf8");

test("validateVersion accepts X.Y.Z with optional v prefix and rejects invalid inputs", () => {
  assert.equal(validateVersion("1.0.4"), "1.0.4");
  assert.equal(validateVersion("v2.10.3"), "2.10.3");
  assert.throws(() => validateVersion("1.0"), /Invalid version/);
  assert.throws(() => validateVersion("1.0.4-beta.1"), /Invalid version/);
  assert.throws(() => validateVersion(""), /Invalid version/);
});

test("every VERSION_TARGETS rule matches cleanly against live repo files and bumps in memory", () => {
  assert.equal(VERSION_TARGETS.length, 13);
  for (const target of VERSION_TARGETS) {
    const before = readRepo(target.path);
    const after = target.update(before, "9.8.7");
    assert.notEqual(after, before, `${target.path} must update when version changes`);
    assert.ok(after.includes("9.8.7"), `${target.path} must contain the new version`);
  }
  // Cargo.lock must only touch the colophon-desktop package block, not unrelated crates.
  const lockBefore = readRepo("desktop/src-tauri/Cargo.lock");
  const lockTarget = VERSION_TARGETS.find((t) => t.path === "desktop/src-tauri/Cargo.lock")!;
  const lockAfter = lockTarget.update(lockBefore, "9.8.7");
  assert.equal((lockAfter.match(/version = "9\.8\.7"/g) ?? []).length, 1);
  assert.ok(lockAfter.includes('name = "colophon-desktop"\nversion = "9.8.7"'));
});

test("prependChangelogSkeleton adds an entry once and preserves existing entries", () => {
  const existing = [{ id: "1.0.3", version: "1.0.3" }];
  const first = prependChangelogSkeleton(existing, "1.0.4", "2027-01-02T00:00:00Z");
  assert.equal(first.added, true);
  assert.equal(first.entries.length, 2);
  assert.equal(first.entries[0]?.version, "1.0.4");
  const duplicate = prependChangelogSkeleton(first.entries, "1.0.4", "2027-01-02T00:00:00Z");
  assert.equal(duplicate.added, false);
  assert.equal(duplicate.entries.length, 2);
});

test("renderReleaseNotes renders real changelog entry and rejects missing or placeholder entries", () => {
  const corePkg = JSON.parse(readRepo("core/package.json")) as { version: string };
  const changelog = JSON.parse(readRepo("web/public/changelog.json")) as unknown[];
  const notes = renderReleaseNotes(changelog, corePkg.version);
  assert.ok(notes.includes(`## Colophon ${corePkg.version}`));
  assert.ok(notes.includes("SHA256SUMS.txt"));
  assert.ok(notes.includes("gh attestation verify <installer-file> -R GakkiLov3/colophon"));

  assert.throws(() => renderReleaseNotes(changelog, "9.9.9"), /not found/);
  const { entries } = prependChangelogSkeleton(changelog, "9.9.9", "2027-01-02T00:00:00Z");
  assert.throws(() => renderReleaseNotes(entries, "9.9.9"), /placeholder TODO/);
});

test("CI and release workflows enforce concurrency, pinned attestations, and least-privilege checkout", () => {
  const ci = readRepo(".github/workflows/ci.yml");
  assert.ok(ci.includes("cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}"));

  const release = readRepo(".github/workflows/release.yml");
  assert.ok(release.includes("cancel-in-progress: false"));
  assert.ok(release.includes("persist-credentials: false"));
  assert.ok(release.includes("actions/attest-build-provenance@"));
  assert.ok(release.includes("node scripts/release-notes.mjs"));

  const preview = readRepo(".github/workflows/desktop-preview.yml");
  assert.ok(preview.includes("actions/attest-build-provenance@"));
});
