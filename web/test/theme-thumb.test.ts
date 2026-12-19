import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { THEME_THUMB_HEIGHT, THEME_THUMB_WIDTH, themePreviewSrc } from "../src/lib/theme-thumb.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function pngSize(file: string): { width: number; height: number } {
  const bytes = fs.readFileSync(file);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test("local theme previews exist and use the 1440x900 light screenshots", () => {
  assert.equal(THEME_THUMB_WIDTH, 1440);
  assert.equal(THEME_THUMB_HEIGHT, 900);
  for (const id of ["fuwari", "firefly", "gyoza", "whono", "constructa", "starfolio", "misthaven", "zaggonaut", "multiterm", "sphere", "cactus"]) {
    const src = themePreviewSrc({ id, thumb: "https://example.com/fallback.png" });
    assert.equal(src, `/landing/theme-${id}-light.png`);
    const file = path.join(root, "public", src);
    assert.equal(fs.existsSync(file), true, `missing ${file}`);
    assert.deepEqual(pngSize(file), { width: 1440, height: 900 });
  }
  assert.equal(themePreviewSrc({ id: "other", thumb: "https://example.com/t.png" }), "https://example.com/t.png");
});
