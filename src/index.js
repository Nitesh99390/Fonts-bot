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
      { command: "start", description: "Open 3-column colorful font picker (74 styles)" },
      { command: "combo", description: "Generate mixed multi-style combos" },
      { command: "bio", description: "Generate stylish Bio & Gamer names" },
      { command: "find", description: "Search fonts by keyword (e.g. /find blue)" },
      { command: "fav", description: "Pin favorite styles to top of inline mode" },
      { command: "settings", description: "Colorful grid & smart link protection" },
      { command: "stats", description: "View your top styles & bot stats" },
      { command: "reset", description: "Clear your favorite fonts" },
    ],
  }).catch(() => {});

  const handlers = createHandlers({ tg, store, config, getBotUsername: () => botUsername });
  console.log(`[boot] Fonts-bot v4.0 online as @${botUsername} (${FONTS.length} styles loaded)`);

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

      for (const upd of updates) {
        offset = upd.update_id + 1;
        if (upd.inline_query) {
          handlers.onInlineQuery(upd.inline_query).catch((e) => console.error("[inline]", e.message));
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
