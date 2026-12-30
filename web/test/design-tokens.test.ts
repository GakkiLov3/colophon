import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

const landing = read("../index.html");
const styles = read("../src/styles.css");
const atelier = read("../src/atelier.css");

function landingCss(html: string): string {
  return [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1] ?? "").join("\n");
}

function parseTokens(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "m").exec(css);
  assert.ok(match, `missing token block for ${selector}`);
  const tokens: Record<string, string> = {};
  for (const line of (match[1] ?? "").matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    tokens[line[1]!] = line[2]!.trim();
  }
  return tokens;
}

function luminance(hex: string): number {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? [...value].map((ch) => ch + ch).join("") : value;
  const channels = [0, 2, 4].map((offset) => parseInt(full.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function fontDeclarations(css: string): string[] {
  const declarations: string[] = [];
  for (const match of css.matchAll(/(?:^|[;{])\s*(font-size|font)\s*:\s*([^;{}]+)/g)) {
    declarations.push(match[2]!.trim());
  }
  return declarations;
}

function assertFontSystem(css: string, label: string) {
  for (const value of fontDeclarations(css)) {
    assert.equal(/\d(?:\.\d+)?px/.test(value), false, `${label} still has a px font declaration: ${value}`);
    for (const rem of value.matchAll(/(\d+(?:\.\d+)?)rem/g)) {
      assert.ok(parseFloat(rem[1]!) >= 0.75, `${label} font size below 12px floor: ${value}`);
    }
  }
}

test("font sizes use rem and never go below the 12px floor", () => {
  assertFontSystem(styles, "styles.css");
  assertFontSystem(atelier, "atelier.css");
  assertFontSystem(landingCss(landing), "landing styles");
  assert.match(landing, /html\s*\{[^}]*font-size:\s*100%/);
  assert.match(styles, /html\s*\{[^}]*font-size:\s*100%/);
});

test("core text and action tokens meet WCAG AA contrast in light and dark", () => {
  const appSets = [
    { name: "app light", tokens: parseTokens(atelier, ":root") },
    { name: "app dark", tokens: parseTokens(atelier, 'html[data-theme="dark"]') },
    { name: "legacy app light", tokens: parseTokens(styles, ":root") },
    { name: "legacy app dark", tokens: parseTokens(styles, 'html[data-theme="dark"]') },
  ];
  for (const { name, tokens } of appSets) {
    const budget = name.startsWith("legacy") ? 4.5 : 5;
    assert.ok(contrast(tokens.muted!, tokens.bg!) >= budget, `${name}: muted on bg`);
    assert.ok(contrast(tokens.muted!, tokens.panel!) >= budget, `${name}: muted on panel`);
    assert.ok(contrast(tokens.muted!, tokens.surface!) >= 4.5, `${name}: muted on surface`);
    assert.ok(contrast(tokens.ink!, tokens.bg!) >= 7, `${name}: ink on bg`);
    assert.ok(contrast(tokens["action-ink"]!, tokens.action!) >= 4.5, `${name}: action label`);
    assert.ok(contrast(tokens.accent!, tokens.bg!) >= 3, `${name}: focus / non-text on bg`);
    assert.ok(contrast(tokens.accent!, tokens.panel!) >= 3, `${name}: focus / non-text on panel`);
  }
  const landingCssText = landingCss(landing);
  const landingSets = [
    { name: "landing light", tokens: parseTokens(landingCssText, ":root") },
    { name: "landing dark", tokens: parseTokens(landingCssText, 'html[data-theme="dark"]') },
  ];
  for (const { name, tokens } of landingSets) {
    assert.ok(contrast(tokens.muted!, tokens.bg!) >= 5, `${name}: muted on bg`);
    assert.ok(contrast(tokens.muted!, tokens.panel!) >= 5, `${name}: muted on panel`);
    assert.ok(contrast(tokens.muted!, tokens["bg-soft"]!) >= 5, `${name}: muted on bg-soft`);
    assert.ok(contrast(tokens.ink!, tokens.bg!) >= 7, `${name}: ink on bg`);
    assert.ok(contrast(tokens["on-accent"]!, tokens.accent!) >= 4.5, `${name}: accent label`);
    assert.ok(contrast(tokens.accent!, tokens.bg!) >= 3, `${name}: focus / non-text on bg`);
    assert.ok(contrast(tokens.accent!, tokens["bg-soft"]!) >= 3, `${name}: focus / non-text on bg-soft`);
  }
});

test("high contrast, forced colors and reduced motion are covered in both shells", () => {
  for (const [label, css] of [["landing", landingCss(landing)], ["app", atelier]] as const) {
    assert.match(css, /@media \(prefers-contrast: more\)/, `${label}: prefers-contrast`);
    assert.match(css, /@media \(forced-colors: active\)/, `${label}: forced-colors`);
  }
  assert.match(atelier, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(landingCss(landing), /@media \(prefers-reduced-motion: reduce\)/);
});

test("landing removes decorative card indexing and caption floors stay at 12px", () => {
  assert.equal(landing.includes('class="more-k"'), false);
  assert.match(landing, /\.caps-no\s*\{[^}]*\}/);
  const capsNo = /\.caps-no\s*\{([^}]*)\}/.exec(landing)?.[1] ?? "";
  assert.equal(capsNo.includes("opacity"), false);
  assert.match(landingCss(landing), /\.lh-caption\s*\{[^}]*font:\s*[^;]*0\.75rem/);
  assert.match(landingCss(landing), /\.lh-flowbar\s*\{[^}]*font:\s*[^;]*0\.75rem/);
  assert.match(landing, /class="agent-tool"/);
});

test("0.7.2 shells and controls are present with keyboard-sized targets", () => {
  for (const cls of ["auth-shell", "appearance-control", "appearance-option", "account-menu__panel", "setup-theme-card", "setup-face", "setup-view-switch", "setup-create", "publish-done"]) {
    assert.ok(atelier.includes(`.${cls}`), `missing .${cls}`);
  }
  const sm = /\.btn--sm,\s*\.btn-sm\s*\{([^}]*)\}/.exec(atelier)?.[1] ?? "";
  assert.match(sm, /min-height:\s*36px/);
  const appearance = /\.appearance-option\s*\{([^}]*)\}/.exec(atelier)?.[1] ?? "";
  assert.match(appearance, /min-height:\s*36px/);
  const tourClose = /\.tour-close\s*\{([^}]*)\}/.exec(atelier)?.[1] ?? "";
  assert.match(tourClose, /width:\s*36px/);
  assert.match(tourClose, /height:\s*36px/);
});

test("share preview image uses its 1200/630 aspect ratio instead of the HTML height hint", () => {
  const image = /\.share-card__image\s*\{([^}]*)\}/.exec(styles)?.[1] ?? "";
  assert.match(image, /height:\s*auto/);
  assert.match(image, /object-fit:\s*cover/);
  const box = /\.share-card__image,\s*\.share-card__placeholder\s*\{([^}]*)\}/.exec(styles)?.[1] ?? "";
  assert.match(box, /aspect-ratio:\s*1200\s*\/\s*630/);
});

test("account menu row actions reset native button chrome and align with the topbar trigger", () => {
  const account = read("../src/components/AccountMenu.tsx");
  assert.match(account, /<UpdatesButton className="icon-btn account-menu__item" \/>/);
  const rows = /\.account-menu__panel \.updates-trigger,\s*\.account-menu__panel \.feedback-trigger\s*\{([^}]*)\}/.exec(atelier)?.[1] ?? "";
  assert.match(rows, /border:\s*0;/);
  assert.match(rows, /background:\s*transparent;/);
  assert.match(rows, /color:\s*var\(--muted\);/);
  assert.match(rows, /cursor:\s*pointer;/);
});

test("destructive dialogs keep cancel focused and auth shells wrap main landmarks", () => {
  const confirm = read("../src/components/ConfirmDialog.tsx");
  const layout = read("../src/components/Layout.tsx");
  const app = read("../src/App.tsx");
  const auth = read("../src/components/AuthTopbar.tsx");
  assert.match(confirm, /data-autofocus=\{danger \? true : undefined\}/);
  assert.match(confirm, /data-autofocus=\{danger \? undefined : true\}/);
  assert.match(confirm, /danger \? "btn-danger-solid" : "btn--primary"/);
  assert.match(layout, /querySelector<HTMLElement>\("\[data-autofocus\]"\).*focus\(\)/);
  assert.equal((layout.match(/data-autofocus onClick=\{\(\) => resolveConflict\("later"\)\}/g) ?? []).length, 2);
  assert.match(auth, /<main id="main-content" tabIndex=\{-1\} className="auth-main">/);
  assert.equal((app.match(/<AuthTopbar /g) ?? []).length, 2);
});

test("publish completion summary and background-tab title marker stay wired", () => {
  const overview = read("../src/pages/Overview.tsx");
  const app = read("../src/App.tsx");
  const install = read("../src/components/InstallAppButton.tsx");
  assert.match(overview, /className="publish-done" data-published-summary/);
  assert.match(overview, /t\("overview\.publishedAt"/);
  assert.match(overview, /href=\{site\.url\}[^>]*>\s*\{t\("overview\.openSite"\)\}/);
  assert.match(overview, /<InstallAppButton compact \/>/);
  assert.match(install, /compact = false/);
  assert.match(app, /document\.hidden && appRef\.current\.progress\?\.stage === "done"/);
  assert.match(app, /t\("publish\.tabDone"\)/);
  const css = read("../src/styles.css");
  assert.match(css, /\.md-tool \{[^}]*width: 36px;[^}]*min-width: 36px;[^}]*height: 36px;/s);
});


test("heatmap cells stay at 12px and compact to 11px only below 1100px", () => {
  const panel = /\.activity-panel\s*\{([^}]*)\}/.exec(atelier)?.[1] ?? "";
  assert.match(panel, /--activity-cell:\s*12px/);
  const compact = /@media \(max-width: 1100px\)\s*\{(?:[^{}]*\{[^{}]*\})*?\s*\.activity-panel\s*\{([^}]*)\}/s.exec(atelier)?.[1] ?? "";
  assert.match(compact, /--activity-cell:\s*11px/);
  assert.equal(/--activity-cell:\s*(?:9|10)px/.test(atelier), false);
});

test("inline TypeScript font sizes use rem rather than px or bare numbers", () => {
  const root = fileURLToPath(new URL("../src", import.meta.url));
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.tsx?$/.test(name)) files.push(full);
    }
  };
  walk(root);
  const bad: string[] = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/fontSize\s*:\s*(?:"([^"]+)"|'([^']+)'|([0-9.]+))/g)) {
      const value = match[1] ?? match[2] ?? match[3] ?? "";
      if (!value.endsWith("rem") || parseFloat(value) < 0.75) bad.push(`${file}: ${match[0]}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("landing hover scale stays within 1.02 and dead 0.7.2 selectors are removed", () => {
  const landingCssText = landingCss(landing);
  assert.equal(landingCssText.includes("scale(1.025)"), false);
  assert.match(landingCssText, /\.theme-card:hover \.shot img\s*\{[^}]*scale\(1\.02\)/);
  for (const dead of [".auth-tools", ".setup-summary", ".setup-advanced", ".more-k"]) {
    assert.equal(atelier.includes(dead) || landingCssText.includes(dead), false, `dead selector ${dead}`);
  }
});

test("audit remediation keeps accessible names and event-driven tour measurement", () => {
  const help = read("../src/components/HelpButton.tsx");
  const account = read("../src/components/AccountMenu.tsx");
  const tour = read("../src/components/TourOverlay.tsx");
  const setup = read("../src/pages/Setup.tsx");
  const overview = read("../src/pages/Overview.tsx");
  assert.match(help, /\$\{t\("tour\.help"\)\} · \$\{t\("tour\.helpTitle"\)\}/);
  assert.match(help, /const onMenuKeyDown/);
  assert.match(help, /requestAnimationFrame\(\(\) => \{[\s\S]*buttonRef\.current\?\.focus/);
  assert.match(account, /app\.user\?\.login/);
  assert.match(tour, /pendingResumeRef/);
  assert.match(tour, /mutatesModal/);
  assert.equal(tour.includes("requestAnimationFrame(tick)"), false);
  assert.match(tour, /role="group" aria-label=\{t\("tour\.directoryTitle"\)\}/);
  assert.match(atelier, /\.tour-card \{[^}]*transition: transform 160ms/s);
  assert.match(setup, /<section className="theme-current-card setup-theme-card" aria-labelledby="setup-selected-theme-title">/);
  assert.match(setup, /aria-haspopup="dialog"/);
  assert.equal(setup.includes("themePickerOpen"), false);
  assert.match(overview, /aria-label=\{tourBlockedReason \?/);
});
