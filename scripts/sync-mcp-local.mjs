#!/usr/bin/env node
// Build the standalone Colophon MCP server and install it where this machine's magpie Library reads it:
//   ~/.config/colophon-mcp/server.mjs
// Verifies SHA-256, `--version`, and the MCP `tools/list` tool count before reporting success.
// Never prints or touches GitHub tokens.
import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const built = join(root, "mcp/dist/colophon-mcp.mjs");
const target = process.env.COLOPHON_MCP_TARGET || join(homedir(), ".config/colophon-mcp/server.mjs");
const EXPECTED_TOOLS = 18;

function fail(msg) { console.error(`mcp:sync-local: ${msg}`); process.exit(1); }
function sha256(file) { return createHash("sha256").update(readFileSync(file)).digest("hex"); }

const build = spawnSync(process.execPath, [join(root, "mcp/scripts/build-standalone.mjs"), built], {
  cwd: root, stdio: "inherit",
});
if (build.status !== 0) fail("standalone build failed");

mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
const tmp = `${target}.tmp-${process.pid}-${Date.now()}`;
try {
  copyFileSync(built, tmp);
  chmodSync(tmp, 0o600);
  // rename atomically
  renameSync(tmp, target);
} finally {
  rmSync(tmp, { force: true });
}

const builtHash = sha256(built);
const targetHash = sha256(target);
if (builtHash !== targetHash) fail("copied file hash mismatch");
console.log(`installed ${target} (${statSync(target).size} bytes, sha256 ${targetHash.slice(0, 16)}…)`);

const version = spawnSync(process.execPath, [target, "--version"], { encoding: "utf8", timeout: 10_000 });
if (version.status !== 0) fail(`--version failed: ${version.stderr || version.stdout}`);
const versionText = version.stdout.trim();
console.log(`version: ${versionText}`);

function countTools() {
  return new Promise((resolveCount, rejectCount) => {
    const child = spawn(process.execPath, [target, "serve"], { stdio: ["pipe", "pipe", "pipe"] });
    let buf = "";
    let finished = false;
    const timer = setTimeout(() => finish(new Error("tools/list timed out")), 12_000);
    function finish(err, count) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try { child.kill("SIGKILL"); } catch {}
      if (err) rejectCount(err); else resolveCount(count);
    }
    child.on("error", (err) => finish(err));
    child.stderr.on("data", () => {});
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      buf += chunk;
      let idx;
      while ((idx = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith("{")) continue;
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (msg.id === 1 && msg.result) {
          child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
          child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }) + "\n");
        } else if (msg.id === 2) {
          if (msg.error) finish(new Error(`tools/list error: ${msg.error.message}`));
          else finish(null, msg.result?.tools?.length ?? 0);
        }
      }
    });
    child.stdin.write(JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "colophon-sync-local", version: "1.0" } },
    }) + "\n");
  });
}

try {
  const count = await countTools();
  console.log(`tools: ${count}`);
  if (count !== EXPECTED_TOOLS) {
    console.warn(`warn: expected ${EXPECTED_TOOLS} tools, got ${count} (update EXPECTED_TOOLS when the contract changes)`);
  }
} catch (err) {
  fail(`could not verify tools/list: ${err.message}`);
}

if (existsSync(join(homedir(), ".config/magpie/library.json"))) {
  const sync = spawnSync("magpie", ["library", "sync"], { encoding: "utf8", timeout: 15_000 });
  if (sync.status === 0) console.log("magpie library sync: done (restart or reconnect MCP client processes to load the new server)");
  else console.warn("warn: magpie library sync did not complete; run it manually");
}
