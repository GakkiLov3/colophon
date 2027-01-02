#!/usr/bin/env node
// Flatten nested GitHub Actions artifact directories into a single release directory
// and write GNU sha256sum-compatible checksums (SHA256SUMS.txt).
// Usage: node scripts/stage-release-artifacts.mjs --in <raw-dir> --out <flat-dir>
import { createHash } from "node:crypto";
import {
  copyFileSync,
  createReadStream,
  lstatSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

async function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

function walkRegularFiles(rootDir, currentDir = rootDir, out = []) {
  const entries = readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(`Refusing to stage symlink in release artifacts: ${path.relative(rootDir, fullPath)}`);
    }
    if (entry.isDirectory()) {
      walkRegularFiles(rootDir, fullPath, out);
    } else if (entry.isFile()) {
      out.push(fullPath);
    } else {
      throw new Error(`Unsupported non-regular file in release artifacts: ${path.relative(rootDir, fullPath)}`);
    }
  }
  return out;
}

function resolveRealPath(targetPath) {
  const abs = path.resolve(targetPath);
  const trailing = [];
  let cursor = abs;
  while (true) {
    try {
      const real = realpathSync(cursor);
      return trailing.length ? path.join(real, ...trailing.reverse()) : real;
    } catch (err) {
      if (err && typeof err === "object" && "code" in err && err.code !== "ENOENT") {
        throw err;
      }
      const parent = path.dirname(cursor);
      if (parent === cursor) return abs;
      trailing.push(path.basename(cursor));
      cursor = parent;
    }
  }
}

function isSameOrNested(parent, child) {
  const rel = path.relative(parent, child);
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

/**
 * Flatten every regular file under `inputDir` into `outputDir`, rejecting empty inputs,
 * symlinks, reserved/malformed filenames, and basename collisions, then write `SHA256SUMS.txt`.
 */
export async function stageReleaseArtifacts({ inputDir, outputDir, checksumFile = "SHA256SUMS.txt" }) {
  if (!inputDir || !outputDir) {
    throw new Error("Both inputDir and outputDir are required");
  }
  if (
    typeof checksumFile !== "string" ||
    !checksumFile ||
    checksumFile === "." ||
    checksumFile === ".." ||
    /[\\/: \r\n\0]/.test(checksumFile) ||
    path.basename(checksumFile) !== checksumFile
  ) {
    throw new Error(`Invalid checksumFile "${checksumFile}": must be a single filename without path separators`);
  }
  const rawOut = path.resolve(outputDir);
  try {
    if (lstatSync(rawOut).isSymbolicLink()) {
      throw new Error(`Refusing to use symlink as outputDir: ${rawOut}`);
    }
  } catch (err) {
    if (!err || typeof err !== "object" || !("code" in err) || err.code !== "ENOENT") {
      throw err;
    }
  }

  const absIn = resolveRealPath(inputDir);
  const absOut = resolveRealPath(outputDir);
  if (isSameOrNested(absIn, absOut) || isSameOrNested(absOut, absIn)) {
    throw new Error(`inputDir (${absIn}) and outputDir (${absOut}) must be disjoint directories`);
  }

  const found = walkRegularFiles(absIn);
  if (found.length === 0) {
    throw new Error(`No installer files found under ${absIn}`);
  }

  const seenByName = new Map();
  for (const sourcePath of found) {
    const name = path.basename(sourcePath);
    if (!name || /[\r\n\0]/.test(name)) {
      throw new Error(`Invalid artifact filename: ${JSON.stringify(name)}`);
    }
    if (name.toLowerCase() === checksumFile.toLowerCase()) {
      throw new Error(`Input artifact collides with reserved checksum filename: ${checksumFile}`);
    }
    const existing = seenByName.get(name);
    if (existing) {
      throw new Error(
        `Duplicate artifact filename "${name}" found at "${path.relative(absIn, existing)}" and "${path.relative(absIn, sourcePath)}"`,
      );
    }
    seenByName.set(name, sourcePath);
  }

  rmSync(absOut, { recursive: true, force: true });
  mkdirSync(absOut, { recursive: true });

  const sortedNames = [...seenByName.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const files = [];
  const checksumLines = [];

  for (const name of sortedNames) {
    const sourcePath = seenByName.get(name);
    const destPath = path.join(absOut, name);
    copyFileSync(sourcePath, destPath);
    const sha256 = await sha256File(destPath);
    const size = statSync(destPath).size;
    files.push({
      name,
      sha256,
      size,
      source: path.relative(absIn, sourcePath),
    });
    // Standard GNU sha256sum format: "<digest>  <filename>"
    checksumLines.push(`${sha256}  ${name}`);
  }

  const checksumPath = path.join(absOut, checksumFile);
  writeFileSync(checksumPath, `${checksumLines.join("\n")}\n`, "utf8");
  return { files, checksumPath };
}

function readFlag(args, name) {
  const idx = args.indexOf(name);
  if (idx < 0) return "";
  return args[idx + 1] ?? "";
}

async function main() {
  const args = process.argv.slice(2);
  const inputDir = readFlag(args, "--in");
  const outputDir = readFlag(args, "--out");
  const checksumFile = args.includes("--checksums") ? readFlag(args, "--checksums") : "SHA256SUMS.txt";
  if (!inputDir || !outputDir) {
    console.error("Usage: node scripts/stage-release-artifacts.mjs --in <raw-dir> --out <flat-dir>");
    process.exit(1);
  }
  const result = await stageReleaseArtifacts({ inputDir, outputDir, checksumFile });
  console.log(`Staged ${result.files.length} release artifact(s) into ${outputDir}:`);
  for (const file of result.files) {
    console.log(`  ${file.sha256.slice(0, 12)}  ${file.name} (${file.size} bytes <- ${file.source})`);
  }
  console.log(`Wrote checksums to ${result.checksumPath}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(`stage-release-artifacts: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
