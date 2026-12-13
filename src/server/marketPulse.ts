import type { DseCompanyData } from "../types/dse.js";
import {
  MIN_EXPECTED_QUOTES,
  isPlausibleSessionDate,
  type LiveSnapshot,
  type LiveQuote,
} from "./dseLiveFeed.js";

export function checkSnapshot(next: LiveSnapshot, old: LiveSnapshot | null) {
  const date = next.summary.marketDate;
  const time = Date.parse(next.fetchedAtIso);
  if (
    !date ||
    !Number.isFinite(time) ||
    !isPlausibleSessionDate(date, new Date(time))
  )
    throw Error("Unverified DSE session");
  if (
    old &&
    (date < (old.summary.marketDate || "") ||
      time < Date.parse(old.fetchedAtIso))
  )
    throw Error("Older DSE snapshot ignored");
  const size = (s: LiveSnapshot) =>
    new Set(
      s.quotes
        .filter((q) => q.ltp > 0 && Number.isFinite(q.ltp))
        .map((q) => q.code),
    ).size;
  if (
    size(next) <
    Math.max(
      MIN_EXPECTED_QUOTES,
      old && date === old.summary.marketDate ? size(old) * 0.8 : 0,
    )
  )
    throw Error("Incomplete DSE coverage. Keeping previous snapshot.");
}
export function staleSnapshot(
  date: string,
  iso: string,
  open: boolean,
  scheduled: boolean,
  now = Date.now(),
) {
  const age = now - Date.parse(iso);
  return (
    !Number.isFinite(age) ||
    age < -60000 ||
    ((scheduled || open) &&
      (date !== new Date(now + 21600000).toISOString().slice(0, 10) ||
        age > 180000)) ||
    (open && !scheduled)
  );
}
export function marketPulse(
  date: string,
  rows: {
    company: Pick<DseCompanyData, "tradingCode" | "ohlcvHistory">;
    quote: LiveQuote;
  }[],
  listed: number,
) {
  const sessions = new Set<string>();
  for (const { company } of rows)
    for (const b of company.ohlcvHistory)
      if (b.archived && !b.synthetic && !b.quoteOnly && b.date < date)
        sessions.add(b.date);
  const dates = [...sessions].sort().slice(-20);
  const prev = new Date(date + "T00:00:00Z");
  do {
    prev.setUTCDate(prev.getUTCDate() - 1);
  } while ([5, 6].includes(prev.getUTCDay()));
  const complete =
    dates.length === 20 && dates[19] === prev.toISOString().slice(0, 10);
  let up = 0,
    down = 0,
    flat = 0,
    eligible = 0;
  const leaders: {
    code: string;
    price: number;
    change: number;
    ratio: number;
    high: number;
  }[] = [];
  for (const { company, quote: q } of rows) {
    if (
      !(q.ltp > 0 && q.ycp && q.ycp > 0 && q.volume && q.volume > 0) ||
      ![q.ltp, q.ycp, q.volume].every(Number.isFinite)
    )
      continue;
    if (q.ltp > q.ycp) up++;
    else if (q.ltp < q.ycp) down++;
    else flat++;
    if (!complete) continue;
    const bars = company.ohlcvHistory
      .filter(
        (b) =>
          b.archived &&
          !b.synthetic &&
          !b.quoteOnly &&
          b.date >= dates[0] &&
          b.date < date,
      )
      .sort((a, b) => a.date.localeCompare(b.date));
    if (
      bars.length !== 20 ||
      bars.some(
        (b, i) =>
          b.date !== dates[i] ||
          ![b.open, b.high, b.low, b.close, b.volume].every(
            (v) => Number.isFinite(v) && v > 0,
          ) ||
          b.low > Math.min(b.open, b.close) ||
          b.high < Math.max(b.open, b.close),
      )
    )
      continue;
    eligible++;
    const high = Math.max(...bars.map((b) => b.high)),
      ratio = (q.volume * 20) / bars.reduce((t, b) => t + b.volume, 0);
    if (q.ltp > high && q.ltp > q.ycp && ratio >= 1.5)
      leaders.push({
        code: company.tradingCode,
        price: q.ltp,
        change: 100 * (q.ltp / q.ycp - 1),
        ratio,
        high,
      });
  }
  return {
    date,
    listed,
    matched: rows.length,
    up,
    down,
    flat,
    eligible,
    through: dates.at(-1),
    total: leaders.length,
    leaders: leaders.sort((a, b) => b.ratio - a.ratio).slice(0, 6),
  };
}

// Bridge delayed archive imports with up to five completed DSE sessions.
// Never derive a daily bar from the intraday last price.
export type CloseHistory = Record<
  string,
  Record<string, import("../types/dse.js").OHLCV>
>;
export type StoredSnapshot = LiveSnapshot & { priorCloses?: CloseHistory };
export function withCloses(
  next: LiveSnapshot,
  old: StoredSnapshot | null,
): StoredSnapshot {
  checkSnapshot(next, old);
  const priorCloses = { ...old?.priorCloses };
  const d = old?.summary.marketDate;
  if (
    old &&
    d &&
    d < next.summary.marketDate! &&
    old.source === "DSE_JSON_API" &&
    old.marketPhase?.toLowerCase() === "closed" &&
    Date.parse(old.fetchedAtIso) >= Date.parse(d + "T15:30:00+06:00")
  ) {
    const bars: CloseHistory[string] = {};
    for (const q of old.quotes) {
      const { open, high, low, close, volume } = q;
      if (
        !open ||
        !high ||
        !low ||
        !close ||
        !volume ||
        ![open, high, low, close, volume].every(
          (x) => Number.isFinite(x) && x > 0,
        ) ||
        high < Math.max(open, close) ||
        low > Math.min(open, close)
      )
        continue;
      bars[q.code] = {
        date: d,
        open,
        high,
        low,
        close,
        volume,
        turnover: q.turnoverMn,
        archived: true,
      };
    }
    if (Object.keys(bars).length >= MIN_EXPECTED_QUOTES) priorCloses[d] = bars;
  }
  for (const date of Object.keys(priorCloses).sort().slice(0, -5))
    delete priorCloses[date];
  return { ...next, priorCloses };
}
