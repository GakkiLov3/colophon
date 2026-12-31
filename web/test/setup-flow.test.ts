import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");

test("Setup flips between create and connect faces without losing top-level form state", () => {
  const setup = read("../src/pages/Setup.tsx");
  assert.match(setup, /onCreated\?: \(info: \{ owner: string; repo: string; hadSite: boolean \}\) => void/);
  assert.match(setup, /useState<"create" \| "connect">\("create"\)/);
  assert.match(setup, /<div key=\{view\} className=\{view === "create" \? "setup-face setup-face--forward" : "setup-face setup-face--back"\}>/);
  assert.match(setup, /prevViewRef\.current === view/);
  assert.match(setup, /h1Ref\.current\?\.focus\(\{ preventScroll: true \}\)/);
  assert.match(setup, /cardRef\.current\?\.scrollIntoView/);
  assert.match(setup, /className="btn btn--ghost setup-view-switch"/);
  assert.match(setup, /disabled=\{app\.busy !== ""\}/);
  assert.match(setup, /t\("setup\.switchToConnect"\)/);
  assert.match(setup, /t\("setup\.switchToCreate"\)/);

  // 正反面各自 h1 与副文案
  assert.match(setup, /app\.site \? t\("setup\.newTitle"\) : t\("setup\.newTitlePlain"\)/);
  assert.match(setup, /t\("setup\.connectTitle"\)/);
  assert.match(setup, /t\("setup\.connectLede"\)/);

  // 翻面不丢的顶层 state
  for (const decl of [
    "useState<\"root\" | \"sub\">",
    "useState(SUGGESTED_REPO)",
    "useState(DEFAULT_THEME)",
    "useState<SetupConsentState>",
    "useState(\"\")",
  ]) {
    assert.ok(setup.includes(decl), `missing top-level state ${decl}`);
  }

  // 公共底部错误块在 setup-face 容器外，创建与连接都可见
  const faceCloseIdx = setup.indexOf("</div>\n\n        {app.error && (");
  assert.ok(faceCloseIdx > 0, "app.error banner must sit after the setup-face wrapper in the shared footer");
});

test("Setup create flow wires shared select picker, comparison dialog and onCreated callback", () => {
  const setup = read("../src/pages/Setup.tsx");
  assert.equal(setup.includes("themePickerOpen"), false);
  assert.equal(setup.includes("setup-theme-summary"), false);
  assert.equal(setup.includes("setup-theme-picker"), false);
  assert.equal(setup.includes("selectedCapSummary"), false);
  assert.equal(setup.includes("auth-tour-hint"), false);
  assert.equal(setup.includes('data-tour="theme-current"'), false);

  assert.match(setup, /<section className="theme-current-card setup-theme-card" aria-labelledby="setup-selected-theme-title">/);
  assert.match(setup, /<p className="theme-current-desc">\{selectedDesc\}<\/p>/);
  assert.match(setup, /themeRole\(selectedTheme, locale\)/);
  assert.match(setup, /themeDescription\(selectedTheme, locale\)/);
  assert.match(setup, /disabled=\{app\.busy !== "" \|\| !selectedTheme\}/);
  assert.match(setup, /setCompareOpen\(false\);\s*setPickerOpen\(true\);/);
  assert.match(setup, /setPickerOpen\(false\);\s*setCompareOpen\(true\);/);
  assert.match(setup, /<ThemePickerDialog\s+mode="select"/);
  assert.match(setup, /activeBadgeLabel=\{t\("theme\.pickerSelectBadge"\)\}/);

  assert.match(setup, /const hadSite = Boolean\(app\.site\);/);
  assert.match(setup, /const owner = login;/);
  assert.match(setup, /const targetRepo = mode === "root" \? rootRepo : cleanName;/);
  assert.match(setup, /const ok = await app\.create\(targetRepo, themeId\);\s*if \(ok\) onCreated\?\.\(\{ owner, repo: targetRepo, hadSite \}\);/);
});

test("Setup form guards cover repo rules, check errors, root fallback and mode sync", () => {
  const setup = read("../src/pages/Setup.tsx");
  assert.match(setup, /useState\(DEFAULT_THEME\)/);
  assert.match(setup, /userPickedThemeRef = useRef\(false\)/);
  assert.match(setup, /if \(app\.themes\.length === 0 \|\| userPickedThemeRef\.current\) return;/);
  assert.match(setup, /setName\(normalizeRepoInput\(e\.target\.value\)\)/);
  assert.match(setup, /maxLength=\{39\}/);
  assert.match(setup, /const cleanName = name;/);
  assert.match(setup, /isValidRepoName\(name\)/);
  assert.match(setup, /aria-labelledby="setup-address-label"/);
  assert.match(setup, /\{t\("setup\.addressTypeLabel"\)\}/);

  // 仓库名检查失败可重试，未通过检查不可创建
  assert.match(setup, /setCheckError\(true\)/);
  assert.match(setup, /retryNonce\] \)|retryNonce\]/);
  assert.match(setup, /setRetryNonce\(\(n\) => n \+ 1\)/);
  assert.match(setup, /validName && !checking && taken === false && !checkError/);

  // mode 防御性同步
  assert.match(setup, /if \(!rootAvailable && mode === "root"\) setMode\("sub"\);/);

  // 背面连接逻辑
  assert.match(setup, /id="setup-connect"/);
  assert.match(setup, /disabled=\{!existing\.trim\(\) \|\| app\.busy !== "" \|\| !remoteReady\}/);
  assert.match(setup, /app\.busy === "connect" \? t\("setup\.connecting"\) : t\("setup\.connectAction"\)/);
});

test("ThemePickerDialog select mode keeps switch default intact and gates onSelect behind confirm", () => {
  const picker = read("../src/components/ThemePickerDialog.tsx");
  assert.match(picker, /mode = "switch"/);
  assert.match(picker, /setCandidateId\(initialSelectCandidateId\(themes, activeThemeId\)\)/);
  assert.match(picker, /onClick=\{\(\) => \(isSelect \? handlePickCandidate\(theme\.id\) : onSelect\(theme\.id\)\)\}/);
  assert.match(picker, /window\.innerWidth <= 860/);
  assert.match(picker, /prefers-reduced-motion: reduce/);
  assert.match(picker, /scrollIntoView\(\{ behavior: reduceMotion \? "auto" : "smooth", block: "start" \}\)/);
  assert.match(picker, /t\("theme\.pickerSelectBadge"\)/);
  assert.match(picker, /t\("theme\.pickerSelectTitle"\) : t\("theme\.pickerTitle"\)/);
  assert.match(picker, /t\("theme\.pickerSelectDesc"\) : t\("theme\.pickerDesc"\)/);
  assert.match(picker, /t\("theme\.pickerSelectStatus", \{ name: candidateTheme\.name \}\)/);
  assert.match(picker, /reconcileSelectCandidateId/);
  assert.match(picker, /confirmSelectDraft\(candidateTheme\?\.id \?\? ""\)/);
  assert.match(picker, /t\("theme\.pickerSelectConfirm"\)/);
  // X / Esc / 遮罩统一走 handleClose，不调用 onSelect
  const handleCloseBody = /const handleClose = \(\) => \{([\s\S]*?)\};/.exec(picker)?.[1] ?? "";
  assert.ok(!handleCloseBody.includes("onSelect"), "handleClose must never call onSelect");

  const compare = read("../src/components/ThemeComparisonDialog.tsx");
  assert.match(compare, /activeBadgeLabel\?: string;/);
  assert.match(compare, /activeBadgeLabel \?\? t\("theme\.current"\)/);
});

test("atelier.css setup block has 160ms face keyframes, reduced-motion opt-out and compact theme card rules", () => {
  const css = read("../src/atelier.css");
  assert.equal(css.includes(".setup-theme-summary"), false, "dead .setup-theme-summary CSS removed");
  assert.equal(css.includes(".setup-theme-picker"), false, "dead .setup-theme-picker CSS removed");
  assert.match(css, /@keyframes setup-face-forward\s*\{\s*from\s*\{\s*opacity:\s*0;\s*transform:\s*translateX\(12px\);/);
  assert.match(css, /@keyframes setup-face-back\s*\{\s*from\s*\{\s*opacity:\s*0;\s*transform:\s*translateX\(-12px\);/);
  assert.match(css, /\.setup-face--forward\s*\{\s*animation:\s*setup-face-forward 160ms/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.setup-face--forward,\s*\.setup-face--back\s*\{\s*animation:\s*none;/);
  assert.match(css, /\.setup-card \.setup-view-switch\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.setup-card \.theme-current-card\.setup-theme-card\s*\{[^}]*grid-template-columns:\s*168px minmax\(0, 1fr\);[^}]*margin-bottom:\s*0;/);
  // 图片容器固定 16:10 且 align-self 非 stretch（高度不拉伸），宽度严格等于 100% 网格列宽，绝不溢出遮挡按钮
  assert.match(css, /\.setup-card \.theme-current-card \.theme-current-shot\s*\{[^}]*width:\s*100%;[^}]*min-width:\s*0;[^}]*height:\s*auto;[^}]*aspect-ratio:\s*16 \/ 10;[^}]*align-self:\s*center;/);
  assert.match(css, /\.setup-card \.theme-current-actions\s*\{[^}]*flex-wrap:\s*nowrap;/);
  assert.match(css, /@media \(max-width: 760px\)\s*\{\s*\.setup-address-options,\s*\.setup-consent__list\s*\{\s*grid-template-columns:\s*1fr;/);
  assert.match(css, /@media \(max-width: 720px\)\s*\{\s*\.setup-card \.theme-current-card\.setup-theme-card\s*\{\s*grid-template-columns:\s*1fr;/);
});

test("useApp resets hash route after create/connect ready and tracks root repo occupancy accurately", () => {
  const app = read("../src/lib/useApp.ts");
  const createBody = /const create = useCallback\([\s\S]*?\n  \}, \[/.exec(app)?.[0] ?? "";
  const connectBody = /const connect = useCallback\([\s\S]*?\n  \}, \[/.exec(app)?.[0] ?? "";
  assert.match(createBody, /setPhase\("ready"\);\s*resetHashRoute\(\);/);
  assert.match(connectBody, /setPhase\("ready"\);\s*resetHashRoute\(\);/);
  assert.match(createBody, /const created = await createSite\([\s\S]*?void trackSiteCreated\("app", getToken\(\)\);[\s\S]*?await openConnected\(created/);

  const locateBody = /const locate = useCallback\([\s\S]*?\n  \}, \[loadState, openConnected\]\);/.exec(app)?.[0] ?? "";
  assert.ok(locateBody.includes("userSiteExists: exists !== null"), "root repo existing on GitHub marks userSiteExists true even when archived/invalid");
  assert.ok(locateBody.includes("userSiteExists: true, userSiteIsColophon: false"));

  const startSetupBody = /const startSetup = useCallback\([\s\S]*?\n  \}, \[gh, user, fail\]\);/.exec(app)?.[0] ?? "";
  assert.ok(!startSetupBody.includes("userSiteIsColophon: false"), "startSetup must not hardcode userSiteIsColophon false");
  assert.ok(startSetupBody.includes("userSiteIsColophon: root !== null && isCurrentColophonRoot"));
});
