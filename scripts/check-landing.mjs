#!/usr/bin/env node
/**
 * Self-contained landing regression guard for CI and `pnpm verify`.
 *
 * Covers the high-signal parts of the local design-taste skill gates without
 * vendoring that toolchain: landing copy-note structure, static metadata and
 * accessibility basics, and real Chromium layout checks at 1440x900 and 390x844.
 * The full external copy-lint / layout check remain manual design-review gates.
 */
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB = path.join(ROOT, "web");
const DIST = path.join(WEB, "dist");
const INDEX = path.join(DIST, "index.html");
const failures = [];
const fail = (message) => failures.push(message);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const REQUIRED_SECTIONS = ["hero", "how", "editor", "agent", "languages", "more", "themes", "files"];
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

function checkStaticCopy() {
  const copyPath = path.join(WEB, ".taste-skill", "copy.md");
  if (!fs.existsSync(copyPath)) {
    fail("web/.taste-skill/copy.md is missing");
    return;
  }
  const copy = fs.readFileSync(copyPath, "utf8");
  for (const marker of ["Register:", "Hero form:", "Admission:", "Enemy:", "Customer words:", "## Story", "Shape:", "Thread:"]) {
    if (!copy.includes(marker)) fail(`copy.md is missing voice/story marker: ${marker}`);
  }

  if (!fs.existsSync(INDEX)) {
    fail("web/dist/index.html is missing; run the web build first");
    return;
  }
  const html = fs.readFileSync(INDEX, "utf8");
  if (!/<meta\b[^>]*name="viewport"/.test(html)) fail("landing <meta name=\"viewport\"> is missing");
  if (!/<meta\b[^>]*name="site-kind"[^>]*content="software"/.test(html)) fail("landing site-kind meta is missing");
  if (!/data-title-zh=/.test(html) || !/data-title-en=/.test(html)) fail("landing bilingual title data attributes are missing");
  if (!/data-l="zh"/.test(html) || !/data-l="en"/.test(html)) fail("landing bilingual copy spans are missing");
  if (/class="[^"]*\bmore-k\b/.test(html)) fail("landing has stale more-k numbering markup");

  const sectionIds = new Set([...html.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map((match) => match[1]));
  for (const id of REQUIRED_SECTIONS) {
    if (!sectionIds.has(id)) fail(`landing section #${id} is missing from built HTML`);
  }

  for (const match of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = match[0];
    if (!/\balt=/.test(tag)) fail(`landing image is missing alt: ${tag.slice(0, 90)}`);
    if (!/\bwidth=/.test(tag) || !/\bheight=/.test(tag)) fail(`landing image is missing width/height: ${tag.slice(0, 90)}`);
  }
  for (const match of html.matchAll(/<a\b[^>]*>/g)) {
    const tag = match[0];
    if (/\btarget="_blank"/.test(tag) && !/\brel="[^"]*noopener/.test(tag)) {
      fail(`landing target=_blank link is missing rel=noopener: ${tag.slice(0, 100)}`);
    }
  }

  const waiversPath = path.join(WEB, ".taste-skill", "waivers.json");
  if (fs.existsSync(waiversPath)) {
    try {
      const waivers = JSON.parse(fs.readFileSync(waiversPath, "utf8"));
      if (!Array.isArray(waivers) || waivers.length > 5) fail("web/.taste-skill/waivers.json must be an array with at most 5 entries");
      for (const waiver of waivers) {
        if (!waiver || typeof waiver.check !== "string" || typeof waiver.target !== "string" || typeof waiver.reason !== "string" || waiver.reason.trim().length < 12) {
          fail(`invalid landing waiver entry: ${JSON.stringify(waiver)}`);
        }
      }
    } catch {
      fail("web/.taste-skill/waivers.json is not valid JSON");
    }
  }
}

function findChrome() {
  const programFiles = process.env.PROGRAMFILES;
  const localAppData = process.env.LOCALAPPDATA;
  const candidates = [
    process.env.CHROME_PATH,
    process.env.CHROME_BIN,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    programFiles ? path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe") : null,
    process.env["PROGRAMFILES(X86)"] ? path.join(process.env["PROGRAMFILES(X86)"], "Google", "Chrome", "Application", "chrome.exe") : null,
    localAppData ? path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe") : null,
    programFiles ? path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe") : null,
    process.env["PROGRAMFILES(X86)"] ? path.join(process.env["PROGRAMFILES(X86)"], "Microsoft", "Edge", "Application", "msedge.exe") : null,
  ].filter(Boolean);
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function startStaticServer() {
  const mime = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".txt": "text/plain; charset=utf-8",
  };
  const server = http.createServer((request, response) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    } catch {
      response.writeHead(400);
      response.end("bad request");
      return;
    }
    if (pathname === "/") pathname = "/index.html";
    const file = path.resolve(DIST, `.${pathname}`);
    if (file !== DIST && !file.startsWith(DIST + path.sep)) {
      response.writeHead(403);
      response.end("forbidden");
      return;
    }
    fs.readFile(file, (error, data) => {
      if (error) {
        response.writeHead(404);
        response.end("not found");
        return;
      }
      response.writeHead(200, { "Content-Type": mime[path.extname(file).toLowerCase()] ?? "application/octet-stream" });
      response.end(data);
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function openCdp(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      try {
        socket.close();
      } catch {
        // ignore
      }
      reject(new Error("Chrome DevTools socket open timed out"));
    }, 10_000);
    socket.addEventListener(
      "open",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
    socket.addEventListener(
      "error",
      () => {
        clearTimeout(timer);
        reject(new Error("Chrome DevTools socket failed to open"));
      },
      { once: true },
    );
  });
  let nextId = 1;
  const pending = new Map();
  const rejectPending = (error) => {
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(error);
    }
    pending.clear();
  };
  socket.addEventListener("close", () => rejectPending(new Error("Chrome DevTools socket closed")));
  socket.addEventListener("error", () => rejectPending(new Error("Chrome DevTools socket error")));
  socket.addEventListener("message", (event) => {
    const raw = typeof event.data === "string" ? event.data : Buffer.from(event.data).toString("utf8");
    let message;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (message.id && pending.has(message.id)) {
      const { resolve, reject, timer } = pending.get(message.id);
      pending.delete(message.id);
      clearTimeout(timer);
      if (message.error) reject(new Error(message.error.message ?? "CDP error"));
      else resolve(message.result);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        if (pending.delete(id)) reject(new Error(`CDP timeout: ${method}`));
      }, 15_000);
      pending.set(id, { resolve, reject, timer });
      try {
        socket.send(JSON.stringify({ id, method, params }));
      } catch (error) {
        clearTimeout(timer);
        pending.delete(id);
        reject(error);
      }
    });
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? "page evaluation failed");
    return result.result?.value;
  };
  return { socket, send, evaluate };
}

async function main() {
  checkStaticCopy();
  if (!fs.existsSync(INDEX)) {
    for (const message of failures) console.error(`landing check: FAIL — ${message}`);
    process.exit(1);
  }
  const chromePath = findChrome();
  if (!chromePath) {
    console.error("landing check: FAIL — Chrome/Chromium not found (set CHROME_PATH)");
    process.exit(2);
  }

  const { server, port } = await startStaticServer();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "colophon-landing-"));
  const chrome = spawn(
    chromePath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  let chromeStderr = "";
  let spawnError = null;
  chrome.stderr.on("data", (chunk) => {
    chromeStderr += chunk.toString();
  });
  chrome.on("error", (error) => {
    spawnError = error;
  });

  let cdp = null;
  try {
    let devtools = "";
    for (let attempt = 0; attempt < 120; attempt += 1) {
      if (spawnError) throw new Error(`Chrome failed to launch: ${spawnError.message}`);
      try {
        devtools = fs.readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").trim();
        if (devtools) break;
      } catch {
        // Chrome writes the port file shortly after launch.
      }
      await sleep(100);
    }
    if (spawnError) throw new Error(`Chrome failed to launch: ${spawnError.message}`);
    if (!devtools) throw new Error(`Chrome did not expose DevToolsActivePort: ${chromeStderr.slice(-300)}`);
    const devtoolsPort = devtools.split("\n")[0];
    const targets = await (await fetch(`http://127.0.0.1:${devtoolsPort}/json/list`)).json();
    const target = targets.find((entry) => entry.type === "page");
    if (!target?.webSocketDebuggerUrl) throw new Error("Chrome did not expose a page target");

    cdp = await openCdp(target.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    const waiversPath = path.join(WEB, ".taste-skill", "waivers.json");
    const waivers = fs.existsSync(waiversPath) ? JSON.parse(fs.readFileSync(waiversPath, "utf8")) : [];
    const url = `http://127.0.0.1:${port}/index.html`;

    for (const { width, height } of VIEWPORTS) {
      await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 });
      const viewportUrl = `${url}?w=${width}`;
      await cdp.send("Page.navigate", { url: viewportUrl });
      let ready = false;
      for (let attempt = 0; attempt < 150; attempt += 1) {
        await sleep(100);
        try {
          const state = await cdp.evaluate("({ href: location.href, readyState: document.readyState })");
          if (state?.href === viewportUrl && state?.readyState === "complete") {
            ready = true;
            break;
          }
        } catch {
          // Navigation can replace the execution context mid-poll.
        }
      }
      if (!ready) {
        fail(`${width}x${height}: landing did not finish loading`);
        continue;
      }
      await cdp.evaluate("document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true").catch(() => {});
      await sleep(350);

      const metrics = await cdp.evaluate(`(() => {
        const rectOf = (element) => {
          if (!element) return null;
          const r = element.getBoundingClientRect();
          return { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left, right: r.right, width: r.width, height: r.height };
        };
        const sections = [...document.querySelectorAll("section[id]")].map((section) => ({
          id: section.id,
          ...rectOf(section),
        }));
        const buttons = [...document.querySelectorAll("a.btn, button.btn")]
          .filter((element) => {
            const r = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            return r.width > 0 && r.height > 0 && style.display !== "none" && style.visibility !== "hidden";
          })
          .map((element) => ({ text: (element.textContent || "").trim().slice(0, 32), height: element.getBoundingClientRect().height }));
        const originalLang = document.documentElement.dataset.lang;
        document.documentElement.dataset.lang = "zh";
        const textZh = document.body.innerText;
        document.documentElement.dataset.lang = "en";
        const textEn = document.body.innerText;
        if (originalLang) document.documentElement.dataset.lang = originalLang;
        return {
          viewport: { width: innerWidth, height: innerHeight },
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          title: document.title,
          lang: document.documentElement.lang,
          h1: [...document.querySelectorAll("h1")].map((heading) => (heading.textContent || "").trim()),
          sections,
          hero: rectOf(document.querySelector("#hero")),
          editor: rectOf(document.querySelector("#editor")),
          buttons,
          textZh,
          textEn,
        };
      })()`);

      const label = `${width}x${height}`;
      if (metrics.scrollWidth > metrics.clientWidth + 1) {
        fail(`${label}: horizontal overflow (${metrics.scrollWidth} > ${metrics.clientWidth})`);
      }
      if (!metrics.title.trim()) fail(`${label}: empty document title`);
      if (!metrics.lang) fail(`${label}: missing document lang`);
      if (metrics.h1.length !== 1 || !metrics.h1[0]) fail(`${label}: expected exactly one non-empty h1, got ${metrics.h1.length}`);
      for (const id of REQUIRED_SECTIONS) {
        if (!metrics.sections.some((section) => section.id === id && section.height > 0)) {
          fail(`${label}: section #${id} is missing or has zero height`);
        }
      }
      if (!metrics.editor || metrics.editor.height <= 0) fail(`${label}: #editor has no height`);
      const shortButtons = metrics.buttons.filter((button) => button.height < 35.5);
      if (shortButtons.length > 0) {
        fail(`${label}: button below 36px touch target: ${JSON.stringify(shortButtons.slice(0, 3))}`);
      }
      if (width >= 1024 && metrics.hero && metrics.hero.bottom > height + 1) {
        fail(`${label}: hero extends to y ${Math.round(metrics.hero.bottom)} beyond ${height}px`);
      }
      if (width < 600 && metrics.hero && metrics.hero.bottom > height + 1) {
        const waived = Array.isArray(waivers) && waivers.some(
          (waiver) => waiver?.check === "hero-fold" && waiver?.target === "#hero" && typeof waiver.reason === "string" && waiver.reason.trim().length >= 12,
        );
        if (!waived) fail(`${label}: hero fold exceeds viewport and no hero-fold waiver is registered`);
      }
      for (const [locale, text] of [["zh", metrics.textZh], ["en", metrics.textEn]]) {
        if (/\[NEED|TODO|Lorem ipsum|undefined|NaN|\{\{|\}\}/.test(text)) {
          fail(`${label} ${locale}: visible landing copy contains placeholder residue`);
        }
        if (text.trim().length < 250) fail(`${label} ${locale}: rendered landing text is unexpectedly short`);
      }
      console.log(`landing check: ${label} ok`);
    }
  } finally {
    try {
      cdp?.socket.close();
    } catch {
      // ignore
    }
    if (chrome.exitCode === null && chrome.signalCode === null) {
      let exitTimer = null;
      const exited = new Promise((resolve) => {
        exitTimer = setTimeout(() => resolve(false), 2500);
        chrome.once("exit", () => {
          if (exitTimer) clearTimeout(exitTimer);
          resolve(true);
        });
      });
      chrome.kill("SIGKILL");
      await exited;
    }
    server.close();
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    } catch {
      // Windows may still hold Chrome profile files briefly; temp dir cleanup is best-effort.
    }
  }

  if (failures.length > 0) {
    for (const message of failures) console.error(`landing check: FAIL — ${message}`);
    process.exit(1);
  }
  console.log("landing check: PASS (static copy/structure + 1440x900 + 390x844)");
}

main().catch((error) => {
  console.error(`landing check: ERROR — ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
