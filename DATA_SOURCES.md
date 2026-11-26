# Where every number on the dashboard comes from

| Shown on screen | Source | Unit |
|---|---|---|
| DSEX / DS30 / DSES (+ change) | DSE `/api/live/market` if present and plausible, otherwise the latest official daily row of `/api/live/recent-market-info`. Change = today minus previous official close. If neither exists: **N/A** | index points |
| Total turnover | Official daily row **if its volume matches the live rows within 5%**, otherwise the sum of live rows (labelled "sum of live rows"). None: **N/A** | BDT million |
| Total volume / trades | Same rule as turnover | shares / count |
| Market cap | Official daily row (DSE reports BDT, shown in BDT million). None: **N/A** | BDT million |
| Advancing / declining / unchanged | Live rows that traded today (`trades > 0`), using change vs DSE's own YCP | count |
| Per-stock price, high, low, close, YCP, volume, trades, value | DSE `/api/live/prices` (main board). Fallback: legacy HTML table on `old.dsebd.org`. Or the external scraper | BDT / shares / count / BDT million |
| Per-stock open | **Not published by DSE's live feed.** YCP is used as a placeholder, clamped inside the day's high/low | BDT |
| Buy/sell trade split | **Estimate** (60/40 by price direction). DSE does not publish it | count |
| Daily history for indicators | `public/data/dse-history.json` (real, from `scripts/import_dse_history.py`). Without it: one real candle plus **generated padding** (flagged `synthetic`) | OHLCV |
| Corporate disclosures | No feed connected: the panel says so | |

Status badge: `LIVE` only when DSE reports the session open and a fetch succeeded; `END_OF_DAY` / `LAST TRADING SESSION`
after close; `STALE` when the last fetch failed (the last real data stays on screen with its date and the error).
There is no simulator and no random data anywhere on the market-data path.
