"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { FONTS, FONT_MAP, CATEGORIES, renderFont, buildStyleCombos, getFontsByCategory, searchFonts } = require("../src/fonts");
const { UserStore } = require("../src/store");
const { orderedFontsFor, buildMiniAppUrl } = require("../src/handlers");
const { buildFontGridKeyboard, buildResultKeyboard, buildSettingsKeyboard } = require("../src/keyboards");
const { startMiniAppServer } = require("../src/server");

test("all 74 fonts have unique IDs and transform text cleanly", () => {
  assert.equal(FONTS.length, 74);
  assert.equal(FONT_MAP.size, FONTS.length);
  const sample = "Hello World 123";
  for (const font of FONTS) {
    const out = renderFont(font, sample, true);
    assert.equal(typeof out, "string");
    assert.ok(out.length > 0, `empty output for ${font.id}`);
    assert.notEqual(out, sample, `unchanged output for ${font.id}`);
  }
});

test("Smart *Highlight* styles only starred words while keeping surrounding text clean", () => {
  const out = renderFont(FONT_MAP.get("sans_bold"), "Kal *party* hai bhai", true);
  assert.equal(out, "Kal 𝗽𝗮𝗿𝘁𝘆 hai bhai");
});

test("Multi-Style Combos generates 6 mixed-style outputs", () => {
  const combos = buildStyleCombos("Hello Bhai", true);
  assert.equal(combos.length, 6);
  for (const c of combos) {
    assert.ok(c.name && c.styled && c.styled !== "Hello Bhai");
  }
});

test("Special Blue prevents mid-word wrapping by avoiding spaces inside words", () => {
  const out = renderFont(FONT_MAP.get("special"), "HELLO WORLD", true);
  const words = out.split("  ");
  assert.equal(words.length, 2);
  assert.ok(!words[0].includes(" "));
  assert.ok(words[0].includes("\u200B"));
});

test("Smart Entity Preserver keeps URLs, @mentions, and #hashtags clickable on plain and framed fonts", () => {
  const input = "Join @Nitesh99390 at https://t.me/novelxplin #update now";
  for (const id of ["sans_bold", "neon_red", "rainbow"]) {
    const out = renderFont(FONT_MAP.get(id), input, true);
    assert.ok(out.includes("@Nitesh99390"));
    assert.ok(out.includes("https://t.me/novelxplin"));
    assert.ok(out.includes("#update"));
  }
});

test("categories cover all 74 fonts including color and bio", () => {
  const validCats = new Set(CATEGORIES.map((c) => c.id));
  for (const font of FONTS) assert.ok(validCats.has(font.cat));
  assert.equal(getFontsByCategory("all").length, 74);
  assert.equal(getFontsByCategory("color").length, 17);
  assert.equal(getFontsByCategory("bio").length, 21);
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
    const { ordered } = orderedFontsFor(101, reloaded);
    assert.equal(ordered[0].id, "neon_red");
    assert.equal(ordered[1].id, "gothic_bold");
    assert.equal(ordered[2].id, "manga");
    assert.equal(ordered[3].id, "runes");
    assert.equal(ordered.length, FONTS.length);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("built-in server serves v4.0 Clean Copy Mini App and /health reports 74 styles", async () => {
  const url = buildMiniAppUrl("https://161-118-176-89.sslip.io/fonts", {
    text: "Kal *party* hai",
    favorites: ["special", "neon_red"],
    preserve: true,
    filterTag: "color",
  });
  assert.equal(new URL(url).searchParams.get("t"), "Kal *party* hai");

  const { server, port } = await startMiniAppServer({
    rootDir: path.join(__dirname, ".."),
    host: "127.0.0.1",
    port: 0,
  });
  try {
    const html = await fetch(`http://127.0.0.1:${port}/fonts`).then((r) => r.text());
    assert.ok(html.includes("Fonts Studio v4"));
    assert.ok(html.includes("two-col"));

    const health = await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.styles, 74);
  } finally {
    server.close();
  }
});

test("keyboards generate colorful 3-column grid and 1-tap copy button", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fonts-kb-"));
  const store = new UserStore(path.join(tmpDir, "store.json"));
  try {
    store.toggleFavorite(42, "script_bold");
    const grid = buildFontGridKeyboard({ uid: 42, mode: "pick", cat: "all", page: 0, store, defaultSample: "Hi" });
    assert.equal(grid.inline_keyboard[0].length, CATEGORIES.length);
    assert.equal(grid.inline_keyboard[1][0].style, "success");
    const res = buildResultKeyboard({ uid: 42, fontId: "script_bold", styledText: "𝓗𝓲", store, defaultSample: "Hi" });
    assert.equal(res.inline_keyboard[0][0].copy_text.text, "𝓗𝓲");
    assert.equal(buildSettingsKeyboard(true, true).inline_keyboard[0][0].style, "success");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
