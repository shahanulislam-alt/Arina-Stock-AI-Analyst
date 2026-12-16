#!/usr/bin/env python3
"""Import DSE day-end observations without manufacturing OHLC or dropping prior coverage."""
import json
import math
import os
import re
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

OUT = Path(__file__).resolve().parent.parent / "public" / "data" / "dse-history.json"
SOURCE = "DSE day-end archive via bdshare"
CHUNK_DAYS = 30

def number(v):
    try:
        n = float(str(v).replace(",", ""))
        return n if math.isfinite(n) else None
    except (TypeError, ValueError):
        return None

def valid_date(v):
    try:
        d = date.fromisoformat(v)
        return d.isoformat() == v and d.weekday() not in (4, 5)
    except (ValueError, TypeError):
        return False

def parse_row(r, start, end):
    code = str(r.get("symbol", "")).strip().upper()
    d = str(r.get("date", ""))[:10]
    if not re.fullmatch(r"[A-Z0-9][A-Z0-9._-]{0,29}", code) or code in ("NAN", "NONE"):
        return None
    if not valid_date(d) or not start.isoformat() <= d <= end.isoformat():
        return None
    o, h, l, c, v = [number(r.get(k)) for k in ("open", "high", "low", "close", "volume")]
    value = number(r.get("value"))
    if None in (o, h, l, c, v) or l <= 0 or l > min(o, c) or h < max(o, c) or v < 0 or not v.is_integer():
        return None
    # No LTP substitution, synthetic ranges or fake positive volume.
    return code, [d, o, h, l, c, int(v), round(value, 4) if value is not None and value >= 0 else 0]

def reject_reason(r, start, end):
    """Name the first check a rejected row fails, for the import log."""
    code = str(r.get("symbol", "")).strip().upper()
    d = str(r.get("date", ""))[:10]
    if not re.fullmatch(r"[A-Z0-9][A-Z0-9._-]{0,29}", code) or code in ("NAN", "NONE"):
        return "bad symbol"
    if not valid_date(d):
        return "bad or non-trading date"
    if not start.isoformat() <= d <= end.isoformat():
        return "date outside chunk"
    o, h, l, c, v = [number(r.get(k)) for k in ("open", "high", "low", "close", "volume")]
    if None in (o, h, l, c, v):
        return "missing or non-numeric OHLCV"
    if l <= 0:
        return "non-positive low"
    if l > min(o, c) or h < max(o, c):
        return "OHLC inconsistent"
    if v < 0 or not v.is_integer():
        return "volume not a whole number"
    return "other"

def merge_history(existing, incoming):
    # Preserve previous downloaded history. Validated incoming rows update same-day records.
    merged = {code: {row[0]: row for row in rows} for code, rows in existing.items()}
    for code, rows in incoming.items():
        merged.setdefault(code, {}).update(rows)
    return {code: [rows[d] for d in sorted(rows)] for code, rows in sorted(merged.items()) if rows}

MIN_LATEST_COVERAGE = 200
# A latest session must cover at least this share of the previous session, otherwise it is partial.
MIN_LATEST_SHARE = 0.9

def fetch_chunk(get_historical_data, start, end):
    """Return the chunk's DataFrame, or None when DSE has no rows for it (bdshare raises for empty windows)."""
    try:
        return get_historical_data(start=start.isoformat(), end=end.isoformat(), code="All Instrument")
    except Exception as exc:  # bdshare signals an empty window with BDShareError("No historical data found.")
        if "No historical data" in str(exc):
            return None
        raise

def session_counts(history):
    counts = {}
    for rows in history.values():
        for row in rows:
            counts[row[0]] = counts.get(row[0], 0) + 1
    return counts

def main():
    from bdshare import get_historical_data
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    rebuild = "--rebuild" in sys.argv[1:]  # ignore the stored file and rebuild its history from DSE
    days = int(args[0]) if args else 150
    if not 30 <= days <= 730:
        sys.exit("days must be between 30 and 730")
    now = datetime.now(ZoneInfo("Asia/Dhaka"))
    end = now.date() if now.hour * 60 + now.minute >= 930 else now.date() - timedelta(days=1)
    while end.weekday() in (4, 5):
        end -= timedelta(days=1)
    start = end - timedelta(days=days)
    incoming = {}
    rejected = empty = 0
    reasons = {}
    cur = start
    while cur <= end:
        chunk_end = min(cur + timedelta(days=CHUNK_DAYS - 1), end)
        print(f"fetching {cur} -> {chunk_end} ...", flush=True)
        df = fetch_chunk(get_historical_data, cur, chunk_end)
        if df is None or not len(df):
            empty += 1
        else:
            for _, r in df.reset_index().iterrows():
                result = parse_row(r, cur, chunk_end)
                if result is None:
                    rejected += 1
                    why = reject_reason(r, cur, chunk_end)
                    reasons[why] = reasons.get(why, 0) + 1
                    continue
                code, row = result
                by_date = incoming.setdefault(code, {})
                if row[0] in by_date and by_date[row[0]] != row:
                    sys.exit("Conflicting duplicate history observations; existing file unchanged")
                by_date[row[0]] = row
        cur = chunk_end + timedelta(days=1)
    if not incoming:
        sys.exit("No valid DSE observations; existing file unchanged")
    latest = max(d for rows in incoming.values() for d in rows)
    latest_coverage = sum(latest in rows for rows in incoming.values())
    old = {"history": {}} if rebuild or not OUT.exists() else json.loads(OUT.read_text())
    previous = old["history"]
    old_latest = max((row[0] for rows in previous.values() for row in rows), default="")
    if latest < old_latest:
        sys.exit(f"Feed regressed from {old_latest} to {latest}; existing file unchanged")
    # Operational coverage alarm: a partial latest session would make every stock look unchanged or wrong.
    prior_counts = {d: n for d, n in session_counts(previous).items() if d < latest}
    prior_session = max(prior_counts.values()) if prior_counts else 0
    floor = max(MIN_LATEST_COVERAGE, int(MIN_LATEST_SHARE * prior_session))
    if latest_coverage < floor:
        sys.exit(f"Only {latest_coverage} symbols in latest returned session {latest} (need {floor}); existing file unchanged")
    merged = merge_history(previous, incoming)
    observed_latest = max(row[0] for rows in merged.values() for row in rows)
    result = {"asOf": observed_latest, "source": SOURCE, "history": merged}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(result, separators=(",", ":"), allow_nan=False))
    os.replace(tmp, OUT)
    print("Rejected rows by reason:", reasons)
    print(f"Latest observed session: {observed_latest}; incoming symbols: {len(incoming)}; latest coverage: {latest_coverage}; retained symbols: {len(merged)}; rejected rows: {rejected}; empty chunks: {empty}")
    if latest != end:
        print(f"WARNING: latest returned session {latest} differs from requested {end}; check official holiday calendar and feed availability")

if __name__ == "__main__":
    main()
