"use strict";

const { CATEGORIES, FONT_MAP, getFontsByCategory, safeSlice } = require("./fonts");

const PAGE_SIZE = 18;
const ROW_PALETTE = ["primary", "success", "danger"];

function buildFontGridKeyboard({ uid, mode = "pick", cat = "all", page = 0, store, defaultSample }) {
  const favSet = new Set(store.getFavorites(uid));
  const defId = store.getDefaultFont(uid);
  const colorOn = store.getColorGrid(uid);
  const list = getFontsByCategory(cat);
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const p = Math.max(0, Math.min(page, totalPages - 1));
  const slice = list.slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE);

  const rows = [];

  // Top category bar (5 crisp tabs)
  rows.push(
    CATEGORIES.map((c) => {
      const active = c.id === cat;
      const btn = {
        text: active ? `\u2022 ${c.label}` : c.label,
        callback_data: `pg:${mode}:${c.id}:0`,
      };
      if (active) btn.style = c.tabStyle || "primary";
      else if (colorOn && c.id === "color") btn.style = "danger";
      return btn;
    })
  );

  // 3-column visual font grid
  for (let i = 0; i < slice.length; i += 3) {
    const rowIdx = Math.floor(i / 3);
    const rowColor = ROW_PALETTE[rowIdx % ROW_PALETTE.length];
    rows.push(
      slice.slice(i, i + 3).map((f) => {
        const preview = safeSlice(f.fn(f.label), 14);
        const isDef = f.id === defId;
        const isFav = favSet.has(f.id);
        const prefix = isDef ? "\u26A1 " : isFav ? "\u2B50 " : "";
        const btn = {
          text: `${prefix}${preview}`,
          callback_data: `${mode}:${f.id}:${cat}:${p}`,
        };
        if (isDef || isFav) btn.style = "success";
        else if (colorOn) btn.style = rowColor;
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

  // Bottom compact controls
  const sampleText = store.getLastText(uid, defaultSample);
  if (mode === "fav" || mode === "def") {
    const bottom = [
      { text: "\uD83C\uDFA8 Font Picker", callback_data: `pg:pick:${cat}:0`, style: "primary" },
    ];
    if (mode === "def" && defId) {
      bottom.push({ text: "\u274C Clear Default", callback_data: "def:clear:all:0", style: "danger" });
    } else {
      bottom.push({ text: "\uD83D\uDE80 Try Inline", switch_inline_query: sampleText, style: "success" });
    }
    rows.push(bottom);
  } else {
    rows.push([
      { text: `\u26A1 Default`, callback_data: `pg:def:${cat}:0`, style: defId ? "success" : "primary" },
      { text: `\u2B50 Favs (${favSet.size})`, callback_data: `pg:fav:${cat}:0`, style: "success" },
      { text: "\uD83C\uDFB2 Random", callback_data: `rand:${cat}:${p}`, style: "danger" },
    ]);
  }

  return { inline_keyboard: rows };
}

function buildResultKeyboard({ uid, fontId, styledText, cat = "all", page = 0, store, defaultSample }) {
  const isFav = store.getFavorites(uid).includes(fontId);
  const isDef = store.getDefaultFont(uid) === fontId;
  const inlineText = store.getLastText(uid, defaultSample);
  return {
    inline_keyboard: [
      [
        { text: "\uD83D\uDCCB Copy", copy_text: { text: styledText }, style: "primary" },
        isDef
          ? { text: "\u2705 Default", callback_data: `tdef:${fontId}:${cat}:${page}`, style: "success" }
          : { text: "\u26A1 Set Default", callback_data: `tdef:${fontId}:${cat}:${page}`, style: "primary" },
        isFav
          ? { text: "\u2605 Unpin", callback_data: `tfav:${fontId}:${cat}:${page}`, style: "danger" }
          : { text: "\u2B50 Pin", callback_data: `tfav:${fontId}:${cat}:${page}`, style: "success" },
      ],
      [
        { text: "\uD83C\uDFB2 Random", callback_data: `rand:${cat}:${page}`, style: "danger" },
        { text: "\u2728 Combos", callback_data: "combos", style: "primary" },
        { text: "\uD83D\uDE80 Inline", switch_inline_query: inlineText, style: "success" },
      ],
      [
        { text: "\u2B05\uFE0F All Fonts", callback_data: `pg:pick:${cat}:${page}`, style: "primary" },
      ],
    ],
  };
}

function buildQuickDefaultKeyboard({ uid, fontId, styledText, store, defaultSample }) {
  const inlineText = store.getLastText(uid, defaultSample);
  return {
    inline_keyboard: [
      [
        { text: "\uD83D\uDCCB Tap to Copy", copy_text: { text: styledText }, style: "primary" },
        { text: "\uD83C\uDFA8 All Fonts", callback_data: "pg:pick:all:0", style: "success" },
      ],
      [
        { text: "\uD83C\uDFB2 Random", callback_data: "rand:all:0", style: "danger" },
        { text: "\u2728 Combos", callback_data: "combos", style: "primary" },
        { text: "\uD83D\uDE80 Inline", switch_inline_query: inlineText, style: "success" },
      ],
    ],
  };
}

function buildCopyListKeyboard(items) {
  return {
    inline_keyboard: items.map((item, idx) => [
      {
        text: `\uD83D\uDCCB ${safeSlice(item.styled, 36)}`,
        copy_text: { text: item.styled },
        style: ROW_PALETTE[idx % ROW_PALETTE.length],
      },
    ]),
  };
}

function buildSettingsKeyboard({ uid, store }) {
  const preserveLinks = store.getPreserveLinks(uid);
  const colorGrid = store.getColorGrid(uid);
  const defId = store.getDefaultFont(uid);
  const defName = defId && FONT_MAP.get(defId) ? FONT_MAP.get(defId).name : "OFF";
  const sign = store.getSign(uid);
  const signLabel = sign ? `${sign.prefix || ""} ... ${sign.suffix || ""}`.trim() : "OFF";

  return {
    inline_keyboard: [
      [
        {
          text: `\u26A1 Default Font: ${defName}`,
          callback_data: "pg:def:all:0",
          style: defId ? "success" : "primary",
        },
      ],
      [
        {
          text: colorGrid ? "\uD83C\uDFA8 Colorful Grid: ON" : "\uD83C\uDFA8 Colorful Grid: OFF",
          callback_data: "set:color",
          style: colorGrid ? "success" : "danger",
        },
        {
          text: preserveLinks ? "\uD83D\uDD17 Safe Links: ON" : "\uD83D\uDD17 Safe Links: OFF",
          callback_data: "set:preserve",
          style: preserveLinks ? "success" : "danger",
        },
      ],
      [
        {
          text: sign ? `\u2712\uFE0F Clear Sign (${signLabel})` : "\u2712\uFE0F Signature: OFF (use /sign)",
          callback_data: sign ? "set:clearsign" : "noop",
          style: sign ? "danger" : "primary",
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
  buildQuickDefaultKeyboard,
  buildCopyListKeyboard,
  buildBioKeyboard: buildCopyListKeyboard,
  buildSettingsKeyboard,
  PAGE_SIZE,
};
