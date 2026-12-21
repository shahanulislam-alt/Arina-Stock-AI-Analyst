import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Info,
  Loader2,
  Minus,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { MacdAlertsState } from './MacdAlerts.js';
import { MacdIndicatorRow, MacdSignalClassification } from '../utils/macdIndicator.js';

interface Props {
  alerts: MacdAlertsState;
  onSelectStock: (code: string) => void;
}

type SignalFilter = 'ALL' | MacdSignalClassification;

const fmtNum = (value: number | null, digits = 2): string =>
  value === null || !Number.isFinite(value)
    ? 'N/A'
    : value.toLocaleString('en-US', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });

const fmtVol = (value: number | null): string =>
  value === null || !Number.isFinite(value)
    ? 'N/A'
    : value.toLocaleString('en-US', { maximumFractionDigits: 0 });

const SIGNAL_BADGE: Record<MacdSignalClassification, string> = {
  GREEN: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  RED: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  'NEUTRAL — WAIT': 'border-slate-600 bg-slate-800 text-slate-300',
  'INSUFFICIENT VERIFIED DATA': 'border-amber-500/40 bg-amber-500/15 text-amber-200',
};

function renderPriceEstimates(row: MacdIndicatorRow) {
  if (!row.priceEstimates) {
    if (row.signal === 'INSUFFICIENT VERIFIED DATA') {
      return <span className="text-[11px] font-semibold text-amber-300">INSUFFICIENT VERIFIED DATA</span>;
    }
    return <span className="text-[11px] text-slate-500">Wait — no trade levels</span>;
  }

  if (row.priceEstimates.kind === 'GREEN') {
    const est = row.priceEstimates;
    return (
      <div className="space-y-0.5 text-[11px]">
        <div className="text-emerald-300 font-mono">
          Buy est: ৳{fmtNum(est.buyRangeLow)}–৳{fmtNum(est.buyRangeHigh)}
        </div>
        <div className="text-cyan-300 font-mono">
          Target est: ৳{fmtNum(est.target)} · SL est: ৳{fmtNum(est.stopLoss)}
        </div>
        <div className="text-[10px] text-slate-400">Estimates only (not guaranteed)</div>
      </div>
    );
  }

  const est = row.priceEstimates;
  return (
    <div className="space-y-0.5 text-[11px]">
      <div className="text-rose-300 font-mono">
        Exit/Reduce est: ৳{fmtNum(est.exitReduceLow)}–৳{fmtNum(est.exitReduceHigh)}
      </div>
      <div className="text-amber-300 font-mono">
        Invalidation est: ৳{fmtNum(est.invalidationLevel)}
      </div>
      <div className="text-[10px] text-slate-400">Holdings exit/reduce only (no short sell)</div>
    </div>
  );
}

export const MacdSignalsView: React.FC<Props> = ({ alerts, onSelectStock }) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SignalFilter>('ALL');

  const scan = alerts.scan;
  const latestDateDisplay = scan.latestSessionDate || alerts.marketDate || 'No verified session';

  const [age,setAge] = useState('2');
  const [side,setSide] = useState<'Both'|'Blue'|'Red'>('Blue');
  const rows = useMemo(() => {
    const q = query.trim().toUpperCase();
    return scan.rows.filter((row) => {
      if (age !== 'all' && (alerts.feedError || row.dataQuality !== 'verified' ||
          row.dataDate !== scan.latestSessionDate || (alerts.marketDate && alerts.marketDate !== row.dataDate) ||
          !row.run || (age === 'recent' ? row.run.age > 2 : row.run.age !== Number(age)))) return false;
      if (side !== 'Both' && row.run?.direction !== (side === 'Blue' ? 'UP' : 'DOWN')) return false;
      if (filter !== 'ALL' && row.signal !== filter) return false;
      if (!q) return true;
      return row.code.includes(q) || row.name.toUpperCase().includes(q);
    });
  }, [scan.rows, scan.latestSessionDate, alerts.feedError, alerts.marketDate, age, side, filter, query]);

  const watches = rows.flatMap(row => {
    if (!row.run || alerts.feedError || row.dataDate !== scan.latestSessionDate ||
        (alerts.marketDate && row.dataDate !== alerts.marketDate)) return [];
    const up = row.run.direction === 'UP';
    return [{row, up, color: up ? 'Blue' : 'Red', run: row.run}];
  });

  const noQualifyingSignals =
    !alerts.isLoading &&
    scan.verifiedCount > 0 &&
    scan.greenCount === 0 &&
    scan.redCount === 0;

  const allUnverified =
    !alerts.isLoading &&
    scan.total > 0 &&
    scan.verifiedCount === 0;

  return (
    <div className="space-y-4">
      {/* Header & Summary */}
      <section className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-white">MACD Indicator (12, 26, 9)</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-xs text-cyan-200">
                <Calendar className="h-3.5 w-3.5" />
                Latest verified session: {latestDateDisplay}
              </span>
            </div>
            <p className="mt-1 max-w-4xl text-sm text-slate-400">
              Scans verified, deduplicated, completed DSE daily OHLCV sessions only (excluding synthetic candles and
              today&apos;s potentially incomplete session). Scans all {scan.total} companies in the DSE universe.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
              {scan.greenCount} GREEN
            </span>
            <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-300">
              {scan.redCount} RED (Exit/Reduce)
            </span>
            <span className="rounded-full border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">
              {scan.neutralCount} NEUTRAL
            </span>
            {alerts.onSyncLive && (
              <button
                type="button"
                onClick={alerts.onSyncLive}
                disabled={alerts.isLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${alerts.isLoading ? 'animate-spin' : ''}`} />
                Refresh Feed
              </button>
            )}
          </div>
        </div>

        {/* Loading Banner */}
        {alerts.isLoading && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-950/40 p-3 text-sm text-cyan-200">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            <span>Loading verified DSE historical OHLCV data across the market universe...</span>
          </div>
        )}

        {/* API / Feed Error Banner */}
        {alerts.feedError && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 p-3 text-sm text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>DSE feed error:</strong> {alerts.feedError}
            </div>
          </div>
        )}

        {/* Data Quality Distinction Banner */}
        {(scan.missing > 0 || scan.stale > 0 || scan.insufficient > 0) && (
          <div className="mt-3 flex gap-2 rounded-lg border border-amber-500/40 bg-amber-950/40 p-3 text-xs sm:text-sm text-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Data coverage ({scan.verifiedCount}/{scan.total} verified):</strong>{' '}
              {scan.missing} missing verified daily candles, {scan.stale} stale (older than 7 calendar days),
              and {scan.insufficient} with insufficient completed daily history (&lt;37 sessions).
              {allUnverified
                ? ' No verified completed daily DSE candles are loaded yet — synthetic or incomplete bars are strictly excluded.'
                : ' Incomplete or unverified records are withheld as INSUFFICIENT VERIFIED DATA.'}
            </div>
          </div>
        )}

        {/* Genuine Absence of Qualifying Stocks */}
        {noQualifyingSignals && (
          <div className="mt-3 flex gap-2 rounded-lg border border-slate-600 bg-slate-800/70 p-3 text-xs sm:text-sm text-slate-200">
            <Minus className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <strong>No qualifying GREEN or RED setups:</strong> {scan.verifiedCount} stocks have fresh, verified
              completed sessions through <span className="font-mono">{latestDateDisplay}</span>, and all currently
              classify as <strong>NEUTRAL — WAIT</strong> because momentum and confirmation rules are not jointly met.
            </div>
          </div>
        )}

        {/* Visible Rules Box */}
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-700/80 bg-slate-950/60 p-3 text-xs text-slate-300 lg:grid-cols-3">
          <div>
            <div className="flex items-center gap-1.5 font-bold text-emerald-300">
              <ArrowUpRight className="h-3.5 w-3.5" />
              GREEN — Bullish Watch
            </div>
            <p className="mt-1 text-slate-400">
              MACD(12,26,9) rises for 2 consecutive completed sessions, histogram is positive or above the prior 2
              sessions, and ≥2 confirm: RSI(14) 50–68 &amp; rising, close ≥/reclaiming EMA20, volume &gt; 20D avg, CMF(20) &gt; 0 or improving.
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-bold text-rose-300">
              <ArrowDownRight className="h-3.5 w-3.5" />
              RED — Exit / Reduce Watch (Existing Holdings)
            </div>
            <p className="mt-1 text-slate-400">
              MACD falls for 2 consecutive completed sessions, histogram is negative or below the prior 2 sessions,
              and ≥2 confirm: RSI(14) &lt; 50 &amp; falling, close ≤/losing EMA20, negative-session volume &gt; 20D avg, CMF(20) &lt; 0 or weakening.
              Not a short-selling recommendation.
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-bold text-amber-200">
              <ShieldAlert className="h-3.5 w-3.5" />
              NEUTRAL — WAIT &amp; Estimates Policy
            </div>
            <p className="mt-1 text-slate-400">
              Assigned whenever signals conflict or &lt;2 confirmations pass. Missing, stale, or short histories show
              INSUFFICIENT VERIFIED DATA with no price levels. All displayed buy, target, stop-loss, and exit levels are estimates only.
            </p>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search symbol or company"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-8 pr-3 text-sm text-white placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ['ALL', `All (${scan.total})`],
                ['GREEN', `GREEN (${scan.greenCount})`],
                ['RED', `RED (${scan.redCount})`],
                ['NEUTRAL — WAIT', `NEUTRAL (${scan.neutralCount})`],
                ['INSUFFICIENT VERIFIED DATA', `Insufficient (${scan.missing + scan.stale + scan.insufficient})`],
              ] as [SignalFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-lg border px-2.5 py-1.5 font-semibold transition-colors ${
                  filter === key
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-white">MACD timing · {watches.length} matches · {latestDateDisplay}</h3>
          <div className="flex flex-wrap gap-2">
            <select aria-label="MACD start age" value={age} onChange={e=>setAge(e.target.value)} className="rounded bg-slate-800 p-2 text-sm text-white">
              <option value="2">Exactly 2 sessions ago</option>
              <option value="1">1 session ago</option>
              <option value="0">Latest completed session</option>
              <option value="recent">Within 0–2 sessions</option>
              <option value="all">All ages</option>
            </select>
            {(['Both','Blue','Red'] as const).map(x => <button key={x} type="button" aria-pressed={side===x}
              className={side===x ? 'rounded bg-slate-700 px-3 py-2 text-white' : 'px-3 py-2 text-slate-400'}
              onClick={()=>setSide(x)}>{x}</button>)}
          </div>
        </div>
        <p className="my-2 text-xs text-slate-400">Blue ↑ rising · Red ↓ falling. Age starts at 0 on the first changed close after a reversal or flat reading. A crossover does not reset it. Only completed sessions count. Select All ages + Both for the full table. Summary counts cover all stocks.</p>
        {alerts.feedError || !scan.verifiedCount || (alerts.marketDate && scan.latestSessionDate !== alerts.marketDate)
          ? <p className="text-sm text-amber-300">Waiting for verified completed session data.</p>
          : !watches.length ? <p className="text-sm text-slate-400">No matching MACD runs. Try 0–2 sessions or clear the signal and search filters.</p>
          : <div className="max-h-96 overflow-auto">
            <table className="w-full whitespace-nowrap text-left text-xs text-slate-200">
              <thead className="sticky top-0 bg-slate-950 text-slate-400"><tr>
                {['Stock','MACD start','Since start','Signal line','RSI flag','Close / change','MACD / signal','Histogram','RSI (14)','Price vs MA14','Volume vs prior 20D','CMF (20)'].map(h=><th className="p-3" key={h}>{h}</th>)}
              </tr></thead>
              <tbody>{watches.map(({row:r,color,up,run})=>{
                const tone = up ? 'text-blue-300' : 'text-rose-300';
                const arrow = (v?: number) => v == null ? '' : v > 0 ? ' ↑' : v < 0 ? ' ↓' : ' →';
                return <tr key={r.code+color} className={up ? 'border-l-4 border-blue-500 bg-blue-500/10' : 'border-l-4 border-red-500 bg-red-500/10'}>
                  <td className="p-3"><button type="button" onClick={()=>onSelectStock(r.code)} className="text-left">
                    <strong className={tone}>{r.code} ↗</strong><span className="block text-slate-300">{r.name}</span></button></td>
                  <td className={'p-3 font-semibold '+tone}>{up?'↑':'↓'} {run.age} {run.age===1?'session':'sessions'} ago<div>{run.start}</div></td>
                  <td className="p-3">{run.priceChange>0?'+':''}{fmtNum(run.priceChange)}%</td>
                  <td className="p-3">{r.crossedAboveSignal?'Crossed above':r.crossedBelowSignal?'Crossed below':(r.histogram??0)>0?'Above':(r.histogram??0)<0?'Below':'At'}</td>
                  <td className="p-3 text-amber-300">{(r.rsi14??0)>=70?'RSI ≥ 70':r.rsi14!=null && r.rsi14<=30?'RSI ≤ 30':'—'}</td>
                  <td className="p-3">৳{fmtNum(r.close)} · {(r.dailyChange??0)>0?'+':''}{fmtNum(r.dailyChange??null)}%</td>
                  <td className="p-3">{fmtNum(r.macd,3)} / {fmtNum(r.macdSignal,3)}</td>
                  <td className="p-3">{fmtNum(r.histogram,3)}{arrow(r.histogramChange)}</td>
                  <td className="p-3">{fmtNum(r.rsi14,1)}{arrow(r.rsiChange)}</td>
                  <td className="p-3">{r.close==null || r.sma14==null?'—':r.close>r.sma14?'Above':r.close<r.sma14?'Below':'At'} {fmtNum(r.sma14??null)}</td>
                  <td className="p-3">{r.volumeRatio==null?'—':fmtNum(r.volumeRatio)+'×'}</td>
                  <td className="p-3">{fmtNum(r.cmf20,3)}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
      </section>

      {/* Desktop Table */}
      <section className="hidden overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/80 2xl:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1250px] border-collapse text-left text-xs">
            <thead className="bg-slate-950/80 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-3 py-3">Symbol &amp; Company</th>
                <th className="px-3 py-3">Session Date</th>
                <th className="px-3 py-3 text-right">Close</th>
                <th className="px-3 py-3 text-right">MACD / Dir</th>
                <th className="px-3 py-3 text-right">Hist / Dir</th>
                <th className="px-3 py-3 text-right">RSI(14)</th>
                <th className="px-3 py-3 text-right">EMA 20 / 50</th>
                <th className="px-3 py-3 text-right">Vol vs 20D Avg</th>
                <th className="px-3 py-3 text-right">CMF(20)</th>
                <th className="px-3 py-3">Signal</th>
                <th className="px-3 py-3">Estimated Levels</th>
                <th className="px-3 py-3">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((row) => (
                <tr key={row.code} className="align-top text-slate-200 hover:bg-slate-800/60">
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectStock(row.code)}
                      className="font-mono font-bold text-cyan-300 hover:text-cyan-200"
                    >
                      {row.code}
                    </button>
                    <div className="mt-0.5 max-w-40 truncate text-[10px] text-slate-400">{row.name}</div>
                    <div className="text-[10px] text-slate-500">Cat {row.category || '-'}</div>
                  </td>
                  <td className="px-3 py-3 font-mono text-slate-300">{row.dataDate ?? 'N/A'}<div className="text-xs text-cyan-300">{row.run ? row.run.direction+' · '+row.run.age+' sessions ago · '+row.run.start : 'No verified start'}</div></td>
                  <td className="px-3 py-3 text-right font-mono">
                    {row.close !== null ? `৳${fmtNum(row.close)}` : 'N/A'}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    <div>{fmtNum(row.macd, 4)}</div>
                    <div className="text-[10px] text-slate-400">{row.macdDirection ?? '—'}</div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    <div>{fmtNum(row.histogram, 4)}</div>
                    <div className="text-[10px] text-slate-400">{row.histogramDirection ?? '—'}</div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono">{fmtNum(row.rsi14, 1)}</td>
                  <td className="px-3 py-3 text-right font-mono">
                    <div>20: {fmtNum(row.ema20)}</div>
                    <div className="text-[10px] text-slate-400">50: {fmtNum(row.ema50)}</div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    <div>{fmtVol(row.volume)}</div>
                    <div className="text-[10px] text-slate-400">
                      Avg: {fmtVol(row.avgVolume20)} · 10D high: {fmtVol(row.volumeHigh10)}
                      {row.volumeRatio !== null ? ` (${fmtNum(row.volumeRatio, 2)}x)` : ''}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono">{fmtNum(row.cmf20, 3)}</td>
                  <td className="px-3 py-3">
                    <span className={`inline-block rounded border px-2 py-1 text-[11px] font-bold ${SIGNAL_BADGE[row.signal]}`}>
                      {row.signal}
                    </span>
                  </td>
                  <td className="px-3 py-3 min-w-[200px]">{renderPriceEstimates(row)}</td>
                  <td className="px-3 py-3 max-w-xs text-[11px] text-slate-300">{row.explanation}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-sm text-slate-400">
                    {scan.total === 0
                      ? 'No companies loaded in the DSE universe.'
                      : 'No stocks match the selected age, direction and filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mobile Responsive Cards */}
      <section className="grid gap-3 sm:grid-cols-2 2xl:hidden">
        {rows.map((row) => (
          <div key={row.code} className="rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-xs space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <button
                  type="button"
                  onClick={() => onSelectStock(row.code)}
                  className="font-mono text-sm font-bold text-cyan-300"
                >
                  {row.code}
                </button>
                <div className="text-[11px] text-slate-400">{row.name}</div>
              </div>
              <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${SIGNAL_BADGE[row.signal]}`}>
                {row.signal}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-slate-300">
              <div>Date: {row.dataDate ?? 'N/A'}<div className="text-xs text-cyan-300">{row.run ? row.run.direction+' · '+row.run.age+' sessions ago · '+row.run.start : 'No verified start'}</div></div>
              <div>Close: {row.close !== null ? `৳${fmtNum(row.close)}` : 'N/A'}</div>
              <div>MACD: {fmtNum(row.macd, 4)} ({row.macdDirection ?? '—'})</div>
              <div>Hist: {fmtNum(row.histogram, 4)} ({row.histogramDirection ?? '—'})</div>
              <div>RSI(14): {fmtNum(row.rsi14, 1)}</div>
              <div>CMF(20): {fmtNum(row.cmf20, 3)}</div>
              <div>EMA20/50: {fmtNum(row.ema20)} / {fmtNum(row.ema50)}</div>
              <div>10D high: {fmtVol(row.volumeHigh10)}</div>
              <div>Vol/20D: {row.volumeRatio !== null ? `${fmtNum(row.volumeRatio, 2)}x` : 'N/A'}</div>
            </div>
            <div>{renderPriceEstimates(row)}</div>
            <p className="text-[11px] text-slate-400">{row.explanation}</p>
          </div>
        ))}
        {rows.length === 0 && (
          <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-6 text-center text-sm text-slate-400">
            {scan.total === 0
              ? 'No companies loaded in the DSE universe.'
              : 'No stocks match the selected age, direction and filters.'}
          </div>
        )}
      </section>

      <p className="text-xs text-slate-500">
        MACD(12, 26, 9) computed at full precision from verified completed DSE daily sessions. RED signals indicate
        possible exit/reduce zones for existing holdings only and never short selling. All price ranges, targets, and
        stop/invalidation levels are estimates only and not guaranteed outcomes.
      </p>
    </div>
  );
};
