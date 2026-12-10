# Review: data discrepancies and bugs, with fixes

## Why the numbers did not match DSE (24 Nov)

| Metric | DSE | App showed | Cause |
|---|---|---|---|
| DSEX | 5588.02 | 5397.66 | Made up: `5418.25` hardcoded base, then -0.38% added depending on advancers vs decliners |
| DS30 / DSES | 2113.47 / 1075.78 | 2098.20 / 1076.36 | Literal constants in `buildMarketOverview()` |
| Turnover | 10,760.45 mn | 9,208.16 mn | Literal constant |
| Volume / Trades | 349,727,086 / 260,589 | 289,886,940 / 242,327 | Literal constants |
| (Market cap, shown by mistake as "Turnover" in the comparison sheet) | | 6,752,551.71 mn | Literal constant |

When the DSE fetch failed (the scraper only read price and change, via fragile regex), the server **fabricated random price ticks**
and still labelled them `LIVE DATA`.

## Fixed

**Data (core)**
- `src/server/dseLiveFeed.ts` (new): reads real DSE data (JSON API, legacy HTML fallback, external scraper): price, high, low, YCP, **volume, trades, turnover**, official indices and totals. Throws on failure; never simulates.
- Removed the tick simulator, `baseDsex`, all hardcoded totals and the `|| 117 / 186 / 75` breadth fallbacks.
- Failure now keeps the last real data and shows `STALE` with the error and last-success time.
- Daily change uses DSE's YCP (previously unchanged stocks kept stale change values).
- Candles use the DSE session date; no more fabricated volume (`*0.85`, `500000`) or high/low (`ltp*1.008`).
- The bundled CSV (really dated **2026-10-30**) was relabelled as "yesterday". It now keeps its true date.
- Generated history candles are flagged `synthetic`, are never saved as `VALIDATED` records, and the UI warns about them. `scripts/import_dse_history.py` + `public/data/dse-history.json` provide real history.
- Trading hours: close was 14:00 in code; DSE's session runs to 14:30.
- Removed fabricated content: sample "disclosures", the hardcoded ticker (SQURPHARMA 214.50 ...), seeded fake notification history, fake backtest results (142 trades / 73% win rate, constant Sharpe 1.84 ...), invented trade counts in the closing dossier.

**UI**
- `MarketStatisticsPanel`: removed fallback numbers (`5333.58`, `2042.14`, `4182.24`, `170158951` ...), the three index arrows were always red `↓`, label "DSEi" -> "DSEX", wrong "end of day" date.
- `MarketLeaderboard` computed its own breadth from all 427 stocks, so it disagreed with the header; now uses the single overview. Header/scanner/Excel/Telegram/email show **N/A** instead of fake zeros or constants.
- Status badge defaulted to `LIVE` before any data; now derived from real data.
- Removed the "Off-hours simulation" toggle.

**Build / deploy**
- `npm install` **failed** (`esbuild ^0.25` vs Vite 8 peer dependency). Fixed; lockfile included.
- Cloudflare Worker: `wrangler.jsonc`, `src/worker.ts` (Express via `httpServerHandler`, cron fetch, KV snapshot, KV-backed subscription store), Node-only server moved to `src/server/nodeServer.ts`, `iconv-lite` pinned (Express body parser crashed in Workers), `import.meta.url` guarded.

**Security**
- `/api/dse/feed-live-quotes` accepted a default key printed in the README; now requires `SCRAPER_API_KEY` (503 if unset in production).
- `/api/health` no longer exposes phone number and email.
- Personal email/phone removed from server defaults and `.env.example`.

## Verified
- `tsc --noEmit` clean; **90 tests pass** (73 existing + 17 new).
- Real Express app against a local mock DSE serving your 24 Nov figures: DSEX 5588.02, DS30 2113.47, DSES 1075.78, turnover 10,760.45, volume 349,727,086, trades 260,589 shown exactly; outage -> STALE with last real data; scraper endpoint 503/401/422/200 as expected.
- Worker bundled (969 KiB gzip) and run in Cloudflare's `workerd`: cron -> KV -> API returned the same official numbers, recovered after an outage, assets + SPA routing OK.

## NOT verified / still open (please read)
1. **I could not reach dse.com.bd from my environment.** The parsers follow the endpoints and field names used by the open-source `bdshare` library, tested against payloads shaped like them, not against a live response. The live `/api/live/market` layout is undocumented, so it is only trusted when it agrees with the official daily row. After deploying, compare with dse.com.bd after the close. If `/api/health` shows `lastFetchError`, send it to me.
2. **DSE may block Cloudflare's IPs.** Use `scripts/dse_live_scraper.py` or `DSE_API_BASES` if so.
3. **Security (critical before taking payments):** login is client-side and the server routes `/api/subscription/approve|reject|unapprove|requests|email-templates*` have **no authentication**; anyone who can reach the URL can approve themselves or read pending requests. The "Owner VIP 1-click" button is visible to every visitor. Quick mitigation without code: put those paths behind **Cloudflare Access** (Zero Trust, free for up to 50 users). A proper fix is server-side sessions/JWT. Your email/phone are also still in some UI text (`SettingsModal`, `Header`, ...).
4. Indicators/scores/backtest are only as good as the history: until `import_dse_history.py` has been run they rest partly on generated padding (the UI says so).
5. DSE's live feed has no open price or buy/sell split: open uses YCP (clamped), buy/sell is an estimate.
6. SMTP email on Workers is untested; SSE live-push is replaced by 60-second polling on Cloudflare.


---

# Round 2: your GitHub repository (Arina-Stock-AI-Analyst-main)

## What I found in your repo
- **Sync "HTTP 405":** the button sends `POST /api/dse/sync-live`. Your Worker (`workers/dse-api.ts`) would answer that with `401` (it wants a secret Bearer token the browser never sends), so a `405` means the live site is not running that Worker at all but is served as static files (Pages-style). Even if it were running, that Worker implemented only 5 of the ~60 API routes (no login, subscriptions, scanners, AI...) and returned companies without history or indicators.
- **Old numbers still on screen** (5557.18, 9208.16, the SQURPHARMA ticker...): the deployed build is the old code. None of the data fixes were in the repo.
- `app.ts` still contained the random tick simulator and the `baseDsex` made-up index.
- `CandlestickTerminalView` generated a fake DSEX chart from `sin()`/`cos()` with hardcoded `5588.02`.
- The committed `.dse-historical-prices.json` (14 MB, 35,868 records) is almost entirely generated candles marked `VALIDATED`.
- Your "MACD Turning Up" tab was never visible: the sidebar only shows tabs from a fixed id list, and the tab type was not registered (the project did not compile).
- The status badge showed `LIVE DATA` whenever the clock said the market was open, even with no data fetched.

## What I did
1. **Merged** your repo changes (App.tsx sync handler, apiClient, candlestick view, assets) onto the fixed code base from round 1.
2. **Sync button:** one Express app now serves everything inside the Worker (all ~60 routes). `POST /api/dse/sync-live` fetches real DSE data, updates KV and answers JSON. The button's messages now say what is wrong (static-only host / DSE not answering / timeout).
3. **Data match:** parser upgraded to DSE's real `/api/live/market` layout (indices, totals, breadth, session) taken from your Worker code, with plausibility checks against the price rows. New real DSEX history endpoint `/api/dse/index-history`; the fake DSEX chart is gone.
4. **MACD Indication tab** (new, replaces "MACD Turning Up"): BUY green / SELL red, alerts (toasts + optional browser notifications), real candles only, 9 unit tests.
5. **Responsive design** checked in a real browser (desktop 1440, tablet 820, phone 390): no horizontal overflow on any tab I tested; DS30/DSES/turnover/breadth now visible on phones; cards no longer clip long numbers; market cap shown as `Tn`; owner email removed from public buttons.
6. **GitHub:** CI workflow, daily real-history workflow, optional data-push workflow.
7. **Removed:** `workers/`, `wrangler.toml`, `api/dseSnapshot.ts`, `api/[...path].ts`, `.dse-historical-prices.json`, `MacdTurnUpView.tsx` (replaced).

## Still open
- DSE access from Cloudflare/GitHub is untested from my side (see round 1).
- MACD needs real history: run `scripts/import_dse_history.py` once (or the GitHub Action).
- Admin routes are unauthenticated (see round 1, "Security"). Use Cloudflare Access before taking payments.
- Alerts work while the app is open in a browser. Alerts when the app is closed (push/Telegram) are not implemented; the existing Telegram/email settings do not yet send MACD alerts.


---

# Round 3: private production-hardening candidate (10 December 2026)

This section supersedes the earlier Round 1 / Round 2 statements that administrator routes were unauthenticated.
The current main branch has a server-signed administrator session gate. The reviewed hardening candidate adds:

- Browser-local subscriber password storage and legacy subscriber sign-in are disabled; only server-authenticated administrator sign-in remains available.
- Public subscriber registration and payment submission return a maintenance response until secure identity and merchant verification are implemented.
- Simulated card/OTP collection has been removed from the candidate UI.
- Administrator-only reads/mutations and cost-bearing AI/manual refresh endpoints require the server session.
- OpenAI, Gemini and Groq calls are disabled unless PAID_AI_ENABLED=true.
- Historical imports preserve previous archive coverage, reject malformed OHLC/volume rows and fail on inadequate latest-session coverage; retained legacy rows are not thereby certified as genuine.
- Master Bullish Scanner validates DSE calendar dates and matching index-session evidence; exploratory backtests remain research only.
- Fundamental Quality initially displays only the GP 2025 annual-report evidence record; all other issuers remain unavailable until verified reports are added.
- Monthly service-cost tracking is a manual browser-local ledger, not a live billing integration or hard spending cap.

The candidate is on work/production-hardening-2026-12-10, based on current main. It has not been deployed to Production. Preview deployment and Cloudflare runtime-secret checks remain outstanding. See PRODUCTION_HARDENING.md before release.
