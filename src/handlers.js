"use strict";

const { FONTS, FONT_MAP, getFontsByCategory, renderFont, buildStyleCombos, searchFonts } = require("./fonts");
const {
  buildFontGridKeyboard,
  buildResultKeyboard,
  buildBioKeyboard,
  buildSettingsKeyboard,
} = require("./keyboards");

const INLINE_PAGE_SIZE = 30;

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function buildMiniAppUrl(baseUrl, { text = "", favorites = [], preserve = true, filterTag = "" } = {}) {
  if (!baseUrl) return "";
  const url = new URL(baseUrl);
  if (text) url.searchParams.set("t", String(text).slice(0, 400));
  if (favorites.length) url.searchParams.set("f", favorites.slice(0, 15).join(","));
  url.searchParams.set("p", preserve ? "1" : "0");
  if (filterTag) url.searchParams.set("c", filterTag.toLowerCase().slice(0, 20));
  return url.toString();
}

/**
 * Smart ranking:
 * 1. Pinned Favorites (exact user order)
 * 2. Auto-learned Most Used styles (descending usage count)
 * 3. Remaining styles (curated order)
 */
function orderedFontsFor(uid, store, filterTag = "") {
  const favIds = store.getFavorites(uid);
  const favSet = new Set(favIds);
  const usage = store.getUsageMap(uid);

  const pinned = favIds.map((id) => FONT_MAP.get(id)).filter(Boolean);
  const others = FONTS.filter((f) => !favSet.has(f.id));

  others.sort((a, b) => (Number(usage[b.id]) || 0) - (Number(usage[a.id]) || 0));

  if (filterTag && filterTag.toLowerCase() === "fav") {
    return { favSet, usage, ordered: pinned.length ? pinned : [...pinned, ...others] };
  }

  const combined = [...pinned, ...others];
  return {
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

    // Smart inline filter: "@bot #color Hello", "@bot #combo Hello Bhai", "@bot #fav Hello"
    const tagMatch = raw.match(/^#([a-zA-Z0-9_-]+)\s+([\s\S]+)$/);
    if (tagMatch) {
      filterTag = tagMatch[1];
      raw = tagMatch[2].trim();
    }

    const isSample = raw.length === 0;
    const text = (isSample ? config.defaultSample : raw).slice(0, 1000);
    const preserve = store.getPreserveLinks(uid);
    const favIds = store.getFavorites(uid);
    const botUser = getBotUsername();

    let results = [];
    let nextOffset = "";
    const offset = Math.max(0, Number(iq.offset) || 0);

    if (filterTag.toLowerCase() === "combo" || filterTag.toLowerCase() === "mix") {
      const combos = buildStyleCombos(text, preserve);
      results = combos.map((c, idx) => ({
        type: "article",
        id: `combo_${idx}`,
        title: c.styled.slice(0, 120),
        description: `\u2728 Combo \u2022 ${c.name}`,
        input_message_content: { message_text: c.styled },
      }));
    } else {
      const { favSet, usage, ordered } = orderedFontsFor(uid, store, filterTag);
      const slice = ordered.slice(offset, offset + INLINE_PAGE_SIZE);
      nextOffset = offset + INLINE_PAGE_SIZE < ordered.length ? String(offset + INLINE_PAGE_SIZE) : "";

      results = slice.map((f) => {
        const styled = renderFont(f, text, preserve);
        const isFav = favSet.has(f.id);
        const count = Number(usage[f.id]) || 0;
        const badge = isFav
          ? `\u2B50 Favorite \u2022 ${f.name}`
          : count >= 2
            ? `\uD83D\uDD25 Frequently Used \u2022 ${f.name}`
            : f.name;
        return {
          type: "article",
          id: f.id,
          title: styled.slice(0, 120),
          description: isSample ? `${badge} \u2014 type text after @${botUser}` : badge,
          input_message_content: { message_text: styled },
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
        preserve,
        filterTag,
      });
      payload.button = {
        text: isSample
          ? "\uD83D\uDCCB Clean Copy Studio (No via @bot)"
          : `\uD83D\uDCCB Copy Clean (No via @bot) \u2022 ${text.slice(0, 18)}`,
        web_app: { url: webAppUrl },
      };
    }

    if (offset === 0) store.recordInline();
    await tg.call("answerInlineQuery", payload);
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

    if (text.startsWith("/fav")) {
      const count = store.getFavorites(uid).length;
      await tg.call("sendMessage", {
        chat_id: chatId,
        text:
          `\u2B50 <b>Favorite Fonts (${count})</b>\n` +
          `Tap any font below to pin/unpin it. Pinned styles always appear <b>first</b> in inline mode &amp; Clean Copy Studio!`,
        parse_mode: "HTML",
        reply_markup: buildFontGridKeyboard({ uid, mode: "fav", cat: "all", page: 0, store, defaultSample: config.defaultSample }),
      });
      return;
    }

    if (text.startsWith("/combo")) {
      const input = text.replace(/^\/combo(?:@\S+)?\s*/i, "").trim() || store.getLastText(uid, config.defaultSample);
      const combos = buildStyleCombos(input, store.getPreserveLinks(uid));
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\u2728 <b>Multi-Style Combos for:</b> <code>${escapeHtml(input)}</code>\nTap any colorful button to copy instantly:`,
        parse_mode: "HTML",
        reply_markup: buildBioKeyboard(combos),
      });
      return;
    }

    if (text.startsWith("/find")) {
      const keyword = text.replace(/^\/find(?:@\S+)?\s*/i, "").trim();
      if (!keyword) {
        await tg.call("sendMessage", {
          chat_id: chatId,
          text: "\uD83D\uDD0D Usage: <code>/find blue</code>, <code>/find gamer</code>, <code>/find neon</code>, or <code>/find gothic</code>",
          parse_mode: "HTML",
        });
        return;
      }
      const matched = searchFonts(keyword, FONTS).slice(0, 10);
      const sample = store.getLastText(uid, config.defaultSample);
      const items = matched.map((f) => ({ id: f.id, styled: renderFont(f, sample, store.getPreserveLinks(uid)) }));
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\uD83D\uDD0D <b>Matched styles for "${escapeHtml(keyword)}"</b> (tap to 1-tap copy):`,
        parse_mode: "HTML",
        reply_markup: buildBioKeyboard(items),
      });
      return;
    }

    if (text.startsWith("/bio")) {
      const name = text.replace(/^\/bio(?:@\S+)?\s*/i, "").trim() || msg.from?.first_name || "Nitesh";
      const bioFonts = [...getFontsByCategory("color").slice(4, 9), ...getFontsByCategory("bio").slice(0, 7)];
      const items = bioFonts.slice(0, 10).map((f) => ({ id: f.id, styled: renderFont(f, name, false) }));
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: `\uD83D\uDC51 <b>Stylish Bio &amp; Name Pack for:</b> <code>${escapeHtml(name)}</code>\nTap any colorful button below to copy instantly:`,
        parse_mode: "HTML",
        reply_markup: buildBioKeyboard(items),
      });
      return;
    }

    if (text.startsWith("/settings")) {
      const preserve = store.getPreserveLinks(uid);
      const colorGrid = store.getColorGrid(uid);
      await tg.call("sendMessage", {
        chat_id: chatId,
        text:
          `\u2699\uFE0F <b>Smart Font Settings</b>\n\n` +
          `\u2022 <b>Colorful Button Grid:</b> Shows vibrant Blue / Green / Red buttons across the 3-column picker.\n` +
          `\u2022 <b>Protect Links &amp; @mentions:</b> Keeps <code>https://</code> links, <code>@usernames</code>, and <code>#hashtags</code> clickable.`,
        parse_mode: "HTML",
        reply_markup: buildSettingsKeyboard(preserve, colorGrid),
      });
      return;
    }

    if (text.startsWith("/reset")) {
      store.clearFavorites(uid);
      await tg.call("sendMessage", {
        chat_id: chatId,
        text: "\u2705 Your favorite fonts list has been cleared.",
      });
      return;
    }

    if (text.startsWith("/stats")) {
      const s = store.getStats();
      const myFavs = store.getFavorites(uid).length;
      const myTop = Object.entries(store.getUsageMap(uid))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id, n]) => `${FONT_MAP.get(id)?.name || id} (${n})`)
        .join(", ");
      await tg.call("sendMessage", {
        chat_id: chatId,
        text:
          `\uD83D\uDCCA <b>Font Studio Pro v4.0 Stats</b>\n\n` +
          `\u2022 Total styles: <b>${FONTS.length}</b>\n` +
          `\u2022 Your favorites: <b>${myFavs}</b>\n` +
          `\u2022 Most used by you: <b>${escapeHtml(myTop || "None yet")}</b>\n` +
          `\u2022 Inline queries served: <b>${s.inlineQueries}</b>\n` +
          `\u2022 Inline picks learned: <b>${s.chosenInline}</b>`,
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
          `\u2728 <b>Font Studio Pro v4.0 \u2022 ${FONTS.length} Smart Styles</b>\n\n` +
          `\u2022 <b>Clean Inline Copy:</b> Type <code>@${botUser} Hello</code> in any chat \u2192 tap <b>\uD83D\uDCCB Copy Clean</b> (zero <code>via @bot</code>!).\n` +
          `\u2022 <b>Smart Highlight:</b> Wrap words in stars like <code>Kal *party* hai</code> to style ONLY highlighted words!\n` +
          `\u2022 <b>Power Commands:</b> <code>/combo</code> (mixed styles), <code>/bio</code> (gamer names), <code>/find blue</code>, <code>/fav</code>.\n` +
          `\u2022 <b>Inline Filters:</b> <code>#color</code>, <code>#combo</code>, <code>#bio</code>, <code>#fav</code>`,
        parse_mode: "HTML",
        reply_markup: buildFontGridKeyboard({ uid, mode: "pick", cat: "all", page: 0, store, defaultSample: config.defaultSample }),
      });
      return;
    }

    if (msg.chat?.type === "private") {
      const clean = text.slice(0, 500);
      store.setLastText(uid, clean);
      const favIds = store.getFavorites(uid).slice(0, 3);
      const favPreview = favIds
        .map((id) => FONT_MAP.get(id))
        .filter(Boolean)
        .map((f) => `\u2B50 <code>${escapeHtml(renderFont(f, clean, store.getPreserveLinks(uid)))}</code>`)
        .join("\n");
      const header = favPreview
        ? `\u270D\uFE0F <b>Text:</b> ${escapeHtml(clean)}\n\n<b>Quick Favorites (tap to copy):</b>\n${favPreview}\n\nOr pick any of ${FONTS.length} styles below:`
        : `\u270D\uFE0F <b>Text:</b> ${escapeHtml(clean)}\n\nChoose any of ${FONTS.length} styles below:`;

      await tg.call("sendMessage", {
        chat_id: chatId,
        text: header,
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

    const [act, a1, a2, a3] = data.split(":");
    const botUser = getBotUsername();

    if (act === "set" && (a1 === "preserve" || a1 === "color")) {
      const preserve = a1 === "preserve" ? store.togglePreserveLinks(uid) : store.getPreserveLinks(uid);
      const colorGrid = a1 === "color" ? store.toggleColorGrid(uid) : store.getColorGrid(uid);
      await tg.call("editMessageReplyMarkup", {
        chat_id: chatId,
        message_id: msgId,
        reply_markup: buildSettingsKeyboard(preserve, colorGrid),
      }).catch(() => {});
      await tg.call("answerCallbackQuery", {
        callback_query_id: cb.id,
        text:
          a1 === "color"
            ? (colorGrid ? "Colorful Button Grid enabled!" : "Clean minimal grid enabled")
            : (preserve ? "Links & @mentions will stay clickable" : "All text will be styled"),
      });
      return;
    }

    if (act === "pg") {
      const mode = a1 === "fav" ? "fav" : "pick";
      const cat = a2 || "all";
      const page = Number(a3) || 0;
      const count = store.getFavorites(uid).length;
      const text =
        mode === "fav"
          ? `\u2B50 <b>Favorite Fonts (${count})</b>\nTap any font below to pin/unpin it. Pinned styles always appear <b>first</b> in <code>@${botUser}</code> inline mode!`
          : `\u270D\uFE0F <b>Text:</b> ${escapeHtml(store.getLastText(uid, config.defaultSample))}\n\nChoose a font style below:`;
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

    if (act === "fav") {
      const font = FONT_MAP.get(a1);
      if (!font) return;
      const cat = a2 || "all";
      const page = Number(a3) || 0;
      const { added, favorites } = store.toggleFavorite(uid, font.id);
      await tg.call("editMessageText", {
        chat_id: chatId,
        message_id: msgId,
        text:
          `\u2B50 <b>Favorite Fonts (${favorites.length})</b>\n` +
          `Tap any font below to pin/unpin it. Pinned styles always appear <b>first</b> in <code>@${botUser}</code> inline mode!`,
        parse_mode: "HTML",
        reply_markup: buildFontGridKeyboard({ uid, mode: "fav", cat, page, store, defaultSample: config.defaultSample }),
      }).catch(() => {});
      await tg.call("answerCallbackQuery", {
        callback_query_id: cb.id,
        text: added ? `\u2B50 ${font.name} pinned to top!` : `Removed ${font.name}`,
      });
      return;
    }

    if (act === "rand") {
      const cat = a1 || "all";
      const page = Number(a2) || 0;
      const pool = getFontsByCategory(cat);
      const font = pool[Math.floor(Math.random() * pool.length)] || FONTS[0];
      const baseText = store.getLastText(uid, config.defaultSample);
      const styled = renderFont(font, baseText, store.getPreserveLinks(uid));
      const isFav = store.getFavorites(uid).includes(font.id);
      store.recordStyleUse(uid, font.id, false);
      await tg.call("editMessageText", {
        chat_id: chatId,
        message_id: msgId,
        text: `${escapeHtml(styled)}\n\n<i>\uD83C\uDFB2 ${escapeHtml(font.name)}${isFav ? " \u2022 \u2B50 Favorite" : ""}</i>`,
        parse_mode: "HTML",
        reply_markup: buildResultKeyboard({ uid, fontId: font.id, styledText: styled, cat, page, store, defaultSample: config.defaultSample }),
      }).catch(() => {});
      await tg.call("answerCallbackQuery", { callback_query_id: cb.id, text: `\uD83C\uDFB2 ${font.name}` });
      return;
    }

    if (act === "pick" || act === "tfav") {
      const font = FONT_MAP.get(a1);
      if (!font) return;
      const cat = a2 || "all";
      const page = Number(a3) || 0;
      let toast = "";
      if (act === "tfav") {
        const { added } = store.toggleFavorite(uid, font.id);
        toast = added ? `\u2B50 ${font.name} pinned to top!` : `Removed ${font.name}`;
      } else {
        store.recordStyleUse(uid, font.id, false);
      }
      const baseText = store.getLastText(uid, config.defaultSample);
      const styled = renderFont(font, baseText, store.getPreserveLinks(uid));
      const isFav = store.getFavorites(uid).includes(font.id);

      await tg.call("editMessageText", {
        chat_id: chatId,
        message_id: msgId,
        text: `${escapeHtml(styled)}\n\n<i>${escapeHtml(font.name)}${isFav ? " \u2022 \u2B50 Favorite" : ""}</i>`,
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
