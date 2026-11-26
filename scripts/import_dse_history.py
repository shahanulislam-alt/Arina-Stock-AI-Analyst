#!/usr/bin/env python3
"""
Download REAL day-end history from DSE and write public/data/dse-history.json.

Without this file the app has only one real candle per stock (the bundled CSV) and pads the rest with
generated candles, so indicators/scores are approximate. With it, indicators use real prices.

    pip install bdshare pandas
    python scripts/import_dse_history.py          # last 120 days
    python scripts/import_dse_history.py 250      # last 250 days

Then commit public/data/dse-history.json and redeploy. Re-run it now and then to refresh.
"""
import json
import sys
from datetime import date, timedelta
from pathlib import Path

import pandas as pd
from bdshare import get_historical_data

DAYS = int(sys.argv[1]) if len(sys.argv) > 1 else 120
OUT = Path(__file__).resolve().parent.parent / "public" / "data" / "dse-history.json"
CHUNK_DAYS = 30


def num(v):
    try:
        f = float(str(v).replace(",", ""))
        return f if f == f else 0.0
    except (TypeError, ValueError):
        return 0.0


def main():
    end = date.today()
    start = end - timedelta(days=DAYS)
    frames = []
    cur = start
    while cur <= end:
        chunk_end = min(cur + timedelta(days=CHUNK_DAYS - 1), end)
        print(f"fetching {cur} -> {chunk_end} ...", flush=True)
        df = get_historical_data(start=cur.isoformat(), end=chunk_end.isoformat(), code="All Instrument")
        if df is not None and len(df):
            frames.append(df.reset_index())
        cur = chunk_end + timedelta(days=1)

    if not frames:
        sys.exit("DSE returned no history. Nothing written (existing file left untouched).")

    all_rows = pd.concat(frames, ignore_index=True)
    history = {}
    for _, r in all_rows.iterrows():
        code = str(r.get("symbol", "")).strip().upper()
        d = str(r.get("date", ""))[:10]
        close = num(r.get("close")) or num(r.get("ltp"))
        if not code or len(d) != 10 or close <= 0:
            continue
        history.setdefault(code, []).append(
            [d, num(r.get("open")) or close, num(r.get("high")) or close, num(r.get("low")) or close,
             close, int(num(r.get("volume"))), round(num(r.get("value")), 4)]  # value: BDT million
        )

    seen = {}
    for code, rows in history.items():
        uniq = {row[0]: row for row in rows}
        seen[code] = [uniq[k] for k in sorted(uniq)]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "asOf": end.isoformat(),
        "source": "DSE day-end archive via bdshare",
        "history": seen,
    }, separators=(",", ":")))
    sessions = max((len(v) for v in seen.values()), default=0)
    print(f"wrote {OUT}: {len(seen)} instruments, up to {sessions} sessions each")


if __name__ == "__main__":
    main()
