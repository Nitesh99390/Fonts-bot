"use strict";

class TelegramClient {
  constructor(token) {
    if (!token) throw new Error("BOT_TOKEN is required");
    this.baseUrl = `https://api.telegram.org/bot${token}`;
  }

  async call(method, payload = {}, { timeoutMs = 35000, retries = 1 } = {}) {
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(`${this.baseUrl}/${method}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
          signal: ctrl.signal,
        });
        const data = await res.json();
        if (data.ok) return data.result;

        const retryAfter = data.parameters?.retry_after;
        if (data.error_code === 429 && retryAfter && attempt < retries) {
          await new Promise((r) => setTimeout(r, (retryAfter + 0.5) * 1000));
          continue;
        }
        const err = new Error(`Telegram ${method} (${data.error_code}): ${data.description}`);
        err.code = data.error_code;
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error(`Telegram ${method}: exhausted retries`);
  }
}

module.exports = { TelegramClient };
