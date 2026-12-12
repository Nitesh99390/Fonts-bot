#!/usr/bin/env node
"use strict";

const { loadConfig } = require("./config");
const { FONTS } = require("./fonts");
const { UserStore } = require("./store");
const { TelegramClient } = require("./telegram");
const { createHandlers } = require("./handlers");
const { startMiniAppServer } = require("./server");

async function main() {
  const config = loadConfig();
  if (!config.token) {
    console.error("[fatal] BOT_TOKEN is not set. Copy .env.example to .env and add your BotFather token.");
    process.exit(1);
  }

  const tg = new TelegramClient(config.token);
  const store = new UserStore(config.storeFile, config.maxFavorites);
  let botUsername = "";
  let running = true;
  let webServer = null;

  if (config.webPort > 0) {
    try {
      const started = await startMiniAppServer({
        rootDir: config.rootDir,
        host: config.webHost,
        port: config.webPort,
      });
      webServer = started.server;
      console.log(`[web] Clean Copy Mini App server listening on http://${started.host}:${started.port}`);
    } catch (err) {
      console.error("[web] failed to start Mini App server:", err.message);
    }
  }

  const me = await tg.call("getMe");
  botUsername = me.username || "";

  await tg.call("setMyCommands", {
    commands: [
      { command: "start", description: "Open clean 74-font picker" },
      { command: "default", description: "Set #1 Default font (auto-reply & inline top)" },
      { command: "style", description: "Style a replied message (works in groups)" },
      { command: "combo", description: "Mixed multi-style combos" },
      { command: "dec", description: "Aesthetic decorated frames" },
      { command: "sym", description: "Dividers, symbols & kaomoji" },
      { command: "bio", description: "Stylish Bio & Gamer names" },
      { command: "plain", description: "Convert fancy Unicode back to normal text" },
      { command: "sign", description: "Set custom prefix/suffix signature frame" },
      { command: "fav", description: "Pin favorite fonts to top" },
      { command: "settings", description: "Default font, grid colors & link safety" },
      { command: "stats", description: "Your top styles & bot stats" },
    ],
  }).catch(() => {});

  const handlers = createHandlers({ tg, store, config, getBotUsername: () => botUsername });
  console.log(`[boot] Fonts-bot v5.1 online as @${botUsername} (${FONTS.length} styles loaded)`);

  const shutdown = (sig) => {
    if (!running) return;
    running = false;
    console.log(`[shutdown] received ${sig}, flushing store...`);
    store.flush();
    if (webServer) webServer.close();
    process.exit(0);
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  let offset = 0;
  let backoffMs = 1000;

  while (running) {
    try {
      const updates = await tg.call(
        "getUpdates",
        {
          offset,
          timeout: config.pollTimeout,
          allowed_updates: ["inline_query", "chosen_inline_result", "message", "callback_query"],
        },
        { timeoutMs: (config.pollTimeout + 10) * 1000, retries: 0 }
      );
      backoffMs = 1000;

      // Keep only the latest inline_query per user in this batch so rapid typing never clogs or hangs
      const latestInlineByUser = new Map();
      for (const upd of updates) {
        offset = upd.update_id + 1;
        if (upd.inline_query && upd.inline_query.from?.id) {
          latestInlineByUser.set(upd.inline_query.from.id, upd.inline_query);
        }
      }
      for (const upd of updates) {
        if (upd.inline_query) {
          const uid = upd.inline_query.from?.id;
          if (!uid || latestInlineByUser.get(uid) === upd.inline_query) {
            handlers.onInlineQuery(upd.inline_query).catch((e) => console.error("[inline]", e.message));
          }
        } else if (upd.chosen_inline_result) {
          handlers.onChosenInlineResult(upd.chosen_inline_result).catch((e) => console.error("[chosen]", e.message));
        } else if (upd.callback_query) {
          handlers.onCallbackQuery(upd.callback_query).catch((e) => console.error("[callback]", e.message));
        } else if (upd.message) {
          handlers.onMessage(upd.message).catch((e) => console.error("[message]", e.message));
        }
      }
    } catch (err) {
      if (!running) break;
      if (err.name !== "AbortError") {
        console.error("[poll]", err.message);
        await new Promise((r) => setTimeout(r, backoffMs));
        backoffMs = Math.min(backoffMs * 2, 15000);
      }
    }
  }
}

main().catch((err) => {
  console.error("[fatal]", err);
  process.exit(1);
});
