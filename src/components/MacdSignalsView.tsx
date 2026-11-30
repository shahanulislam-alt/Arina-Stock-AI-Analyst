import React, { useMemo, useState } from 'react';
import { Info, Search } from 'lucide-react';
import { MacdAlertsState } from './MacdAlerts.js';
import { scanMacdIndicator } from '../utils/macdIndicator.js';

interface Props {
  alerts: MacdAlertsState;
  onSelectStock: (code: string) => void;
}

const number = (value: number, digits = 2) => value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const volume = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 0 });

export const MacdSignalsView: React.FC<Props> = ({ alerts, onSelectStock }) => {
  const [query, setQuery] = useState('');
  const scan = useMemo(() => scanMacdIndicator(alerts.companies), [alerts.companies]);
  const rows = useMemo(() => {
    const q = query.trim().toUpperCase();
    return scan.rows.filter((row) => !q || row.code.includes(q) || row.name.toUpperCase().includes(q));
  }, [scan.rows, query]);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">MACD Indicator</h2>
            <p className="mt-1 max-w-4xl text-sm text-slate-400">
              MACD(12, 26, Close, 9) from completed, real daily OHLCV sessions. Candidates require a rising MACD,
              a histogram rising for two sessions, a 10-session volume breakout, and a close above both the previous
              close and session open. These technical conditions do not predict or guarantee a price increase.
            </p>
          </div>
          <span className="rounded-full bg-cyan-500/15 px-3 py-1 text-sm font-bold text-cyan-200">{rows.length} SETUPS</span>
        </div>

        {(scan.missing > 0 || scan.stale > 0 || scan.insufficient > 0) && (
          <div className="mt-3 flex gap-2 rounded-lg border border-amber-500/40 bg-amber-950/40 p-3 text-sm text-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              Data quality: {scan.missing} missing, {scan.stale} stale (older than 7 calendar days), and {scan.insufficient} with insufficient completed daily history.
              {' '}Those records are not used to confirm a setup. Only verified, completed daily bars are used.
            </div>
          </div>
        )}

        <div className="relative mt-4 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search symbol or company"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-8 pr-3 text-sm text-white"
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/80">
        <div className="overflow-x-auto">
          <table className="hidden w-full min-w-[1000px] border-collapse text-left text-[11px] 2xl:table">
            <thead className="bg-slate-950/80 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-2 py-3">Symbol</th>
                <th className="px-2 py-3 text-right">Close</th>
                <th className="px-2 py-3 text-right">MACD</th>
                <th className="px-2 py-3 text-right">Signal</th>
                <th className="px-2 py-3 text-right">Histogram</th>
                <th className="px-2 py-3 text-right">Volume</th>
                <th className="px-2 py-3 text-right">10-session volume high</th>
                <th className="px-2 py-3">Status</th>
                <th className="px-2 py-3">Data date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((row) => (
                <tr key={row.code} className="text-slate-200 hover:bg-slate-800/60">
                  <td className="px-2 py-3">
                    <button type="button" onClick={() => onSelectStock(row.code)} className="font-mono font-bold text-cyan-300 hover:text-cyan-200">
                      {row.code}
                    </button>
                    <div className="mt-0.5 max-w-40 truncate text-[10px] text-slate-500">{row.name}</div>
                  </td>
                  <td className="px-2 py-3 text-right font-mono">৳{number(row.close)}</td>
                  <td className="px-2 py-3 text-right font-mono">{number(row.macd, 4)}</td>
                  <td className="px-2 py-3 text-right font-mono">{number(row.signal, 4)}</td>
                  <td className="px-2 py-3 text-right font-mono">{number(row.histogram, 4)}</td>
                  <td className="px-2 py-3 text-right font-mono">{volume(row.volume)}</td>
                  <td className="px-2 py-3 text-right font-mono">{volume(row.volumeHigh10)}</td>
                  <td className="px-2 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <span className={`rounded px-2 py-1 font-semibold ${row.status === 'Confirmed Crossover' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-cyan-500/15 text-cyan-200'}`}>
                        {row.status}
                      </span>
                      {row.breakoutConfirmed && <span className="rounded bg-amber-500/15 px-2 py-1 font-semibold text-amber-200">Breakout Confirmed</span>}
                    </div>
                  </td>
                  <td className="px-2 py-3 font-mono text-slate-400">{row.dataDate}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">
                    {scan.rows.length === 0 ? 'No stocks meet every confirmation rule using the available completed daily data.' : 'No setups match this search.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="grid gap-3 p-3 sm:grid-cols-2 2xl:hidden">
          {rows.map((row) => (
            <article key={row.code} className="min-w-0 rounded-xl border border-slate-700/80 bg-slate-950/60 p-3">
              <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
                <div className="min-w-0">
                  <button type="button" onClick={() => onSelectStock(row.code)} className="font-mono text-sm font-bold text-cyan-300 hover:text-cyan-200">
                    {row.code}
                  </button>
                  <div className="truncate text-xs text-slate-500">{row.name}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">Close</div>
                  <div className="font-mono text-sm text-white">৳{number(row.close)}</div>
                </div>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div><dt className="text-[10px] uppercase tracking-wide text-slate-500">MACD</dt><dd className="font-mono text-slate-200">{number(row.macd, 4)}</dd></div>
                <div><dt className="text-[10px] uppercase tracking-wide text-slate-500">Signal</dt><dd className="font-mono text-slate-200">{number(row.signal, 4)}</dd></div>
                <div><dt className="text-[10px] uppercase tracking-wide text-slate-500">Histogram</dt><dd className="font-mono text-slate-200">{number(row.histogram, 4)}</dd></div>
                <div><dt className="text-[10px] uppercase tracking-wide text-slate-500">Volume</dt><dd className="font-mono text-slate-200">{volume(row.volume)}</dd></div>
                <div><dt className="text-[10px] uppercase tracking-wide text-slate-500">10-session volume high</dt><dd className="font-mono text-slate-200">{volume(row.volumeHigh10)}</dd></div>
                <div><dt className="text-[10px] uppercase tracking-wide text-slate-500">Data date</dt><dd className="font-mono text-slate-400">{row.dataDate}</dd></div>
              </dl>

              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className={`rounded px-2 py-1 text-[11px] font-semibold ${row.status === 'Confirmed Crossover' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-cyan-500/15 text-cyan-200'}`}>
                  {row.status}
                </span>
                {row.breakoutConfirmed && <span className="rounded bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-200">Breakout Confirmed</span>}
              </div>
            </article>
          ))}
          {rows.length === 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-10 text-center text-sm text-slate-500 sm:col-span-2">
              {scan.rows.length === 0 ? 'No stocks meet every confirmation rule using the available completed daily data.' : 'No setups match this search.'}
            </div>
          )}
        </div>
      </section>

      <p className="text-xs text-slate-500">MACD = 12-day EMA minus 26-day EMA; Signal = 9-day EMA of MACD; Histogram = MACD minus Signal. A breakout label means the close exceeded the previous five completed-session highs. This is informational only, not financial advice.</p>
    </div>
  );
};
