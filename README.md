# Fonts-bot — Smart Telegram Live Inline Font Studio

A fast, zero-dependency **Node.js 18+** Telegram bot that transforms text into **54 stylish Unicode fonts** live inside any chat via Inline Mode — with **pinned personal favorites**, **auto-learning usage ranking**, **smart link/`@mention` preservation**, **Bio & Gamer name packs**, and **colorful 1-tap copy buttons**.

## Highlights

- **54 Categorized Unicode Styles** across 4 categories: `Classic` (16), `Aesthetic` (20), `Frames` (10), and `Bio` (8).
- **Smart Inline Ranking (`is_personal: true`)** — Results are automatically ordered per user:
  1. **⭐ Pinned Favorites** (exact order you pinned via `/fav` or preview)
  2. **🔥 Auto-Learned Most Used** (automatically bubbles up fonts you pick most via `chosen_inline_result`)
  3. **All Remaining Styles** (with `next_offset` pagination so all 54 styles are accessible)
- **Smart Link & `@mention` Preserver** — Keeps `https://` URLs, `@usernames`, and `#hashtags` intact and clickable while styling the rest of your message (toggleable in `/settings`).
- **Live Inline Filters** — Type `@YourBot #bio Nitesh`, `@YourBot #gothic Hello`, or `@YourBot #fav Hello` in any chat.
- **Bio & Gamer Name Generator (`/bio <name>`)** — Generates 10 ready-to-copy decorative names with native 1-tap `copy_text` buttons.
- **Zero Dependencies** — Pure Node 18+ built-in `fetch` and `node:test`. Runs under **25 MB RAM** on Oracle Cloud Free Tier or any Linux VPS.

## Project Structure

```text
src/
├── index.js        # Entry point, graceful shutdown, polling loop (with chosen_inline_result)
├── config.js       # Zero-dependency .env loader & validated config
├── fonts.js        # 54 categorized Unicode fonts + Smart Entity Preserver
├── store.js        # Atomic JSON store (favorites, auto-learned usage, settings)
├── telegram.js     # Hardened Bot API client (timeouts + 429 retry_after)
├── keyboards.js    # 3-column visual font picker, category tabs, colorful buttons, 1-tap copy
└── handlers.js     # Inline queries, auto-learning feedback, DM commands, callbacks
tests/
└── fonts.test.js   # Built-in node:test unit suite
```

## Quick Setup (Oracle VPS / Linux)

### 1. Configure `@BotFather`
1. Open `@BotFather` → `/mybots` → select your bot → **Bot Settings**.
2. **Inline Mode → Turn on** (optional placeholder: `Type text or #bio / #fav ...`).
3. **Inline Feedback → 100%** *(enables automatic most-used font learning)*.

### 2. Deploy with PM2

```bash
git clone https://github.com/Nitesh99390/Fonts-bot.git
cd Fonts-bot
cp .env.example .env
nano .env   # Add your BOT_TOKEN

npm test
pm2 start ecosystem.config.cjs
pm2 save
```

## Commands

| Command | Description |
| :--- | :--- |
| `/start` | Open the 3-column visual font picker |
| `/fav` | Pin or unpin favorite styles for Inline Mode |
| `/bio <name>` | Generate 10 stylish Bio & Gamer names with 1-tap copy |
| `/settings` | Toggle Smart Link & `@mention` protection |
| `/stats` | View your top learned styles and bot usage counters |
| `/reset` | Clear your favorite fonts list |

## License

MIT
