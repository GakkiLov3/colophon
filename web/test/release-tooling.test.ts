import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  VERSION_TARGETS,
  prependChangelogSkeleton,
  renderReleaseNotes,
  validateVersion,
} from "../../scripts/bump-version-lib.mjs";
import { stageReleaseArtifacts } from "../../scripts/stage-release-artifacts.mjs";
import { verifyTagCommit } from "../../scripts/verify-release-tag.mjs";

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

test("stageReleaseArtifacts flattens nested Tauri bundles and writes valid SHA256SUMS.txt", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "colophon-stage-test-"));
  try {
    const rawDir = path.join(tmp, "raw");
    const outDir = path.join(tmp, "flat");
    const samples: Record<string, string> = {
      "colophon-desktop-macos-universal/Colophon_1.0.3_universal.dmg": "dmg-payload-bytes",
      "colophon-desktop-windows-x64/msi/Colophon_1.0.3_x64_en-US.msi": "msi-payload-bytes",
      "colophon-desktop-windows-x64/nsis/Colophon_1.0.3_x64-setup.exe": "nsis-payload-bytes",
      "colophon-desktop-linux-x64/deb/colophon-desktop_1.0.3_amd64.deb": "deb-payload-bytes",
      "colophon-desktop-linux-x64/appimage/colophon-desktop_1.0.3_amd64.AppImage": "appimage-payload-bytes",
    };
    for (const [rel, body] of Object.entries(samples)) {
      const full = path.join(rawDir, rel);
      mkdirSync(path.dirname(full), { recursive: true });
      writeFileSync(full, body, "utf8");
    }

    const result = await stageReleaseArtifacts({ inputDir: rawDir, outputDir: outDir });
    assert.equal(result.files.length, 5);

    // Output directory must contain only flat regular files (no msi/, nsis/, deb/, appimage/ subdirectories).
    const entries = readdirSync(outDir, { withFileTypes: true });
    assert.equal(entries.length, 6);
    for (const entry of entries) {
      assert.equal(entry.isFile(), true, `Expected flat file in outputDir, found non-file: ${entry.name}`);
    }

    // Checksums must match expected SHA-256 values and pass native checksum verification.
    const sums = readFileSync(path.join(outDir, "SHA256SUMS.txt"), "utf8");
    const lines = sums.trim().split("\n");
    assert.equal(lines.length, 5);
    for (const [rel, body] of Object.entries(samples)) {
      const name = path.basename(rel);
      const expectedHex = createHash("sha256").update(body).digest("hex");
      assert.ok(lines.includes(`${expectedHex}  ${name}`), `Missing checksum line for ${name}`);
    }

    // Cross-check GNU sha256sum / macOS shasum -a 256 compatibility.
    const verifier = process.platform === "darwin" ? ["shasum", ["-a", "256", "-c", "SHA256SUMS.txt"]] : ["sha256sum", ["-c", "SHA256SUMS.txt"]];
    execFileSync(verifier[0] as string, verifier[1] as string[], { cwd: outDir, stdio: "pipe" });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("stageReleaseArtifacts rejects empty inputs, collisions, reserved names, symlinks, and overlapping paths", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "colophon-stage-err-"));
  try {
    const emptyDir = path.join(tmp, "empty");
    mkdirSync(emptyDir, { recursive: true });
    await assert.rejects(() => stageReleaseArtifacts({ inputDir: emptyDir, outputDir: path.join(tmp, "out-empty") }), /No installer files/);

    const dupDir = path.join(tmp, "dup");
    mkdirSync(path.join(dupDir, "a"), { recursive: true });
    mkdirSync(path.join(dupDir, "b"), { recursive: true });
    writeFileSync(path.join(dupDir, "a/same.dmg"), "1");
    writeFileSync(path.join(dupDir, "b/same.dmg"), "2");
    await assert.rejects(() => stageReleaseArtifacts({ inputDir: dupDir, outputDir: path.join(tmp, "out-dup") }), /Duplicate artifact filename/);

    const reservedDir = path.join(tmp, "reserved");
    mkdirSync(reservedDir, { recursive: true });
    writeFileSync(path.join(reservedDir, "SHA256SUMS.txt"), "bad");
    await assert.rejects(() => stageReleaseArtifacts({ inputDir: reservedDir, outputDir: path.join(tmp, "out-reserved") }), /reserved checksum filename/);

    const symDir = path.join(tmp, "sym");
    mkdirSync(symDir, { recursive: true });
    writeFileSync(path.join(tmp, "outside.txt"), "secret");
    symlinkSync(path.join(tmp, "outside.txt"), path.join(symDir, "link.dmg"));
    await assert.rejects(() => stageReleaseArtifacts({ inputDir: symDir, outputDir: path.join(tmp, "out-sym") }), /symlink/);

    await assert.rejects(() => stageReleaseArtifacts({ inputDir: emptyDir, outputDir: emptyDir }), /disjoint/);
    await assert.rejects(() => stageReleaseArtifacts({ inputDir: emptyDir, outputDir: path.join(emptyDir, "nested") }), /disjoint/);

    // Child directory starting with ".." (e.g. "..incoming") must still be treated as nested.
    const dotDotChild = path.join(tmp, "parent", "..incoming");
    mkdirSync(dotDotChild, { recursive: true });
    writeFileSync(path.join(dotDotChild, "keep.dmg"), "precious");
    await assert.rejects(
      () => stageReleaseArtifacts({ inputDir: dotDotChild, outputDir: path.join(tmp, "parent") }),
      /disjoint/,
    );
    assert.equal(readFileSync(path.join(dotDotChild, "keep.dmg"), "utf8"), "precious");

    // Symlinked ancestor aliasing inputDir must be detected before cleaning outputDir.
    const workDir = path.join(tmp, "work");
    const rawInside = path.join(workDir, "raw");
    mkdirSync(rawInside, { recursive: true });
    writeFileSync(path.join(rawInside, "real.dmg"), "intact");
    symlinkSync(workDir, path.join(tmp, "work-alias"));
    await assert.rejects(
      () => stageReleaseArtifacts({ inputDir: rawInside, outputDir: path.join(tmp, "work-alias", "raw") }),
      /disjoint/,
    );
    await assert.rejects(
      () => stageReleaseArtifacts({ inputDir: rawInside, outputDir: path.join(tmp, "work-alias", "raw", "nested-new") }),
      /disjoint/,
    );
    assert.equal(readFileSync(path.join(rawInside, "real.dmg"), "utf8"), "intact");

    // Direct symlink as outputDir must be refused.
    symlinkSync(path.join(tmp, "out-target"), path.join(tmp, "out-link"));
    await assert.rejects(
      () => stageReleaseArtifacts({ inputDir: rawInside, outputDir: path.join(tmp, "out-link") }),
      /symlink as outputDir/,
    );

    // Checksum filename must be a single safe filename without path traversal or separators.
    for (const badChecksum of ["", ".", "..", "../raw/real.dmg", "./real.dmg", "sub/SHA256SUMS.txt", "sub\\SHA256SUMS.txt", "bad\nname"]) {
      await assert.rejects(
        () => stageReleaseArtifacts({ inputDir: rawInside, outputDir: path.join(tmp, "out-bad-checksum"), checksumFile: badChecksum }),
        /Invalid checksumFile/,
      );
    }
    assert.equal(readFileSync(path.join(rawInside, "real.dmg"), "utf8"), "intact");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("verifyTagCommit validates absent, lightweight, annotated, prefix-sibling, mismatched, and error cases", async () => {
  const shaA = "a".repeat(40);
  const shaB = "b".repeat(40);
  const tagObjSha = "c".repeat(40);
  const repo = "GakkiLov3/colophon";

  const mockFetch = (routes: Record<string, { status?: number; body: unknown }>) =>
    async (url: string) => {
      const hit = routes[url];
      if (!hit) {
        return { ok: false, status: 404, text: async () => "not found", json: async () => ({}) };
      }
      const status = hit.status ?? 200;
      return {
        ok: status >= 200 && status < 300,
        status,
        text: async () => JSON.stringify(hit.body),
        json: async () => hit.body,
      };
    };

  // Absent tag (empty matching-refs array) -> allowed for new release creation.
  const absent = await verifyTagCommit({
    tag: "v1.0.4",
    expectedSha: shaA,
    repo,
    fetchImpl: mockFetch({
      "https://api.github.com/repos/GakkiLov3/colophon/git/matching-refs/tags/v1.0.4": { body: [] },
    }),
  });
  assert.deepEqual(absent, { exists: false, tag: "v1.0.4", expectedSha: shaA, resolvedSha: null });

  // Prefix sibling tag (e.g. v1.0.2-desktop-preview.1) must not match v1.0.2.
  const siblingOnly = await verifyTagCommit({
    tag: "v1.0.2",
    expectedSha: shaA,
    repo,
    fetchImpl: mockFetch({
      "https://api.github.com/repos/GakkiLov3/colophon/git/matching-refs/tags/v1.0.2": {
        body: [{ ref: "refs/tags/v1.0.2-desktop-preview.1", object: { type: "commit", sha: shaB } }],
      },
    }),
  });
  assert.equal(siblingOnly.exists, false);

  // Lightweight tag matching expected SHA (case-insensitive) -> allowed.
  const lightOk = await verifyTagCommit({
    tag: "v1.0.3",
    expectedSha: shaA.toUpperCase(),
    repo,
    fetchImpl: mockFetch({
      "https://api.github.com/repos/GakkiLov3/colophon/git/matching-refs/tags/v1.0.3": {
        body: [{ ref: "refs/tags/v1.0.3", object: { type: "commit", sha: shaA } }],
      },
    }),
  });
  assert.deepEqual(lightOk, { exists: true, tag: "v1.0.3", expectedSha: shaA, resolvedSha: shaA });

  // Annotated tag dereferenced to matching commit -> allowed.
  const annotatedOk = await verifyTagCommit({
    tag: "v1.0.3",
    expectedSha: shaA,
    repo,
    fetchImpl: mockFetch({
      "https://api.github.com/repos/GakkiLov3/colophon/git/matching-refs/tags/v1.0.3": {
        body: [{ ref: "refs/tags/v1.0.3", object: { type: "tag", sha: tagObjSha } }],
      },
      [`https://api.github.com/repos/GakkiLov3/colophon/git/tags/${tagObjSha}`]: {
        body: { sha: tagObjSha, object: { type: "commit", sha: shaA } },
      },
    }),
  });
  assert.deepEqual(annotatedOk, { exists: true, tag: "v1.0.3", expectedSha: shaA, resolvedSha: shaA });

  // Annotated tag dereferenced to a different commit -> rejected.
  await assert.rejects(
    () =>
      verifyTagCommit({
        tag: "v1.0.3",
        expectedSha: shaB,
        repo,
        fetchImpl: mockFetch({
          "https://api.github.com/repos/GakkiLov3/colophon/git/matching-refs/tags/v1.0.3": {
            body: [{ ref: "refs/tags/v1.0.3", object: { type: "tag", sha: tagObjSha } }],
          },
          [`https://api.github.com/repos/GakkiLov3/colophon/git/tags/${tagObjSha}`]: {
            body: { sha: tagObjSha, object: { type: "commit", sha: shaA } },
          },
        }),
      }),
    /does not match build commit/,
  );

  // API error must never be treated as "tag does not exist".
  await assert.rejects(
    () =>
      verifyTagCommit({
        tag: "v1.0.3",
        expectedSha: shaA,
        repo,
        fetchImpl: mockFetch({
          "https://api.github.com/repos/GakkiLov3/colophon/git/matching-refs/tags/v1.0.3": {
            status: 500,
            body: { message: "boom" },
          },
        }),
      }),
    /GitHub API 500/,
  );
});

test("CI and release workflows enforce concurrency, tag parity, Pages gating, flat checksums, and pinned targets", () => {
  const ci = readRepo(".github/workflows/ci.yml");
  assert.ok(ci.includes("cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}"));

  const release = readRepo(".github/workflows/release.yml");
  assert.ok(release.includes("cancel-in-progress: false"));
  assert.ok(release.includes("persist-credentials: false"));
  assert.ok(release.includes("actions/attest-build-provenance@"));
  assert.ok(release.includes("node scripts/release-notes.mjs"));
  const tagVerifyMatches = release.match(/node scripts\/verify-release-tag\.mjs --tag "\$\{TAG\}" --sha "\$\{GITHUB_SHA\}"/g) ?? [];
  assert.equal(tagVerifyMatches.length, 2, "release.yml must verify tag SHA both in verify and inside serialized publish-release");
  assert.ok(release.includes("group: publish-release-${{ needs.verify.outputs.tag }}"));
  assert.ok(release.includes("group: deploy-pages-production"));
  assert.ok(release.includes("needs: [verify, build-desktop, deploy-pages]"));
  assert.ok(release.includes("node scripts/stage-release-artifacts.mjs --in release-artifacts-raw --out release-artifacts"));
  assert.ok(!release.includes("sha256sum *"), "release.yml must flatten nested installer bundles instead of running sha256sum *");
  assert.ok(!release.includes("merge-multiple: true"), "release.yml must download artifacts separately before flattening to detect collisions");
  assert.ok(release.includes('--target "${GITHUB_SHA}"'));

  const preview = readRepo(".github/workflows/desktop-preview.yml");
  assert.ok(preview.includes("actions/attest-build-provenance@"));
  assert.ok(preview.includes("node scripts/stage-release-artifacts.mjs --in release-artifacts-raw --out release-artifacts"));
  assert.ok(!preview.includes("sha256sum *"), "desktop-preview.yml must flatten nested installer bundles instead of running sha256sum *");
  assert.ok(!preview.includes("merge-multiple: true"), "desktop-preview.yml must download artifacts separately before flattening");
  assert.ok(preview.includes('--target "${GITHUB_SHA}"'));
});
