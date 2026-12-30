import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  SETUP_CONSENT_KEYS,
  allSetupConsentsGiven,
  initialSetupConsents,
  missingSetupConsents,
  withSetupConsent,
  type SetupConsentKey,
} from "../src/lib/setup-consent.ts";
import { setLocale, t } from "../src/lib/i18n.ts";

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");

test("setup requires exactly four distinct consents", () => {
  assert.deepEqual([...SETUP_CONSENT_KEYS], ["publicRepo", "freeQuota", "noSla", "gitHistory"]);
  assert.equal(new Set(SETUP_CONSENT_KEYS).size, 4);
  const empty = initialSetupConsents();
  assert.deepEqual(missingSetupConsents(empty), [...SETUP_CONSENT_KEYS]);
  assert.equal(allSetupConsentsGiven(empty), false);
});

test("each consent is independent and all four must be checked", () => {
  for (const key of SETUP_CONSENT_KEYS) {
    const onlyOne = withSetupConsent(initialSetupConsents(), key, true);
    assert.equal(allSetupConsentsGiven(onlyOne), false, `${key} alone must not unlock creation`);
    assert.deepEqual(missingSetupConsents(onlyOne), SETUP_CONSENT_KEYS.filter((item) => item !== key));
  }
  let state = initialSetupConsents();
  for (const key of SETUP_CONSENT_KEYS) state = withSetupConsent(state, key, true);
  assert.equal(allSetupConsentsGiven(state), true);
  assert.deepEqual(missingSetupConsents(state), []);
  const toggledOff = withSetupConsent(state, "freeQuota", false);
  assert.equal(allSetupConsentsGiven(toggledOff), false);
  assert.equal(state.freeQuota, true, "updates must not mutate the previous state");
  assert.deepEqual(missingSetupConsents(toggledOff), ["freeQuota"]);
});

test("consent copy exists in both Chinese and English for all items", () => {
  for (const locale of ["zh", "en"] as const) setLocale(locale);
  const keys = ["setup.consentLegend", "setup.consentIntro", "setup.consentMissing"] as const;
  for (const key of keys) {
    setLocale("zh");
    const zh = t(key, { n: 2 }).trim();
    setLocale("en");
    const en = t(key, { n: 2 }).trim();
    assert.ok(zh.length > 0, `${key} zh empty`);
    assert.ok(en.length > 0, `${key} en empty`);
    assert.notEqual(zh, en, `${key} should be translated`);
  }
  for (const consentKey of SETUP_CONSENT_KEYS as readonly SetupConsentKey[]) {
    const key = `setup.consent.${consentKey}` as const;
    setLocale("zh");
    const zh = t(key).trim();
    setLocale("en");
    const en = t(key).trim();
    assert.ok(zh.length > 0, `${key} zh empty`);
    assert.ok(en.length > 0, `${key} en empty`);
    assert.notEqual(zh, en, `${key} should be translated`);
  }
});

test("Setup renders four controlled checkboxes, keeps the public note, and gates creation on consent", () => {
  const setup = read("../src/pages/Setup.tsx");
  assert.match(setup, /useState<SetupConsentState>/);
  assert.match(setup, /<fieldset className="setup-consent">/);
  assert.match(setup, /<legend>\{t\("setup\.consentLegend"\)\}<\/legend>/);
  assert.match(setup, /SETUP_CONSENT_KEYS\.map\(/);
  assert.match(setup, /type="checkbox"/);
  assert.match(setup, /checked=\{consents\[key\]\}/);
  assert.match(setup, /withSetupConsent\(prev, key, event\.target\.checked\)/);
  assert.match(setup, /allSetupConsentsGiven\(consents\)/);
  assert.match(setup, /const canCreate =[\s\S]*?consentsReady &&/);
  assert.match(setup, /disabled=\{!canCreate\}/);
  assert.match(setup, /id="setup-consent-hint"/);
  assert.match(setup, /role="status"/);
  assert.match(setup, /id="setup-public-note"/);
  assert.match(setup, /setup\.publicRepoNote/);
  assert.equal((setup.match(/type="checkbox"/g) ?? []).length, 1, "the single checkbox template is rendered once per consent key");
  const css = read("../src/atelier.css");
  for (const selector of [".setup-consent", ".setup-consent__item", ".setup-consent__hint"]) {
    assert.ok(css.includes(selector), `missing ${selector}`);
  }
});
