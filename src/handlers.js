"use strict";

const {
  FONTS,
  FONT_MAP,
  SYMBOLS_PACK,
  getFontsByCategory,
  normalizeUnicode,
  renderFont,
  buildStyleCombos,
  buildDecorated,
  buildCaseTools,
  searchFonts,
} = require("./fonts");
const {
  buildFontGridKeyboard,
  buildResultKeyboard,
  buildQuickDefaultKeyboard,
  buildCopyListKeyboard,
  buildSettingsKeyboard,
} = require("./keyboards");

const INLINE_PAGE_SIZE = 30;

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function buildMiniAppUrl(baseUrl, { text = "", favorites = [], defaultFont = "", preserve = true, filterTag = "" } = {}) {
  if (!baseUrl) return "";
  const url = new URL(baseUrl);
  if (text) url.searchParams.set("t", String(text).slice(0, 400));
  if (favorites.length) url.searchParams.set("f", favorites.slice(0, 15).join(","));
  if (defaultFont) url.searchParams.set("d", defaultFont);
  url.searchParams.set("p", preserve ? "1" : "0");
  if (filterTag) url.searchParams.set("c", filterTag.toLowerCase().slice(0, 20));
  return url.toString();
}

/**
 * Smart ranking:
 * 1. Default Font (always Slot #1)
 * 2. Pinned Favorites (exact user order)
 * 3. Auto-learned Most Used styles (descending usage count)
 * 4. Remaining styles (curated order)
 */
function orderedFontsFor(uid, store, filterTag = "") {
  const defId = store.getDefaultFont(uid);
  const favIds = store.getFavorites(uid);
  const favSet = new Set(favIds);
  const usage = store.getUsageMap(uid);

  const topIds = [];
  if (defId && FONT_MAP.has(defId)) topIds.push(defId);
  for (const id of favIds) {
    if (id !== defId && FONT_MAP.has(id)) topIds.push(id);
  }
  const topSet = new Set(topIds);

  const pinned = topIds.map((id) => FONT_MAP.get(id)).filter(Boolean);
  const others = FONTS.filter((f) => !topSet.has(f.id));
  others.sort((a, b) => (Number(usage[b.id]) || 0) - (Number(usage[a.id]) || 0));

  if (filterTag && filterTag.toLowerCase() === "fav") {
    return { defId, favSet, usage, ordered: pinned.length ? pinned : [...pinned, ...others] };
  }

  const combined = [...pinned, ...others];
  return {
    defId,
    favSet,
    usage,
    ordered: filterTag ? searchFonts(filterTag, combined) : combined,
  };
}

function createHandlers({ tg, store, config, getBotUsername }) {
  async function onInlineQuery(iq) {
    const uid = iq.from?.id;
    let raw = (iq.query || "").trim();
    let filterTag = "";

    // Instant inline shortcuts:
    // "#sym" (works without extra text), "#combo Hello", "#dec Hello", "#case Hello", "#color Hello"
    const symOnly = raw.match(/^#(sym|kaomoji|div)\b/i);
    if (symOnly) {
      filterTag = "sym";
      raw = raw.replace(/^#(sym|kaomoji|div)\s*/i, "").trim();
    } else {
      const tagMatch = raw.match(/^#([a-zA-Z0-9_-]+)\s+([\s\S]+)$/);
      if (tagMatch) {
        filterTag = tagMatch[1].toLowerCase();
        raw = tagMatch[2].trim();
      }
    }

    const isSample = raw.length === 0;
    const text = (isSample ? config.defaultSample : raw).slice(0, 1000);
    const preserve = store.getPreserveLinks(uid);
    const favIds = store.getFavorites(uid);
    const defId = store.getDefaultFont(uid);
    const sign = store.getSign(uid);
    const botUser = getBotUsername();

    let results = [];
    let nextOffset = "";
    const offset = Math.max(0, Number(iq.offset) || 0);

    if (filterTag === "sym") {
      const list = raw
        ? SYMBOLS_PACK.filter((s) => s.name.toLowerCase().includes(raw.toLowerCase()))
        : SYMBOLS_PACK;
      const items = list.length ? list : SYMBOLS_PACK;
      results = items.map((s, idx) => ({
        type: "article",
        id: `sym_${idx}`,
        title: safeSlice(s.styled, 80),
        description: `\u2728 Symbol \u2022 ${s.name}`,
        input_message_content: { message_text: s.styled },
      }));
    } else if (filterTag === "combo" || filterTag === "mix") {
      const combos = buildStyleCombos(text, preserve);
      results = combos.map((c, idx) => ({
        type: "article",
        id: `combo_${idx}`,
        title: c.styled.slice(0, 120),
        description: `\u2728 Combo \u2022 ${c.name}`,
        input_message_content: { message_text: c.styled },
      }));
    } else if (filterTag === "dec" || filterTag === "frame") {
      const decs = buildDecorated(text, preserve);
      results = decs.map((d, idx) => ({
        type: "article",
        id: `dec_${idx}`,
        title: d.styled.slice(0, 120),
        description: `\uD83D\uDC51 Decorated \u2022 ${d.name}`,
        input_message_content: { message_text: d.styled },
      }));
    } else if (filterTag === "case" || filterTag === "plain") {
      const tools = buildCaseTools(text);
      results = tools.map((t, idx) => ({
        type: "article",
        id: `case_${idx}`,
        title: t.styled.slice(0, 120),
        description: `\uD83D\uDD24 ${t.name}`,
        input_message_content: { message_text: t.styled },
      }));
    } else {
      const { favSet, usage, ordered } = orderedFontsFor(uid, store, filterTag);
      const slice = ordered.slice(offset, offset + INLINE_PAGE_SIZE);
      nextOffset = offset + INLINE_PAGE_SIZE < ordered.length ? String(offset + INLINE_PAGE_SIZE) : "";

      results = slice.map((f) => {
        const styled = renderFont(f, text, preserve, sign);
        const isDef = f.id === defId;
        const isFav = favSet.has(f.id);
        const count = Number(usage[f.id]) || 0;
        const badge = isDef
          ? `\u26A1 Default \u2022 ${f.name}`
          : isFav
            ? `\u2B50 Favorite \u2022 ${f.name}`
            : count >= 2
              ? `\uD83D\uDD25 Frequently Used \u2022 ${f.name}`
              : f.name;
        return {
          type: "article",
          id: f.id,
          title: styled.slice(0, 120),
          description: isSample ? `${badge} \u2014 type text after @${botUser}` : badge,
          input_message_content: { message_text: safeSlice(styled, 1500) },
        };
      });
    }

    const payload = {
      inline_query_id: iq.id,
      results,
      next_offset: nextOffset,
      cache_time: 1,
      is_personal: true,
    };

    if (config.miniAppUrl) {
      const webAppUrl = buildMiniAppUrl(config.miniAppUrl, {
        text: isSample ? "" : text,
        favorites: favIds,
        defaultFont: defId,
        preserve,
        filterTag,
      });
      payload.button = {
        text: isSample
          ? "\uD83D\uDCCB Clean Copy Studio (No via @bot)"
          : `\uD83D\uDCCB Copy Clean (No via @bot) \u2022 ${safeSlice(text, 16)}`,
        web_app: { url: webAppUrl },
      };
    }

    if (offset === 0) store.recordInline();
    await tg.call("answerInlineQuery", payload, { timeoutMs: 9000, retries: 0 });
  }

  async function onChosenInlineResult(chosen) {
    const uid = chosen.from?.id;
    const fontId = chosen.result_id;
    if (uid && FONT_MAP.has(fontId)) {
      store.recordStyleUse(uid, fontId, true);
    }
  }

  async function onMessage(msg) {
    const chatId = msg.chat?.id;
    const uid = msg.from?.id;
    const text = (msg.text || "").trim();
    if (!chatId || !uid || !text) return;

    const botUser = getBotUsername();
    const replyText = (msg.reply_to_message?.text || msg.reply_to_message?.caption || "").trim();

    // /style (works in groups & private — styles replied message or argument)
    if (text.startsWith("/style")) {
      const arg = text.replace(/^\/style(?:@\S+)?\s*/i, "").trim();
      const target = replyText || arg;
      if (!target) {
        await tg.call("sendMessage", {
          chat_id: chatId,
          text: "\u2728 Reply to any message with <code>/style</code> (or <code>/style blue</code> / <code>/style combo</code>).",
          parse_mode: "HTML",
        });
        return;
      }

      const preserve = store.getPreserveLinks(uid);
      const sign = store.getSign(uid);

      if (replyText && arg.toLowerCase() === "combo") {
        const combos = buildStyleCombos(target, preserve);
        await tg.call("sendMessage", {
          chat_id: chatId,
          reply_to_message_id: msg.message_id,
          text: `\u2728 <b>Combos</b> (tap to copy):`,
          parse_mode: "HTML",
          reply_markup: buildCopyListKeyboard(combos),
        });
        return;
      }

      const defId = store.getDefaultFont(uid);
      const matched = replyText && arg ? searchFonts(arg, FONTS)[0] : (FONT_MAP.get(defId) || FONT_MAP.get("special"));
      const styled = renderFont(matched, target.slice(0, 500), preserve, sign);
      store.recordStyleUse(uid, matched.id, false);
      await tg.call("sendMessage", {
        chat_id: chatId,
        reply_to_message_id: msg.message_id,
        text: `${escapeHtml(styled)}\n\n<i>${escapeHtml(matched.name)}</i>`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[
            { text: "\uD83D\uDCCB Copy", copy_text: { text: styled }, style: "primary" },
          ]],
        },
      });
      return;
    }

    if (text.startsWith("/default")) {
      const defId = store.getDefaultFont(uid);
      const defName = defId && FONT_MAP.get(defId) ? FONT_MAP.get(defId).name : "None";
      await tg.call("sendMessage", {
        chat_id: chatId,
        text:
          `\u26A1 <b>Default Font:</b> ${escapeHtml(defName)}\n` +
          `Tap any style below to auto-convert your messages &amp; pin it to <b>Slot #1</b> in inline mode:`,
        parse_mode: "HTML",
        reply_markup: buildFontGridKeyboard({ uid, mode: "def", cat: "all", page: 0, store, defaultSample: config.defaultSample }),
      });
      return;
    }

    if (text.startsWith("/fav")) {
      const count = store.getFavorites(uid).length;
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\u2B50 <b>Favorite Fonts (${count})</b>\nTap to pin/unpin styles at the top of inline mode:`,
        parse_mode: "HTML",
        reply_markup: buildFontGridKeyboard({ uid, mode: "fav", cat: "all", page: 0, store, defaultSample: config.defaultSample }),
      });
      return;
    }

    if (text.startsWith("/combo")) {
      const input = text.replace(/^\/combo(?:@\S+)?\s*/i, "").trim() || replyText || store.getLastText(uid, config.defaultSample);
      const combos = buildStyleCombos(input, store.getPreserveLinks(uid));
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\u2728 <b>Multi-Style Combos</b> for <code>${escapeHtml(input.slice(0, 60))}</code>:`,
        parse_mode: "HTML",
        reply_markup: buildCopyListKeyboard(combos),
      });
      return;
    }

    if (text.startsWith("/dec")) {
      const input = text.replace(/^\/dec(?:@\S+)?\s*/i, "").trim() || replyText || store.getLastText(uid, config.defaultSample);
      const decs = buildDecorated(input, store.getPreserveLinks(uid));
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\uD83D\uDC51 <b>Decorated Frames</b> for <code>${escapeHtml(input.slice(0, 60))}</code>:`,
        parse_mode: "HTML",
        reply_markup: buildCopyListKeyboard(decs),
      });
      return;
    }

    if (text.startsWith("/sym")) {
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\u2728 <b>Aesthetic Symbols, Dividers &amp; Kaomoji</b> (tap to copy):`,
        parse_mode: "HTML",
        reply_markup: buildCopyListKeyboard(SYMBOLS_PACK),
      });
      return;
    }

    if (text.startsWith("/plain")) {
      const input = text.replace(/^\/plain(?:@\S+)?\s*/i, "").trim() || replyText;
      if (!input) {
        await tg.call("sendMessage", {
          chat_id: chatId,
          text: "\uD83D\uDD24 Send <code>/plain 𝗛𝗲𝗹𝗹𝗼 𝗪𝗼𝗿𝗹𝗱</code> (or reply to a fancy message with <code>/plain</code>) to convert it back to normal text.",
          parse_mode: "HTML",
        });
        return;
      }
      const plain = normalizeUnicode(input);
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `${escapeHtml(plain)}\n\n<i>Clean Plain Text</i>`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "\uD83D\uDCCB Copy Plain", copy_text: { text: plain }, style: "primary" }]],
        },
      });
      return;
    }

    if (text.startsWith("/sign")) {
      const arg = text.replace(/^\/sign(?:@\S+)?\s*/i, "").trim();
      if (!arg) {
        const cur = store.getSign(uid);
        const curText = cur ? `${cur.prefix || ""} ... ${cur.suffix || ""}`.trim() : "OFF";
        await tg.call("sendMessage", {
          chat_id: chatId,
          text:
            `\u2712\uFE0F <b>Custom Signature Frame:</b> ${escapeHtml(curText)}\n\n` +
            `Set: <code>/sign \uD83D\uDC51 | \uD83D\uDC51</code>\n` +
            `Clear: <code>/sign off</code>`,
          parse_mode: "HTML",
        });
        return;
      }
      if (arg.toLowerCase() === "off" || arg.toLowerCase() === "clear") {
        store.clearSign(uid);
        await tg.call("sendMessage", { chat_id: chatId, text: "\u2705 Custom signature cleared." });
        return;
      }
      const parts = arg.split("|");
      const prefix = (parts[0] || "").trim();
      const suffix = (parts.length > 1 ? parts[1] : parts[0]).trim();
      const saved = store.setSign(uid, prefix, suffix);
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\u2705 Signature set: <code>${escapeHtml(saved.prefix)} ... ${escapeHtml(saved.suffix)}</code>`,
        parse_mode: "HTML",
      });
      return;
    }

    if (text.startsWith("/find")) {
      const keyword = text.replace(/^\/find(?:@\S+)?\s*/i, "").trim();
      if (!keyword) {
        await tg.call("sendMessage", {
          chat_id: chatId,
          text: "\uD83D\uDD0D Usage: <code>/find blue</code>, <code>/find neon</code>, <code>/find gamer</code>, <code>/find gothic</code>",
          parse_mode: "HTML",
        });
        return;
      }
      const matched = searchFonts(keyword, FONTS).slice(0, 10);
      const sample = store.getLastText(uid, config.defaultSample);
      const preserve = store.getPreserveLinks(uid);
      const sign = store.getSign(uid);
      const items = matched.map((f) => ({ id: f.id, styled: renderFont(f, sample, preserve, sign) }));
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\uD83D\uDD0D <b>Matched "${escapeHtml(keyword)}"</b> (tap to copy):`,
        parse_mode: "HTML",
        reply_markup: buildCopyListKeyboard(items),
      });
      return;
    }

    if (text.startsWith("/bio")) {
      const name = text.replace(/^\/bio(?:@\S+)?\s*/i, "").trim() || msg.from?.first_name || "Nitesh";
      const bioFonts = [...getFontsByCategory("color").slice(4, 9), ...getFontsByCategory("bio").slice(0, 7)];
      const items = bioFonts.slice(0, 10).map((f) => ({ id: f.id, styled: renderFont(f, name, false) }));
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\uD83D\uDC51 <b>Bio &amp; Gamer Names</b> for <code>${escapeHtml(name)}</code>:`,
        parse_mode: "HTML",
        reply_markup: buildCopyListKeyboard(items),
      });
      return;
    }

    if (text.startsWith("/settings")) {
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\u2699\uFE0F <b>Fonts Studio Settings</b>`,
        parse_mode: "HTML",
        reply_markup: buildSettingsKeyboard({ uid, store }),
      });
      return;
    }

    if (text.startsWith("/reset")) {
      store.clearFavorites(uid);
      store.setDefaultFont(uid, "");
      store.clearSign(uid);
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: "\u2705 Favorites, Default Font, and Signature cleared.",
      });
      return;
    }

    if (text.startsWith("/stats")) {
      const s = store.getStats();
      const myFavs = store.getFavorites(uid).length;
      const defId = store.getDefaultFont(uid);
      const defName = defId && FONT_MAP.get(defId) ? FONT_MAP.get(defId).name : "None";
      const myTop = Object.entries(store.getUsageMap(uid))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id, n]) => `${FONT_MAP.get(id)?.name || id} (${n})`)
        .join(", ");
      await tg.call("sendMessage", {
        chat_id: chatId,
        text:
          `\uD83D\uDCCA <b>Fonts Studio v5.0</b>\n\n` +
          `\u2022 Styles: <b>${FONTS.length}</b> + Combos + Frames + Symbols\n` +
          `\u2022 Default Font: <b>${escapeHtml(defName)}</b>\n` +
          `\u2022 Favorites: <b>${myFavs}</b>\n` +
          `\u2022 Top Used: <b>${escapeHtml(myTop || "None yet")}</b>\n` +
          `\u2022 Inline Queries: <b>${s.inlineQueries}</b>`,
        parse_mode: "HTML",
      });
      return;
    }

    if (text.startsWith("/start") || text.startsWith("/help")) {
      const sample = store.getLastText(uid, config.defaultSample);
      store.setLastText(uid, sample);
      await tg.call("sendMessage", {
        chat_id: chatId,
        text:
          `\u2728 <b>Fonts Studio v5.0</b> \u2022 ${FONTS.length} Styles\n\n` +
          `\u2022 <b>Inline:</b> Type <code>@${botUser} Hello</code> in any chat (filters: <code>#color</code> <code>#combo</code> <code>#dec</code> <code>#case</code> <code>#sym</code>)\n` +
          `\u2022 <b>Highlight:</b> <code>Kal *party* hai</code> styles only starred words\n` +
          `\u2022 <b>Auto-Default:</b> Pick a <code>/default</code> font for instant 1-tap replies &amp; Inline Slot #1`,
        parse_mode: "HTML",
        reply_markup: buildFontGridKeyboard({ uid, mode: "pick", cat: "all", page: 0, store, defaultSample: config.defaultSample }),
      });
      return;
    }

    // Private chat text handling:
    // If user set a Default Font -> ultra-clean instant styled reply + 1-tap copy!
    // Otherwise -> clean compact font picker.
    if (msg.chat?.type === "private") {
      const clean = text.slice(0, 500);
      store.setLastText(uid, clean);
      const defId = store.getDefaultFont(uid);
      const defFont = defId ? FONT_MAP.get(defId) : null;

      if (defFont) {
        const styled = renderFont(defFont, clean, store.getPreserveLinks(uid), store.getSign(uid));
        store.recordStyleUse(uid, defFont.id, false);
        await tg.call("sendMessage", {
          chat_id: chatId,
          text: `${escapeHtml(styled)}\n\n<i>\u26A1 ${escapeHtml(defFont.name)}</i>`,
          parse_mode: "HTML",
          reply_markup: buildQuickDefaultKeyboard({
            uid,
            fontId: defFont.id,
            styledText: styled,
            store,
            defaultSample: config.defaultSample,
          }),
        });
        return;
      }

      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\u270D\uFE0F <b>${escapeHtml(clean)}</b>`,
        parse_mode: "HTML",
        reply_markup: buildFontGridKeyboard({ uid, mode: "pick", cat: "all", page: 0, store, defaultSample: config.defaultSample }),
      });
    }
  }

  async function onCallbackQuery(cb) {
    const uid = cb.from?.id;
    const chatId = cb.message?.chat?.id;
    const msgId = cb.message?.message_id;
    const data = cb.data || "";
    if (!uid || !chatId || !msgId) return;

    if (data === "noop") {
      await tg.call("answerCallbackQuery", { callback_query_id: cb.id });
      return;
    }

    if (data === "combos") {
      const baseText = store.getLastText(uid, config.defaultSample);
      const combos = buildStyleCombos(baseText, store.getPreserveLinks(uid));
      const kb = buildCopyListKeyboard(combos);
      kb.inline_keyboard.push([{ text: "\u2B05\uFE0F All Fonts", callback_data: "pg:pick:all:0", style: "primary" }]);
      await tg.call("editMessageText", {
        chat_id: chatId,
        message_id: msgId,
        text: `\u2728 <b>Multi-Style Combos</b> for <code>${escapeHtml(baseText.slice(0, 60))}</code>:`,
        parse_mode: "HTML",
        reply_markup: kb,
      }).catch(() => {});
      await tg.call("answerCallbackQuery", { callback_query_id: cb.id });
      return;
    }

    const [act, a1, a2, a3] = data.split(":");
    const botUser = getBotUsername();

    if (act === "set") {
      let toast = "";
      if (a1 === "preserve") {
        const v = store.togglePreserveLinks(uid);
        toast = v ? "Safe Links ON" : "Safe Links OFF";
      } else if (a1 === "color") {
        const v = store.toggleColorGrid(uid);
        toast = v ? "Colorful Grid ON" : "Minimal Grid ON";
      } else if (a1 === "clearsign") {
        store.clearSign(uid);
        toast = "Signature cleared";
      }
      await tg.call("editMessageReplyMarkup", {
        chat_id: chatId,
        message_id: msgId,
        reply_markup: buildSettingsKeyboard({ uid, store }),
      }).catch(() => {});
      await tg.call("answerCallbackQuery", { callback_query_id: cb.id, text: toast });
      return;
    }

    if (act === "pg") {
      const mode = a1 === "fav" ? "fav" : a1 === "def" ? "def" : "pick";
      const cat = a2 || "all";
      const page = Number(a3) || 0;
      const count = store.getFavorites(uid).length;
      const defId = store.getDefaultFont(uid);
      const defName = defId && FONT_MAP.get(defId) ? FONT_MAP.get(defId).name : "None";
      const text =
        mode === "fav"
          ? `\u2B50 <b>Favorite Fonts (${count})</b>\nTap to pin/unpin styles in <code>@${botUser}</code>:`
          : mode === "def"
            ? `\u26A1 <b>Default Font:</b> ${escapeHtml(defName)}\nTap any font to set as #1 Default:`
            : `\u270D\uFE0F <b>${escapeHtml(store.getLastText(uid, config.defaultSample))}</b>`;
      await tg.call("editMessageText", {
        chat_id: chatId,
        message_id: msgId,
        text,
        parse_mode: "HTML",
        reply_markup: buildFontGridKeyboard({ uid, mode, cat, page, store, defaultSample: config.defaultSample }),
      }).catch(() => {});
      await tg.call("answerCallbackQuery", { callback_query_id: cb.id });
      return;
    }

    if (act === "def") {
      const cat = a2 || "all";
      const page = Number(a3) || 0;
      let toast = "";
      if (a1 === "clear") {
        store.setDefaultFont(uid, "");
        toast = "Default font cleared";
      } else if (FONT_MAP.has(a1)) {
        const font = FONT_MAP.get(a1);
        store.setDefaultFont(uid, font.id);
        toast = `\u26A1 Default set: ${font.name}`;
      }
      const defId = store.getDefaultFont(uid);
      const defName = defId && FONT_MAP.get(defId) ? FONT_MAP.get(defId).name : "None";
      await tg.call("editMessageText", {
        chat_id: chatId,
        message_id: msgId,
        text: `\u26A1 <b>Default Font:</b> ${escapeHtml(defName)}\nTap any font to set as #1 Default:`,
        parse_mode: "HTML",
        reply_markup: buildFontGridKeyboard({ uid, mode: "def", cat, page, store, defaultSample: config.defaultSample }),
      }).catch(() => {});
      await tg.call("answerCallbackQuery", { callback_query_id: cb.id, text: toast });
      return;
    }

    if (act === "fav") {
      const font = FONT_MAP.get(a1);
      if (!font) return;
      const cat = a2 || "all";
      const page = Number(a3) || 0;
      const { added, favorites } = store.toggleFavorite(uid, font.id);
      await tg.call("editMessageText", {
        chat_id: chatId,
        message_id: msgId,
        text: `\u2B50 <b>Favorite Fonts (${favorites.length})</b>\nTap to pin/unpin styles in <code>@${botUser}</code>:`,
        parse_mode: "HTML",
        reply_markup: buildFontGridKeyboard({ uid, mode: "fav", cat, page, store, defaultSample: config.defaultSample }),
      }).catch(() => {});
      await tg.call("answerCallbackQuery", {
        callback_query_id: cb.id,
        text: added ? `\u2B50 ${font.name} pinned!` : `Removed ${font.name}`,
      });
      return;
    }

    if (act === "rand") {
      const cat = a1 || "all";
      const page = Number(a2) || 0;
      const pool = getFontsByCategory(cat);
      const font = pool[Math.floor(Math.random() * pool.length)] || FONTS[0];
      const baseText = store.getLastText(uid, config.defaultSample);
      const styled = renderFont(font, baseText, store.getPreserveLinks(uid), store.getSign(uid));
      const isDef = store.getDefaultFont(uid) === font.id;
      const isFav = store.getFavorites(uid).includes(font.id);
      store.recordStyleUse(uid, font.id, false);
      const tag = isDef ? " \u2022 \u26A1 Default" : isFav ? " \u2022 \u2B50 Fav" : "";
      await tg.call("editMessageText", {
        chat_id: chatId,
        message_id: msgId,
        text: `${escapeHtml(styled)}\n\n<i>\uD83C\uDFB2 ${escapeHtml(font.name)}${tag}</i>`,
        parse_mode: "HTML",
        reply_markup: buildResultKeyboard({ uid, fontId: font.id, styledText: styled, cat, page, store, defaultSample: config.defaultSample }),
      }).catch(() => {});
      await tg.call("answerCallbackQuery", { callback_query_id: cb.id, text: `\uD83C\uDFB2 ${font.name}` });
      return;
    }

    if (act === "pick" || act === "tfav" || act === "tdef") {
      const font = FONT_MAP.get(a1);
      if (!font) return;
      const cat = a2 || "all";
      const page = Number(a3) || 0;
      let toast = "";
      if (act === "tfav") {
        const { added } = store.toggleFavorite(uid, font.id);
        toast = added ? `\u2B50 ${font.name} pinned!` : `Removed ${font.name}`;
      } else if (act === "tdef") {
        const cur = store.getDefaultFont(uid);
        if (cur === font.id) {
          store.setDefaultFont(uid, "");
          toast = "Default font cleared";
        } else {
          store.setDefaultFont(uid, font.id);
          toast = `\u26A1 Default set: ${font.name}`;
        }
      } else {
        store.recordStyleUse(uid, font.id, false);
      }

      const baseText = store.getLastText(uid, config.defaultSample);
      const styled = renderFont(font, baseText, store.getPreserveLinks(uid), store.getSign(uid));
      const isDef = store.getDefaultFont(uid) === font.id;
      const isFav = store.getFavorites(uid).includes(font.id);
      const tag = isDef ? " \u2022 \u26A1 Default" : isFav ? " \u2022 \u2B50 Fav" : "";

      await tg.call("editMessageText", {
        chat_id: chatId,
        message_id: msgId,
        text: `${escapeHtml(styled)}\n\n<i>${escapeHtml(font.name)}${tag}</i>`,
        parse_mode: "HTML",
        reply_markup: buildResultKeyboard({ uid, fontId: font.id, styledText: styled, cat, page, store, defaultSample: config.defaultSample }),
      }).catch(() => {});
      await tg.call("answerCallbackQuery", {
        callback_query_id: cb.id,
        ...(toast ? { text: toast } : {}),
      });
    }
  }

  return { onInlineQuery, onChosenInlineResult, onMessage, onCallbackQuery };
}

module.exports = { createHandlers, orderedFontsFor, buildMiniAppUrl };
