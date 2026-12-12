"use strict";

const fs = require("node:fs");
const path = require("node:path");

class UserStore {
  constructor(filePath, maxFavorites = 25) {
    this.filePath = filePath;
    this.maxFavorites = maxFavorites;
    this.data = { users: {}, stats: { inlineQueries: 0, chosenInline: 0, conversions: 0 } };
    this.lastText = new Map();
    this._saveTimer = null;
    this._load();
  }

  _load() {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8"));
      if (parsed && typeof parsed === "object") {
        this.data.users = parsed.users && typeof parsed.users === "object" ? parsed.users : {};
        this.data.stats = parsed.stats && typeof parsed.stats === "object"
          ? {
              inlineQueries: Number(parsed.stats.inlineQueries) || 0,
              chosenInline: Number(parsed.stats.chosenInline) || 0,
              conversions: Number(parsed.stats.conversions) || 0,
            }
          : { inlineQueries: 0, chosenInline: 0, conversions: 0 };
      }
    } catch (err) {
      console.error("[store] failed to load:", err.message);
    }
  }

  _ensureUser(uid) {
    const key = String(uid);
    if (!this.data.users[key] || typeof this.data.users[key] !== "object") {
      this.data.users[key] = {
        favorites: [],
        usage: {},
        preserveLinks: true,
        colorGrid: true,
        defaultFont: "",
        sign: null,
      };
    }
    const u = this.data.users[key];
    if (!Array.isArray(u.favorites)) u.favorites = [];
    if (!u.usage || typeof u.usage !== "object") u.usage = {};
    if (typeof u.preserveLinks !== "boolean") u.preserveLinks = true;
    if (typeof u.colorGrid !== "boolean") u.colorGrid = true;
    if (typeof u.defaultFont !== "string") u.defaultFont = "";
    if (u.sign && typeof u.sign !== "object") u.sign = null;
    return u;
  }

  _scheduleSave() {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.flush();
    }, 250);
  }

  flush() {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), "utf8");
      fs.renameSync(tmp, this.filePath);
    } catch (err) {
      console.error("[store] failed to save:", err.message);
    }
  }

  getDefaultFont(uid) {
    const u = this.data.users[String(uid)];
    return typeof u?.defaultFont === "string" ? u.defaultFont : "";
  }

  setDefaultFont(uid, fontId) {
    const u = this._ensureUser(uid);
    u.defaultFont = fontId || "";
    this._scheduleSave();
    return u.defaultFont;
  }

  getSign(uid) {
    const u = this.data.users[String(uid)];
    if (u?.sign && (u.sign.prefix || u.sign.suffix)) return u.sign;
    return null;
  }

  setSign(uid, prefix, suffix) {
    const u = this._ensureUser(uid);
    const p = String(prefix || "").trim().slice(0, 12);
    const s = String(suffix || "").trim().slice(0, 12);
    u.sign = p || s ? { prefix: p, suffix: s } : null;
    this._scheduleSave();
    return u.sign;
  }

  clearSign(uid) {
    const u = this._ensureUser(uid);
    u.sign = null;
    this._scheduleSave();
  }

  getFavorites(uid) {
    const u = this.data.users[String(uid)];
    return Array.isArray(u?.favorites) ? u.favorites : [];
  }

  toggleFavorite(uid, fontId) {
    const u = this._ensureUser(uid);
    const favs = u.favorites.slice();
    const idx = favs.indexOf(fontId);
    let added = false;

    if (idx >= 0) {
      favs.splice(idx, 1);
    } else {
      favs.unshift(fontId);
      if (favs.length > this.maxFavorites) favs.length = this.maxFavorites;
      added = true;
    }

    u.favorites = favs;
    this._scheduleSave();
    return { added, favorites: favs };
  }

  clearFavorites(uid) {
    const u = this._ensureUser(uid);
    u.favorites = [];
    this._scheduleSave();
  }

  recordStyleUse(uid, fontId, isInline = false) {
    if (!uid || !fontId) return;
    const u = this._ensureUser(uid);
    u.usage[fontId] = (Number(u.usage[fontId]) || 0) + 1;
    if (isInline) this.data.stats.chosenInline += 1;
    else this.data.stats.conversions += 1;
    this._scheduleSave();
  }

  getUsageMap(uid) {
    const u = this.data.users[String(uid)];
    return u?.usage && typeof u.usage === "object" ? u.usage : {};
  }

  getPreserveLinks(uid) {
    const u = this.data.users[String(uid)];
    return typeof u?.preserveLinks === "boolean" ? u.preserveLinks : true;
  }

  togglePreserveLinks(uid) {
    const u = this._ensureUser(uid);
    u.preserveLinks = !u.preserveLinks;
    this._scheduleSave();
    return u.preserveLinks;
  }

  getColorGrid(uid) {
    const u = this.data.users[String(uid)];
    return typeof u?.colorGrid === "boolean" ? u.colorGrid : true;
  }

  toggleColorGrid(uid) {
    const u = this._ensureUser(uid);
    u.colorGrid = !u.colorGrid;
    this._scheduleSave();
    return u.colorGrid;
  }

  setLastText(uid, text) {
    if (this.lastText.size > 5000) {
      const firstKey = this.lastText.keys().next().value;
      this.lastText.delete(firstKey);
    }
    this.lastText.set(String(uid), text);
  }

  getLastText(uid, fallback = "Hello World") {
    return this.lastText.get(String(uid)) || fallback;
  }

  recordInline() {
    this.data.stats.inlineQueries += 1;
    this._scheduleSave();
  }

  getStats() {
    return {
      users: Object.keys(this.data.users).length,
      inlineQueries: this.data.stats.inlineQueries,
      chosenInline: this.data.stats.chosenInline,
      conversions: this.data.stats.conversions,
    };
  }
}

module.exports = { UserStore };
