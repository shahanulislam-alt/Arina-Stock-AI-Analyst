# DSE Smart Analyst AI - Live Python Web Scraper & Feeder

This Python scraper extracts real-time stock table elements directly from the Dhaka Stock Exchange (DSE) trading board during live market hours and securely feeds them into your **DSE Smart Analyst AI** dashboard.

## Extracted Elements
For all ~400+ DSE listed equities:
- **Trading Symbol / Code** (e.g. `SQURPHARMA`, `GP`, `BRACBANK`)
- **Last Traded Price (LTP)** in BDT
- **Net Price Change & Percentage** (`+/- BDT` and `%`)
- **Day High Price**
- **Day Low Price**
- **Day Open & Close Prices**
- **Session Traded Volume (Shares)**
- **Total Executed Trades (Trade count)**
- **Session Turnover (BDT Millions)**

---

## Trading Hours
- **Days:** Sunday through Thursday
- **Hours:** 10:00 AM – 02:30 PM BST (GMT+6)
- The scraper automatically checks Dhaka time (`Asia/Dhaka`). Outside market hours, it will inform you unless you supply the `--force` flag.

---

## Quick Start

### 1. Requirements
Python 3.8+ (no required external packages; works using standard Python libraries, with optional `requests` and `beautifulsoup4` support):
```bash
python3 --version
```

### 2. Run Single Live Sync (One-Shot)
To scrape the latest board and immediately update the dashboard:
```bash
python3 scripts/dse_live_scraper.py --url http://localhost:3000 --once
```

### 3. Run Continuous Live Scraper During Trading Hours
To continuously monitor and update the Smart Analyst dashboard every 60 seconds:
```bash
python3 scripts/dse_live_scraper.py --url http://localhost:3000 --interval 60 --continuous
```

### 4. Force Scrape (Even Outside Trading Hours / Testing)
```bash
python3 scripts/dse_live_scraper.py --url http://localhost:3000 --force --verbose
```

---

## Command-Line Options
| Option | Default | Description |
|---|---|---|
| `--url` | `http://localhost:3000` | Target URL of your Smart Analyst application |
| `--api-key` | `dse-smart-analyst-secure-feed` | Shared authorization key |
| `--interval` | `60` | Polling frequency in seconds |
| `--once` | `False` | Run a single extraction cycle and exit |
| `--continuous` | `False` | Run daemon mode polling indefinitely |
| `--force` | `False` | Bypass trading hours check |
| `--verbose` | `False` | Print individual stock tickers during run |

---

## Secure API Endpoint
The scraper communicates with the Smart Analyst backend via:
- `POST /api/dse/feed-live-quotes`
- Header: `X-Scraper-Key: <SCRAPER_API_KEY>`
- Payload:
```json
{
  "apiKey": "dse-smart-analyst-secure-feed",
  "timestamp": "10/30/2026, 11:30:00 BST",
  "marketStatus": "OPEN",
  "quotes": [
    {
      "code": "SQURPHARMA",
      "ltp": 226.5,
      "open": 224.0,
      "high": 227.0,
      "low": 223.5,
      "close": 226.5,
      "delta": 2.5,
      "changePct": 1.12,
      "volume": 850000,
      "trades": 2450,
      "turnoverMn": 192.5
    }
  ]
}
```
