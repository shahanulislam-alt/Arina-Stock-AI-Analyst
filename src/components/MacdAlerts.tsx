import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, X } from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { MacdSignal, computeAllMacdSignals, macdCoverage, signalKey } from '../utils/macdSignals.js';

const SEEN_KEY = 'arina-macd-seen-v1';
const DESKTOP_KEY = 'arina-macd-desktop-v1';
const MAX_SEEN = 3000;

export interface MacdToast {
  id: string;
  side: 'BUY' | 'SELL';
  title: string;
  text: string;
  codes: string[];
}

function loadSeen(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveSeen(seen: Set<string>) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(seen).slice(-MAX_SEEN)));
  } catch {
    /* storage may be unavailable */
  }
}

export interface MacdAlertsState {
  signals: MacdSignal[];
  buyCount: number;
  sellCount: number;
  coverage: { ready: number; total: number; maxRealCandles: number };
  toasts: MacdToast[];
  dismissToast: (id: string) => void;
  desktopEnabled: boolean;
  desktopSupported: boolean;
  enableDesktop: () => Promise<string>;
  disableDesktop: () => void;
}

/**
 * Computes MACD buy/sell signals for the whole market and raises an alert (in-app toast, plus an
 * optional browser notification) the first time each signal appears. Lives in App so alerts arrive
 * whichever tab is open. Signals that already existed when the app was first opened are remembered,
 * so reopening the app does not repeat old alerts.
 */
export function useMacdAlerts(companies: DseCompanyData[]): MacdAlertsState {
  const signals = useMemo(() => computeAllMacdSignals(companies, 3), [companies]);
  const coverage = useMemo(() => macdCoverage(companies), [companies]);
  const [toasts, setToasts] = useState<MacdToast[]>([]);
  const [desktopEnabled, setDesktopEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DESKTOP_KEY) === '1' && typeof Notification !== 'undefined' && Notification.permission === 'granted';
    } catch {
      return false;
    }
  });
  const seenRef = useRef<Set<string> | null>(null);
  const desktopSupported = typeof window !== 'undefined' && 'Notification' in window;

  const dismissToast = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  useEffect(() => {
    if (signals.length === 0) return;
    if (seenRef.current === null) seenRef.current = loadSeen();
    const seen = seenRef.current;

    // Alert only for events that formed on the latest candle and have not been alerted before.
    const fresh = signals.filter((s) => s.ageSessions === 0 && !seen.has(signalKey(s)));
    // Remember everything currently active so older events never alert later.
    let changed = false;
    for (const s of signals) {
      const k = signalKey(s);
      if (!seen.has(k)) {
        seen.add(k);
        changed = true;
      }
    }
    if (changed) saveSeen(seen);
    if (fresh.length === 0) return;

    const newToasts: MacdToast[] = [];
    for (const side of ['BUY', 'SELL'] as const) {
      const group = fresh.filter((s) => s.side === side);
      if (group.length === 0) continue;
      const codes = group.map((s) => s.code);
      const shown = codes.slice(0, 6).join(', ') + (codes.length > 6 ? ` +${codes.length - 6} more` : '');
      newToasts.push({
        id: `${side}-${Date.now()}`,
        side,
        title: side === 'BUY' ? `BUY signal: MACD turning up (${codes.length})` : `SELL signal: MACD turning down (${codes.length})`,
        text: shown,
        codes,
      });
    }
    setToasts((t) => [...newToasts, ...t].slice(0, 4));
    newToasts.forEach((n) => window.setTimeout(() => dismissToast(n.id), 20000));

    if (desktopEnabled && desktopSupported && Notification.permission === 'granted') {
      for (const n of newToasts) {
        try {
          new Notification(n.side === 'BUY' ? '🟢 DSE MACD: BUY' : '🔴 DSE MACD: SELL', { body: n.text, tag: `arina-macd-${n.side}` });
        } catch {
          /* some mobile browsers only allow notifications from a service worker */
        }
      }
    }
  }, [signals, desktopEnabled, desktopSupported, dismissToast]);

  const enableDesktop = useCallback(async (): Promise<string> => {
    if (!desktopSupported) return 'This browser does not support notifications. In-app alerts still work while the app is open.';
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (permission === 'granted') {
      try {
        localStorage.setItem(DESKTOP_KEY, '1');
      } catch {
        /* ignore */
      }
      setDesktopEnabled(true);
      return 'Browser notifications enabled. Keep the app open to receive MACD alerts.';
    }
    setDesktopEnabled(false);
    return 'Notification permission was not granted. In-app alerts still work.';
  }, [desktopSupported]);

  const disableDesktop = useCallback(() => {
    try {
      localStorage.removeItem(DESKTOP_KEY);
    } catch {
      /* ignore */
    }
    setDesktopEnabled(false);
  }, []);

  return {
    signals,
    buyCount: signals.filter((s) => s.side === 'BUY').length,
    sellCount: signals.filter((s) => s.side === 'SELL').length,
    coverage,
    toasts,
    dismissToast,
    desktopEnabled,
    desktopSupported,
    enableDesktop,
    disableDesktop,
  };
}

/** Floating alert cards: green for BUY, red for SELL. Click opens the MACD tab. */
export const MacdAlertToasts: React.FC<{
  toasts: MacdToast[];
  onDismiss: (id: string) => void;
  onOpen: () => void;
}> = ({ toasts, onDismiss, onOpen }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed z-[70] bottom-20 left-3 right-3 sm:left-auto sm:right-4 sm:bottom-20 sm:w-[24rem] flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const buy = t.side === 'BUY';
        return (
          <div
            key={t.id}
            role="alert"
            className={`pointer-events-auto rounded-xl border p-3 shadow-2xl backdrop-blur flex items-start gap-3 ${
              buy ? 'bg-emerald-950/95 border-emerald-500/60' : 'bg-rose-950/95 border-rose-500/60'
            }`}
          >
            <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${buy ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}`}>
              {buy ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
            </span>
            <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
              <div className={`text-sm font-bold ${buy ? 'text-emerald-200' : 'text-rose-200'}`}>{t.title}</div>
              <div className="mt-0.5 break-words font-mono text-xs text-slate-200">{t.text}</div>
              <div className="mt-1 text-[11px] text-slate-400">Tap to open MACD Indication</div>
            </button>
            <button type="button" onClick={() => onDismiss(t.id)} aria-label="Dismiss alert" className="shrink-0 rounded p-1 text-slate-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
