"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { FONTS, FONT_MAP, CATEGORIES, renderFont, getFontsByCategory, searchFonts } = require("../src/fonts");
const { UserStore } = require("../src/store");
const { orderedFontsFor } = require("../src/handlers");
const { buildFontGridKeyboard, buildResultKeyboard } = require("../src/keyboards");

test("all 54 fonts have unique IDs and transform text cleanly", () => {
  assert.equal(FONTS.length, 54);
  assert.equal(FONT_MAP.size, FONTS.length);
  const sample = "Hello World 123";
  for (const font of FONTS) {
    const out = renderFont(font, sample, true);
    assert.equal(typeof out, "string");
    assert.ok(out.length > 0, `empty output for ${font.id}`);
    assert.notEqual(out, sample, `unchanged output for ${font.id}`);
  }
});

test("Smart Entity Preserver keeps URLs, @mentions, and #hashtags clickable", () => {
  const font = FONT_MAP.get("sans_bold");
  const input = "Join @Nitesh99390 at https://t.me/novelxplin #update now";
  const out = renderFont(font, input, true);
  assert.ok(out.includes("@Nitesh99390"), "mention must remain intact");
  assert.ok(out.includes("https://t.me/novelxplin"), "URL must remain intact");
  assert.ok(out.includes("#update"), "hashtag must remain intact");
  assert.ok(out.startsWith("𝗝𝗼𝗶𝗻 "), "normal words must be styled");
});

test("categories cover all fonts including bio", () => {
  const validCats = new Set(CATEGORIES.map((c) => c.id));
  for (const font of FONTS) {
    assert.ok(validCats.has(font.cat), `unknown category ${font.cat}`);
  }
  assert.equal(getFontsByCategory("all").length, FONTS.length);
  assert.ok(getFontsByCategory("bio").length >= 8);
});

test("UserStore pins favorites first, then auto-learned most-used styles", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fonts-bot-"));
  const storePath = path.join(tmpDir, "store.json");
  try {
    const store = new UserStore(storePath, 25);
    store.toggleFavorite(101, "gothic_bold");
    store.toggleFavorite(101, "fire");
    store.recordStyleUse(101, "manga", true);
    store.recordStyleUse(101, "manga", true);
    store.recordStyleUse(101, "manga", true);
    store.recordStyleUse(101, "runes", true);
    store.flush();

    const reloaded = new UserStore(storePath, 25);
    assert.deepEqual(reloaded.getFavorites(101), ["fire", "gothic_bold"]);

    const { ordered } = orderedFontsFor(101, reloaded);
    assert.equal(ordered[0].id, "fire");
    assert.equal(ordered[1].id, "gothic_bold");
    assert.equal(ordered[2].id, "manga");
    assert.equal(ordered[3].id, "runes");
    assert.equal(ordered.length, FONTS.length);

    const favOnly = orderedFontsFor(101, reloaded, "fav").ordered;
    assert.deepEqual(favOnly.map((f) => f.id), ["fire", "gothic_bold"]);

    const filtered = searchFonts("gothic", ordered);
    assert.ok(filtered.every((f) => f.id.includes("gothic")));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("keyboards generate valid 3-column grid and 1-tap copy button", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fonts-kb-"));
  const store = new UserStore(path.join(tmpDir, "store.json"));
  try {
    store.toggleFavorite(42, "script_bold");
    const grid = buildFontGridKeyboard({ uid: 42, mode: "pick", cat: "all", page: 0, store, defaultSample: "Hi" });
    assert.equal(grid.inline_keyboard[0].length, CATEGORIES.length);

    const res = buildResultKeyboard({ uid: 42, fontId: "script_bold", styledText: "𝓗𝓲", store, defaultSample: "Hi" });
    assert.equal(res.inline_keyboard[0][0].copy_text.text, "𝓗𝓲");
    assert.equal(res.inline_keyboard[0][1].style, "danger");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
