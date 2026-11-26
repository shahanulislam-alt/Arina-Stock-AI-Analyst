import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Bell, BellOff, Info, Search } from 'lucide-react';
import { MacdAlertsState } from './MacdAlerts.js';
import { MacdSignal, MIN_REAL_CANDLES } from '../utils/macdSignals.js';

interface Props {
  alerts: MacdAlertsState;
  onSelectStock: (code: string) => void;
}

type SideFilter = 'ALL' | 'BUY' | 'SELL';

const ageText = (n: number) => (n === 0 ? 'Today' : n === 1 ? '1 session ago' : `${n} sessions ago`);

const SignalCard: React.FC<{ s: MacdSignal; onSelect: (code: string) => void }> = ({ s, onSelect }) => {
  const buy = s.side === 'BUY';
  const tone = buy
    ? { border: 'border-emerald-500/40 hover:border-emerald-400', chip: 'bg-emerald-500 text-white', text: 'text-emerald-300' }
    : { border: 'border-rose-500/40 hover:border-rose-400', chip: 'bg-rose-500 text-white', text: 'text-rose-300' };
  return (
    <button
      type="button"
      onClick={() => onSelect(s.code)}
      className={`w-full rounded-xl border bg-slate-900/70 p-3 text-left transition-colors ${tone.border}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold tracking-wide ${tone.chip}`}>
              {buy ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
              {s.side}
            </span>
            <span className="font-mono text-base font-bold text-white">{s.code}</span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">{s.category}</span>
          </div>
          <div className="mt-1 truncate text-xs text-slate-400">{s.name} · {s.sector}</div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-sm font-semibold text-white">৳{s.price.toFixed(2)}</div>
          <div className={`font-mono text-xs ${s.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {s.changePct >= 0 ? '+' : ''}{s.changePct.toFixed(2)}%
          </div>
        </div>
      </div>
      <div className={`mt-2 text-xs font-semibold ${tone.text}`}>{s.label}</div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-400">
        <span>{ageText(s.ageSessions)} · {s.signalDate}</span>
        <span className="font-mono">MACD {s.macd.toFixed(2)} · Sig {s.signal.toFixed(2)} · Hist {s.hist.toFixed(2)}</span>
      </div>
    </button>
  );
};

export const MacdSignalsView: React.FC<Props> = ({ alerts, onSelectStock }) => {
  const { signals, buyCount, sellCount, coverage } = alerts;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'ALL' | 'A' | 'B'>('ALL');
  const [side, setSide] = useState<SideFilter>('ALL');
  const [todayOnly, setTodayOnly] = useState(false);
  const [notice, setNotice] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    return signals.filter((s) => {
      if (category !== 'ALL' && s.category !== category) return false;
      if (todayOnly && s.ageSessions !== 0) return false;
      if (q && !s.code.includes(q) && !s.name.toUpperCase().includes(q)) return false;
      return true;
    });
  }, [signals, query, category, todayOnly]);

  const buys = filtered.filter((s) => s.side === 'BUY');
  const sells = filtered.filter((s) => s.side === 'SELL');
  const noHistory = coverage.ready === 0;
  const partialHistory = coverage.ready > 0 && coverage.ready < coverage.total * 0.6;

  const toggleDesktop = async () => {
    if (alerts.desktopEnabled) {
      alerts.disableDesktop();
      setNotice('Browser notifications turned off.');
    } else {
      setNotice(await alerts.enableDesktop());
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-white">MACD Indication</h2>
            <p className="mt-1 text-sm text-slate-400">
              <span className="font-semibold text-emerald-400">Green BUY</span> when a stock's MACD is about to start going up,{' '}
              <span className="font-semibold text-rose-400">red SELL</span> when it starts going down. MACD (12, 26, 9) on real DSE daily closes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-300">▲ {buyCount} BUY</span>
            <span className="rounded-full bg-rose-500/15 px-3 py-1 text-sm font-bold text-rose-300">▼ {sellCount} SELL</span>
            {alerts.desktopSupported && (
              <button
                type="button"
                onClick={toggleDesktop}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                  alerts.desktopEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {alerts.desktopEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                {alerts.desktopEnabled ? 'Notifications on' : 'Enable notifications'}
              </button>
            )}
          </div>
        </div>

        {notice && (
          <div role="status" className="mt-3 rounded-lg border border-slate-600 bg-slate-800/80 px-3 py-2 text-sm text-slate-200">
            {notice}
          </div>
        )}

        {(noHistory || partialHistory) && (
          <div className="mt-3 flex gap-2 rounded-lg border border-amber-500/40 bg-amber-950/40 p-3 text-sm text-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <div className="font-semibold">
                {noHistory
                  ? 'No signals yet: real price history is missing.'
                  : `Only ${coverage.ready} of ${coverage.total} stocks have enough real history.`}
              </div>
              <p className="mt-1 text-amber-200/90">
                MACD needs at least {MIN_REAL_CANDLES} real daily candles per stock (the most this app has for any stock now:{' '}
                {coverage.maxRealCandles}). It never uses estimated candles, because signals from invented prices would be
                worthless. Load real history once with <code className="rounded bg-black/30 px-1">python scripts/import_dse_history.py</code>{' '}
                (or run the "Update DSE history" GitHub Action), then redeploy. See the README, section "Real price history".
              </p>
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
          <div className="relative sm:col-span-2 lg:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search code or name"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-8 pr-3 text-sm text-white"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as 'ALL' | 'A' | 'B')}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            aria-label="Category"
          >
            <option value="ALL">All categories</option>
            <option value="A">Category A</option>
            <option value="B">Category B</option>
          </select>
          <label className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200">
            <input type="checkbox" checked={todayOnly} onChange={(e) => setTodayOnly(e.target.checked)} />
            Formed today only
          </label>
          <div className="flex overflow-hidden rounded-lg border border-slate-700 sm:col-span-2 lg:hidden" role="tablist" aria-label="Side">
            {(['ALL', 'BUY', 'SELL'] as SideFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSide(f)}
                className={`flex-1 px-3 py-2 text-sm font-semibold ${
                  side === f
                    ? f === 'BUY' ? 'bg-emerald-600 text-white' : f === 'SELL' ? 'bg-rose-600 text-white' : 'bg-slate-600 text-white'
                    : 'bg-slate-950 text-slate-300'
                }`}
              >
                {f === 'ALL' ? 'All' : f === 'BUY' ? '▲ Buy' : '▼ Sell'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={side === 'SELL' ? 'hidden lg:block' : ''} aria-label="Buy signals">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-300">
            <span className="inline-block h-3 w-3 rounded-full bg-emerald-500" /> BUY: MACD turning up ({buys.length})
          </h3>
          <div className="space-y-2">
            {buys.map((s) => <SignalCard key={`${s.code}-${s.type}`} s={s} onSelect={onSelectStock} />)}
            {buys.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-500">No BUY signals right now.</div>
            )}
          </div>
        </section>
        <section className={side === 'BUY' ? 'hidden lg:block' : ''} aria-label="Sell signals">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-rose-300">
            <span className="inline-block h-3 w-3 rounded-full bg-rose-500" /> SELL: MACD turning down ({sells.length})
          </h3>
          <div className="space-y-2">
            {sells.map((s) => <SignalCard key={`${s.code}-${s.type}`} s={s} onSelect={onSelectStock} />)}
            {sells.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-500">No SELL signals right now.</div>
            )}
          </div>
        </section>
      </div>

      <p className="text-xs text-slate-500">
        MACD signals are a technical indicator, not financial advice. Always combine them with volume, trend and your own risk limits.
      </p>
    </div>
  );
};
