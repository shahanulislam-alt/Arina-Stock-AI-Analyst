import type { OHLCV } from '../types/dse.js';
import type { LiveQuote } from './dseLiveFeed.js';

// Archive bars are immutable during quote synchronization. A delayed KV snapshot
// must never append an earlier date after a newer archive bar.
export function mergeSnapshotCandle(history: OHLCV[], date: string, quote: LiveQuote, completed: boolean): { history: OHLCV[]; written: OHLCV | null } {
  const existing = history.find(b => b.date === date && b.archived);
  const latestDate = history.reduce((max,b) => b.date > max ? b.date : max, '');
  if (existing || date < latestDate) return { history, written: null };
  const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const previous = history.find(b => b.date === date && !b.synthetic);
  const close = completed && positive(quote.close) ? quote.close : quote.ltp;
  if (!positive(close)) return { history, written: null };
  const high = quote.high, low = quote.low, volume = quote.volume;
  const actualOpen = positive(quote.open) ? quote.open : previous?.open;
  const complete = positive(actualOpen) && positive(high) && positive(low) && positive(volume)
    && high >= Math.max(actualOpen, close) && low <= Math.min(actualOpen, close);
  // Do not replace an already valid candle with an incomplete or inconsistent quote.
  if (!complete && previous) return { history, written: null };
  const reference = positive(actualOpen) ? actualOpen : positive(quote.ycp) ? quote.ycp : close;
  const displayHigh = positive(high) ? Math.max(high, close) : Math.max(reference, close);
  const displayLow = positive(low) ? Math.min(low, close) : Math.min(reference, close);
  const bar: OHLCV = {
    date, open: complete ? actualOpen! : Math.min(Math.max(reference, displayLow), displayHigh),
    high: displayHigh, low: displayLow, close, volume: positive(volume) ? volume : 0,
    turnover: typeof quote.turnoverMn === 'number' && Number.isFinite(quote.turnoverMn) && quote.turnoverMn >= 0 ? quote.turnoverMn : 0,
    // Estimated OHLC is display-only; strict scanners and archive persistence reject it.
    ...(complete ? {} : { synthetic: true, quoteOnly: true }),
  };
  const merged = [...history.filter(b => b.date !== date), bar].sort((a,b) => a.date.localeCompare(b.date));
  return { history: merged, written: bar };
}
