# ARINA Stock AI Analyst

Dhaka Stock Exchange (DSE) analysis terminal: live market overview, candlestick charts, scanners, AI ideas and a
**MACD Indication** tab that tells you when a stock's MACD turns up (green BUY) or down (red SELL).

All market numbers come from DSE. Nothing is simulated: if DSE cannot be reached the app keeps the last real data
and shows **STALE**. See [DATA_SOURCES.md](DATA_SOURCES.md).

## Run it on your PC

```bash
npm install
cp .env.example .env      # add GEMINI_API_KEY if you use the AI features
npm run dev               # http://localhost:3000
npm run lint && npm test
```

## Data provider setup

The server-side DSE feed is already configured. See [MARKET_DATA_SETUP.md](MARKET_DATA_SETUP.md) for local setup, DSE host configuration, Cloudflare guidance, and the current StockNow integration status. StockNow is not currently a configured API provider; connect it only after confirming its official API contract and usage terms.

## Deploy (Cloudflare Worker)

Follow [README_CLOUDFLARE.md](README_CLOUDFLARE.md). Short version: `npm run cf:deploy`.

> **Deploy it as a Worker, not as "Pages".** The Sync button, login, subscriptions and all data come from the API
> (`/api/*`). A static-files-only deployment answers those requests with `HTTP 405`, which is exactly the error
> `Sync returned non-JSON (HTTP 405)`.

## MACD Indication tab

- **Green BUY**: MACD line crosses above its signal line, or the histogram stops falling and starts rising while still negative (early warning).
- **Red SELL**: MACD crosses below its signal line, or the histogram stops rising and starts falling while still positive.
- Alerts pop up as green/red cards (and optional browser notifications) the first time a signal appears.
- MACD(12, 26, 9) on **real** daily closes only. It needs at least 37 real sessions per stock, so run the history import once:

```bash
pip install bdshare pandas
python scripts/import_dse_history.py 150
```

The GitHub Action **Update DSE history** does this automatically every trading day after the close.

## Project layout

| Path | What |
|---|---|
| `src/` | React app + Express API (`src/server/app.ts`) |
| `src/server/dseLiveFeed.ts` | Reads real data from DSE (JSON API, legacy page fallback, external scraper) |
| `src/utils/macdSignals.ts` | MACD buy/sell engine |
| `src/worker.ts`, `wrangler.jsonc` | Cloudflare Worker entry + config (cron fetches DSE, KV stores the snapshot) |
| `scripts/` | `import_dse_history.py`, `dse_live_scraper.py` |
| `.github/workflows/` | CI, daily history update, optional data push |
