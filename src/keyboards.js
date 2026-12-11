"use strict";

const { CATEGORIES, getFontsByCategory } = require("./fonts");

const PAGE_SIZE = 18;
const ROW_PALETTE = ["primary", "success", "danger"];

function buildFontGridKeyboard({ uid, mode = "pick", cat = "all", page = 0, store, defaultSample }) {
  const favSet = new Set(store.getFavorites(uid));
  const colorOn = store.getColorGrid(uid);
  const list = getFontsByCategory(cat);
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const p = Math.max(0, Math.min(page, totalPages - 1));
  const slice = list.slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE);

  const rows = [];

  // Top category bar (5 crisp tabs — zero truncation on mobile)
  rows.push(
    CATEGORIES.map((c) => {
      const active = c.id === cat;
      const btn = {
        text: active ? `\u2022 ${c.label}` : c.label,
        callback_data: `pg:${mode}:${c.id}:0`,
      };
      if (active) {
        btn.style = c.tabStyle || "primary";
      } else if (colorOn && c.id === "color") {
        btn.style = "danger";
      }
      return btn;
    })
  );

  // 3-column colorful visual font grid
  for (let i = 0; i < slice.length; i += 3) {
    const rowIdx = Math.floor(i / 3);
    const rowColor = ROW_PALETTE[rowIdx % ROW_PALETTE.length];
    rows.push(
      slice.slice(i, i + 3).map((f) => {
        const preview = f.fn(f.label).slice(0, 18);
        const isFav = favSet.has(f.id);
        const btn = {
          text: isFav ? `\u2B50 ${preview}` : preview,
          callback_data: `${mode}:${f.id}:${cat}:${p}`,
        };
        if (isFav) {
          btn.style = "success";
        } else if (colorOn) {
          btn.style = rowColor;
        }
        return btn;
      })
    );
  }

  // Pagination row
  if (totalPages > 1) {
    const nav = [];
    if (p > 0) nav.push({ text: "\u2B05\uFE0F Prev", callback_data: `pg:${mode}:${cat}:${p - 1}`, style: "primary" });
    nav.push({ text: `${p + 1} / ${totalPages}`, callback_data: "noop" });
    if (p < totalPages - 1) nav.push({ text: "Next \u27A1\uFE0F", callback_data: `pg:${mode}:${cat}:${p + 1}`, style: "primary" });
    rows.push(nav);
  }

  // Bottom colorful smart controls
  const sampleText = store.getLastText(uid, defaultSample);
  if (mode === "fav") {
    rows.push([
      { text: "\uD83C\uDFA8 Font Picker", callback_data: `pg:pick:${cat}:0`, style: "primary" },
      { text: "\uD83D\uDE80 Try Inline", switch_inline_query: sampleText, style: "success" },
    ]);
  } else {
    rows.push([
      { text: `\u2B50 Favs (${favSet.size})`, callback_data: `pg:fav:${cat}:0`, style: "success" },
      { text: "\uD83C\uDFB2 Random", callback_data: `rand:${cat}:${p}`, style: "danger" },
      { text: "\uD83D\uDE80 Inline", switch_inline_query: sampleText, style: "primary" },
    ]);
  }

  return { inline_keyboard: rows };
}

function buildResultKeyboard({ uid, fontId, styledText, cat = "all", page = 0, store, defaultSample }) {
  const isFav = store.getFavorites(uid).includes(fontId);
  const inlineText = store.getLastText(uid, defaultSample);
  return {
    inline_keyboard: [
      [
        { text: "\uD83D\uDCCB Tap to Copy", copy_text: { text: styledText }, style: "primary" },
        isFav
          ? { text: "\u2605 Unpin Fav", callback_data: `tfav:${fontId}:${cat}:${page}`, style: "danger" }
          : { text: "\u2B50 Pin to Top", callback_data: `tfav:${fontId}:${cat}:${page}`, style: "success" },
      ],
      [
        { text: "\uD83C\uDFB2 Surprise Me", callback_data: `rand:${cat}:${page}`, style: "danger" },
        { text: "\uD83D\uDCE4 Send Inline", switch_inline_query: inlineText, style: "primary" },
      ],
      [
        { text: "\u2B05\uFE0F Back to All Fonts", callback_data: `pg:pick:${cat}:${page}`, style: "success" },
      ],
    ],
  };
}

function buildBioKeyboard(items) {
  return {
    inline_keyboard: items.map((item, idx) => [
      {
        text: `\uD83D\uDCCB ${item.styled.slice(0, 42)}`,
        copy_text: { text: item.styled },
        style: ROW_PALETTE[idx % ROW_PALETTE.length],
      },
    ]),
  };
}

function buildSettingsKeyboard(preserveLinks, colorGrid = true) {
  return {
    inline_keyboard: [
      [
        {
          text: colorGrid ? "\uD83C\uDFA8 Colorful Button Grid: ON" : "\uD83C\uDFA8 Colorful Button Grid: OFF",
          callback_data: "set:color",
          style: colorGrid ? "success" : "danger",
        },
      ],
      [
        {
          text: preserveLinks ? "\uD83D\uDD17 Protect Links & @mentions: ON" : "\uD83D\uDD17 Protect Links & @mentions: OFF",
          callback_data: "set:preserve",
          style: preserveLinks ? "success" : "danger",
        },
      ],
      [
        { text: "\u2B50 Manage Favorites", callback_data: "pg:fav:all:0", style: "primary" },
      ],
    ],
  };
}

module.exports = {
  buildFontGridKeyboard,
  buildResultKeyboard,
  buildBioKeyboard,
  buildSettingsKeyboard,
  PAGE_SIZE,
};
