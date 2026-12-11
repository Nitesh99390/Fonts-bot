# Fonts-bot v3.2 (Inline Clean-Copy Mini App Edition)

A fast, zero-dependency **Telegram Live Inline Font Bot** + **GitHub Pages Clean-Copy Mini App** built with Node.js 18+.

## Highlights

- **Inline Clean Copy (Zero `via @bot` Tag):** Type `@YourBot Hello` in any chat → tap **`📋 Copy Clean (No via @bot)`** at the top → tap any style → **auto-copies & auto-closes** straight back to your chat input box!
- **64 Curated Styles across 4 Categories:** `Classic` (16), `Color` (12), `Fancy` (18), and `Bio` (18) — including mid-word wrap-free `Special Blue` and `Blue Keycaps`.
- **Vibrant 3-Color Button Grid:** Native Telegram `primary` (Blue), `success` (Green), and `danger` (Red) color bands (toggleable in `/settings`).
- **Smart Auto-Learning Inline Ranking:** Orders results by ⭐ Pinned Favorites → 🔥 Auto-Learned Most Used → All 64 styles.
- **Smart Entity Preserver:** Keeps `https://` links, `@mentions`, and `#hashtags` clickable even inside framed/color styles.
- **Zero External Dependencies:** Pure Node.js 18+ (`fetch`, `node:test`, atomic JSON store).

## Enable Free GitHub Pages Mini App (2 Taps)

1. Push this repo to GitHub (`Nitesh99390/Fonts-bot`).
2. Open **Settings → Pages → Build and deployment**:
   - Source: **Deploy from a branch**
   - Branch: **`main`** / Folder: **`/docs`** → **Save**
3. Your Mini App goes live at `https://nitesh99390.github.io/Fonts-bot/` (already set as default `MINI_APP_URL`).

## Deploy on VPS (PM2)

```bash
git clone https://github.com/Nitesh99390/Fonts-bot.git
cd Fonts-bot
cp .env.example .env
# Set BOT_TOKEN in .env
npm test
pm2 start ecosystem.config.cjs && pm2 save
```

## License

MIT
