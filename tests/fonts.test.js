"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { FONTS, FONT_MAP, CATEGORIES, renderFont, getFontsByCategory, searchFonts } = require("../src/fonts");
const { UserStore } = require("../src/store");
const { orderedFontsFor, buildMiniAppUrl } = require("../src/handlers");
const { buildFontGridKeyboard, buildResultKeyboard, buildSettingsKeyboard } = require("../src/keyboards");
const { startMiniAppServer } = require("../src/server");

test("all 64 fonts have unique IDs and transform text cleanly", () => {
  assert.equal(FONTS.length, 64);
  assert.equal(FONT_MAP.size, FONTS.length);
  const sample = "Hello World 123";
  for (const font of FONTS) {
    const out = renderFont(font, sample, true);
    assert.equal(typeof out, "string");
    assert.ok(out.length > 0, `empty output for ${font.id}`);
    assert.notEqual(out, sample, `unchanged output for ${font.id}`);
  }
});

test("Special Blue prevents mid-word wrapping by avoiding spaces inside words", () => {
  const out = renderFont(FONT_MAP.get("special"), "HELLO WORLD", true);
  const words = out.split("  ");
  assert.equal(words.length, 2);
  assert.ok(!words[0].includes(" "), "no spaces inside a word");
  assert.ok(words[0].includes("\u200B"), "zero-width separator prevents flag ligatures");
});

test("Smart Entity Preserver keeps URLs, @mentions, and #hashtags clickable on plain and framed fonts", () => {
  const input = "Join @Nitesh99390 at https://t.me/novelxplin #update now";
  for (const id of ["sans_bold", "neon_red", "rainbow"]) {
    const out = renderFont(FONT_MAP.get(id), input, true);
    assert.ok(out.includes("@Nitesh99390"), `mention intact in ${id}`);
    assert.ok(out.includes("https://t.me/novelxplin"), `URL intact in ${id}`);
    assert.ok(out.includes("#update"), `hashtag intact in ${id}`);
  }
});

test("categories cover all fonts including color and bio", () => {
  const validCats = new Set(CATEGORIES.map((c) => c.id));
  for (const font of FONTS) {
    assert.ok(validCats.has(font.cat), `unknown category ${font.cat}`);
  }
  assert.equal(getFontsByCategory("all").length, FONTS.length);
  assert.equal(getFontsByCategory("color").length, 12);
  assert.equal(getFontsByCategory("bio").length, 18);
});

test("UserStore pins favorites first, then auto-learned most-used styles", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fonts-bot-"));
  const storePath = path.join(tmpDir, "store.json");
  try {
    const store = new UserStore(storePath, 25);
    store.toggleFavorite(101, "gothic_bold");
    store.toggleFavorite(101, "neon_red");
    store.recordStyleUse(101, "manga", true);
    store.recordStyleUse(101, "manga", true);
    store.recordStyleUse(101, "runes", true);
    store.flush();

    const reloaded = new UserStore(storePath, 25);
    assert.deepEqual(reloaded.getFavorites(101), ["neon_red", "gothic_bold"]);

    const { ordered } = orderedFontsFor(101, reloaded);
    assert.equal(ordered[0].id, "neon_red");
    assert.equal(ordered[1].id, "gothic_bold");
    assert.equal(ordered[2].id, "manga");
    assert.equal(ordered[3].id, "runes");
    assert.equal(ordered.length, FONTS.length);

    const colorOnly = searchFonts("color", ordered);
    assert.ok(colorOnly.length >= 12);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("buildMiniAppUrl builds clean inline Web App URL and built-in server serves docs/index.html", async () => {
  const url = buildMiniAppUrl("https://example.com/fonts", {
    text: "Hello Bhai",
    favorites: ["special", "neon_red"],
    preserve: true,
    filterTag: "color",
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get("t"), "Hello Bhai");
  assert.equal(parsed.searchParams.get("f"), "special,neon_red");
  assert.equal(parsed.searchParams.get("p"), "1");
  assert.equal(parsed.searchParams.get("c"), "color");

  const { server, port } = await startMiniAppServer({
    rootDir: path.join(__dirname, ".."),
    host: "127.0.0.1",
    port: 0,
  });
  try {
    const res = await fetch(`http://127.0.0.1:${port}/fonts`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes("Clean Copy Studio"));
    assert.ok(html.includes("tg.close()"));

    const health = await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.styles, 64);
  } finally {
    server.close();
  }
});

test("keyboards generate colorful 3-column grid, settings toggle, and 1-tap copy button", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fonts-kb-"));
  const store = new UserStore(path.join(tmpDir, "store.json"));
  try {
    store.toggleFavorite(42, "script_bold");
    const grid = buildFontGridKeyboard({ uid: 42, mode: "pick", cat: "all", page: 0, store, defaultSample: "Hi" });
    assert.equal(grid.inline_keyboard[0].length, CATEGORIES.length);
    assert.equal(grid.inline_keyboard[1][0].style, "success");
    assert.equal(grid.inline_keyboard[1][1].style, "primary");
    assert.equal(grid.inline_keyboard[2][0].style, "success");
    assert.equal(grid.inline_keyboard[3][0].style, "danger");

    assert.equal(store.toggleColorGrid(42), false);
    const settingsKb = buildSettingsKeyboard(true, false);
    assert.equal(settingsKb.inline_keyboard[0][0].style, "danger");

    const res = buildResultKeyboard({ uid: 42, fontId: "script_bold", styledText: "𝓗𝓲", store, defaultSample: "Hi" });
    assert.equal(res.inline_keyboard[0][0].copy_text.text, "𝓗𝓲");
    assert.equal(res.inline_keyboard[0][1].style, "danger");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
