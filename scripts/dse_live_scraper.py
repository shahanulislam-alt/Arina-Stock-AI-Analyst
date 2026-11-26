#!/usr/bin/env python3
"""
External DSE scraper. Use this when DSE blocks your hosting provider (Cloudflare/Vercel IPs):
run it on your own PC, a small VPS, or a scheduled GitHub Action. It reads REAL data from DSE and
POSTs it to your app's /api/dse/feed-live-quotes endpoint.

    pip install requests
    export APP_URL=https://arinaplatform.com
    export SCRAPER_API_KEY=<same value as the SCRAPER_API_KEY secret on the server>
    python scripts/dse_live_scraper.py            # one run
    python scripts/dse_live_scraper.py --loop     # every 60 s (stops by itself after 15:00 Dhaka time)
"""
import os
import sys
import time
from datetime import datetime, timedelta, timezone

import requests

APP_URL = os.environ.get("APP_URL", "http://localhost:3000").rstrip("/")
API_KEY = os.environ.get("SCRAPER_API_KEY", "")
DSE_BASES = ["https://dse.com.bd", "https://www.dse.com.bd"]
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
DHAKA = timezone(timedelta(hours=6))


def get_json(path, params=None):
    last = None
    for base in DSE_BASES:
        try:
            r = requests.get(base + path, params=params, headers={"User-Agent": UA, "Accept": "application/json"}, timeout=15)
            r.raise_for_status()
            return r.json()
        except Exception as e:  # try the next host
            last = e
    raise RuntimeError(f"DSE request failed for {path}: {last}")


def rows_of(payload):
    cols, rows = payload.get("cols"), payload.get("rows", [])
    if cols and rows and isinstance(rows[0], list):
        return [dict(zip(cols, r)) for r in rows]
    return rows


def num(v):
    try:
        return float(str(v).replace(",", ""))
    except (TypeError, ValueError):
        return None


def build_payload():
    quotes, sums = [], {"trades": 0, "volume": 0, "value": 0.0}
    for r in rows_of(get_json("/api/live/prices")):
        sums["trades"] += num(r.get("trades")) or 0
        sums["volume"] += num(r.get("volume")) or 0
        sums["value"] += num(r.get("value")) or 0
        if str(r.get("board", "PUBLIC")).upper() != "PUBLIC":
            continue
        ltp = num(r.get("ltp"))
        if not ltp or ltp <= 0:
            continue
        quotes.append({
            "code": str(r.get("code")).upper(), "ltp": ltp, "ycp": num(r.get("ycp")),
            "high": num(r.get("high")), "low": num(r.get("low")), "close": num(r.get("close")),
            "volume": num(r.get("volume")), "trades": num(r.get("trades")), "turnoverMn": num(r.get("value")),
        })

    summary = {}
    today = datetime.now(DHAKA).date()
    try:
        daily = rows_of(get_json("/api/live/recent-market-info", {"from": (today - timedelta(days=14)).isoformat(), "to": today.isoformat()}))
        daily.sort(key=lambda x: str(x.get("date")), reverse=True)
        if daily:
            latest, prev = daily[0], (daily[1] if len(daily) > 1 else {})
            v_live = sums["volume"]
            v_off = num(latest.get("volume")) or 0
            # Only use the official daily row if it describes the same session as the live rows.
            if v_off and abs(v_live - v_off) / v_off <= 0.05:
                summary.update(totalTrades=num(latest.get("trades")), totalVolumeShares=v_off, totalValueMn=num(latest.get("value")),
                               marketDate=str(latest.get("date"))[:10])
                cap = num(latest.get("marketCap"))
                if cap:
                    summary["marketCapMn"] = round(cap / 1e6, 2)
                for k in ("dsex", "ds30", "dses"):
                    a, b = num(latest.get(k)), num(prev.get(k))
                    if a:
                        summary[k] = a
                        if b:
                            summary[k + "Change"] = round(a - b, 2)
                            summary[k + "ChangePct"] = round((a - b) / b * 100, 2)
    except Exception as e:
        print("official summary unavailable:", e)

    return {"quotes": quotes, "summary": summary, "timestamp": datetime.now(DHAKA).strftime("%Y-%m-%d %H:%M:%S BST")}


def push_once():
    payload = build_payload()
    r = requests.post(f"{APP_URL}/api/dse/feed-live-quotes", json=payload, headers={"x-scraper-key": API_KEY}, timeout=60)
    print(datetime.now(DHAKA).strftime("%H:%M:%S"), r.status_code, r.text[:200])
    return r.ok


if __name__ == "__main__":
    if not API_KEY:
        sys.exit("Set SCRAPER_API_KEY (same value as on the server).")
    if "--loop" in sys.argv:
        while datetime.now(DHAKA).hour < 15:
            try:
                push_once()
            except Exception as e:
                print("error:", e)
            time.sleep(60)
    else:
        sys.exit(0 if push_once() else 1)
