"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");

function loadDotEnv(filePath = path.join(ROOT_DIR, ".env")) {
  if (!fs.existsSync(filePath)) return;
  for (const raw of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^(['"])(.*)\1$/, "$2");
    if (key && !(key in process.env)) process.env[key] = val;
  }
}

function loadConfig() {
  loadDotEnv();
  const token = (process.env.BOT_TOKEN || "").trim();
  const dataDir = path.resolve(ROOT_DIR, process.env.DATA_DIR || "data");
  const pollTimeout = Math.max(5, Math.min(50, Number(process.env.POLL_TIMEOUT || 25)));
  const maxFavorites = Math.max(5, Math.min(42, Number(process.env.MAX_FAVORITES || 25)));
  const defaultSample = (process.env.DEFAULT_SAMPLE || "Hello World").trim().slice(0, 60);
  const rawMiniApp = (process.env.MINI_APP_URL ?? "https://nitesh99390.github.io/Fonts-bot/").trim();
  const miniAppUrl = rawMiniApp.toLowerCase() === "off" ? "" : rawMiniApp;
  const webHost = (process.env.WEB_HOST || "127.0.0.1").trim();
  const webPort = Math.max(0, Math.min(65535, Number(process.env.WEB_PORT ?? 3090)));

  return {
    rootDir: ROOT_DIR,
    token,
    dataDir,
    storeFile: path.join(dataDir, "store.json"),
    pollTimeout,
    maxFavorites,
    defaultSample,
    miniAppUrl,
    webHost,
    webPort,
  };
}

module.exports = { loadConfig, loadDotEnv };
