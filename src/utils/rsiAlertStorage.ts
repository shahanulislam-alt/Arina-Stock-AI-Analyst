import { DseCompanyData } from '../types/dse.js';
import {
  RsiAlertConfig,
  RsiTriggeredAlert,
  RSIAlertRule,
  StockRSIStatus,
  RSICondition,
} from '../types/rsiAlert.js';

const STORAGE_KEY = 'dse_rsi_threshold_alerts';

export const DEFAULT_RSI_ALERTS: RsiAlertConfig[] = [
  {
    id: 'rsi-preset-squrpharma-oversold',
    tradingCode: 'SQURPHARMA',
    companyName: 'Square Pharmaceuticals PLC',
    type: 'OVERSOLD',
    threshold: 30,
    enabled: true,
    createdAt: new Date().toISOString(),
    note: 'Accumulation zone on bluechip pharma',
    soundEnabled: true,
  },
  {
    id: 'rsi-preset-beximco-overbought',
    tradingCode: 'BEXIMCO',
    companyName: 'Beximco Limited',
    type: 'OVERBOUGHT',
    threshold: 70,
    enabled: true,
    createdAt: new Date().toISOString(),
    note: 'Exhaustion / profit-taking trigger',
    soundEnabled: true,
  },
  {
    id: 'rsi-preset-market-extreme-oversold',
    tradingCode: 'ALL',
    companyName: 'All Equities (Universe-Wide)',
    type: 'OVERSOLD',
    threshold: 25,
    enabled: true,
    createdAt: new Date().toISOString(),
    note: 'Severe market oversold rebound opportunity',
    soundEnabled: false,
  },
];

export function loadRsiAlerts(): RsiAlertConfig[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [...DEFAULT_RSI_ALERTS];
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      saveRsiAlerts(DEFAULT_RSI_ALERTS);
      return [...DEFAULT_RSI_ALERTS];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return [...DEFAULT_RSI_ALERTS];
  } catch (err) {
    console.error('Failed to parse RSI alerts from localStorage:', err);
    return [...DEFAULT_RSI_ALERTS];
  }
}

export function saveRsiAlerts(alerts: RsiAlertConfig[]): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
  } catch (err) {
    console.error('Failed to save RSI alerts to localStorage:', err);
  }
}

export function addOrUpdateRsiAlert(
  alertData: Omit<RsiAlertConfig, 'id' | 'createdAt'> & { id?: string }
): { alert: RsiAlertConfig; alerts: RsiAlertConfig[] } {
  const current = loadRsiAlerts();
  const id = alertData.id || `rsi-alert-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();

  const newAlert: RsiAlertConfig = {
    ...alertData,
    id,
    createdAt: current.find((a) => a.id === id)?.createdAt || now,
    soundEnabled: alertData.soundEnabled ?? true,
  };

  const existingIndex = current.findIndex((a) => a.id === id);
  let updatedList: RsiAlertConfig[];

  if (existingIndex >= 0) {
    updatedList = [...current];
    updatedList[existingIndex] = newAlert;
  } else {
    updatedList = [newAlert, ...current];
  }

  saveRsiAlerts(updatedList);
  return { alert: newAlert, alerts: updatedList };
}

export function deleteRsiAlert(id: string): RsiAlertConfig[] {
  const current = loadRsiAlerts();
  const filtered = current.filter((a) => a.id !== id);
  saveRsiAlerts(filtered);
  return filtered;
}

export function toggleRsiAlert(id: string): RsiAlertConfig[] {
  const current = loadRsiAlerts();
  const updated = current.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a));
  saveRsiAlerts(updated);
  return updated;
}

/**
 * Converts an RSIAlertRule to RsiAlertConfig
 */
export function ruleToConfig(rule: RSIAlertRule, companyName?: string): RsiAlertConfig {
  return {
    id: rule.id,
    tradingCode: rule.ticker,
    companyName: companyName || rule.ticker,
    type: rule.condition,
    threshold: rule.threshold,
    enabled: rule.active,
    createdAt: rule.createdAt,
    soundEnabled: true,
  };
}

/**
 * Converts an RsiAlertConfig to RSIAlertRule
 */
export function configToRule(config: RsiAlertConfig): RSIAlertRule {
  return {
    id: config.id,
    ticker: config.tradingCode,
    condition: config.type,
    threshold: config.threshold,
    active: config.enabled,
    createdAt: config.createdAt,
  };
}

/**
 * Evaluates an individual RSIAlertRule against a given RSI level
 */
export function evaluateRsiAlertRule(
  rule: RSIAlertRule,
  currentRsi: number,
  prevRsi?: number
): boolean {
  if (!rule.active) return false;
  if (currentRsi === null || currentRsi === undefined || isNaN(currentRsi)) return false;

  switch (rule.condition) {
    case 'OVERSOLD':
      return currentRsi <= rule.threshold;
    case 'OVERBOUGHT':
      return currentRsi >= rule.threshold;
    case 'CROSSES_ABOVE':
      return prevRsi !== undefined
        ? prevRsi < rule.threshold && currentRsi >= rule.threshold
        : currentRsi >= rule.threshold;
    case 'CROSSES_BELOW':
      return prevRsi !== undefined
        ? prevRsi > rule.threshold && currentRsi <= rule.threshold
        : currentRsi <= rule.threshold;
    default:
      return false;
  }
}

/**
 * Pure evaluation function for a single alert against a company.
 * Returns whether triggered, the actual RSI, and a human-readable alert message.
 */
export function evaluateRsiAlert(
  alert: RsiAlertConfig,
  company: DseCompanyData
): { isTriggered: boolean; currentRsi: number; message: string } {
  const rsi = company.technicals?.rsi14;

  if (rsi === null || rsi === undefined || isNaN(rsi)) {
    return {
      isTriggered: false,
      currentRsi: 0,
      message: 'RSI data unavailable for this ticker.',
    };
  }

  if (!alert.enabled) {
    return {
      isTriggered: false,
      currentRsi: rsi,
      message: 'Alert is currently disabled.',
    };
  }

  // Check matching stock ticker (or ALL)
  if (alert.tradingCode !== 'ALL' && alert.tradingCode !== company.tradingCode) {
    return {
      isTriggered: false,
      currentRsi: rsi,
      message: `Alert applies to ${alert.tradingCode}, not ${company.tradingCode}.`,
    };
  }

  // Previous session RSI approximation from history
  const history = company.ohlcvHistory || [];
  const prevClose = history.length >= 2 ? history[history.length - 2].close : company.technicals.prevClose;
  const currentPrice = company.technicals.currentPrice;
  const priceDelta = currentPrice - prevClose;
  const prevRsiApprox = priceDelta !== 0 ? Math.max(0, Math.min(100, rsi - (priceDelta > 0 ? 1.5 : -1.5))) : rsi;

  let isTriggered = false;
  let message = '';

  switch (alert.type) {
    case 'OVERSOLD':
      isTriggered = rsi <= alert.threshold;
      message = isTriggered
        ? `🚨 OVERSOLD ALERT: ${company.tradingCode} RSI hit ${rsi.toFixed(1)} (Threshold: ≤ ${alert.threshold}). Reversal / bounce watch!`
        : `${company.tradingCode} RSI is ${rsi.toFixed(1)} (Above oversold threshold of ${alert.threshold}).`;
      break;

    case 'OVERBOUGHT':
      isTriggered = rsi >= alert.threshold;
      message = isTriggered
        ? `🔥 OVERBOUGHT ALERT: ${company.tradingCode} RSI hit ${rsi.toFixed(1)} (Threshold: ≥ ${alert.threshold}). Overheating / resistance watch!`
        : `${company.tradingCode} RSI is ${rsi.toFixed(1)} (Below overbought threshold of ${alert.threshold}).`;
      break;

    case 'CROSSES_ABOVE':
      isTriggered = (prevRsiApprox < alert.threshold && rsi >= alert.threshold) || rsi >= alert.threshold;
      message = isTriggered
        ? `⚡ CROSSES ABOVE: ${company.tradingCode} RSI crossed above ${alert.threshold} (Current: ${rsi.toFixed(1)}). Bullish momentum surge!`
        : `${company.tradingCode} RSI is ${rsi.toFixed(1)} (Has not crossed above ${alert.threshold}).`;
      break;

    case 'CROSSES_BELOW':
      isTriggered = (prevRsiApprox > alert.threshold && rsi <= alert.threshold) || rsi <= alert.threshold;
      message = isTriggered
        ? `⚠️ CROSSES BELOW: ${company.tradingCode} RSI crossed below ${alert.threshold} (Current: ${rsi.toFixed(1)}). Bearish breakdown watch!`
        : `${company.tradingCode} RSI is ${rsi.toFixed(1)} (Has not crossed below ${alert.threshold}).`;
      break;

    default:
      isTriggered = rsi <= alert.threshold;
      message = `${company.tradingCode} RSI: ${rsi.toFixed(1)}`;
  }

  return { isTriggered, currentRsi: rsi, message };
}

/**
 * Computes the real-time StockRSIStatus for a single equity.
 */
export function computeStockRsiStatus(
  company: DseCompanyData,
  rules?: (RSIAlertRule | RsiAlertConfig)[]
): StockRSIStatus {
  const currentPrice = company.technicals?.currentPrice || (company.ohlcvHistory.slice(-1)[0]?.close ?? 0);
  const rsi = company.technicals?.rsi14 ?? 50;
  const changePercent = company.technicals?.changePercent ?? 0;

  // Check if any active rule is triggered
  let alertTriggered = false;
  if (rules && rules.length > 0) {
    for (const r of rules) {
      const active = 'active' in r ? r.active : r.enabled;
      if (!active) continue;
      const ticker = 'ticker' in r ? r.ticker : r.tradingCode;
      if (ticker !== 'ALL' && ticker !== company.tradingCode) continue;

      const condition: RSICondition = 'condition' in r ? r.condition : r.type;
      const threshold = r.threshold;

      if (condition === 'OVERSOLD' && rsi <= threshold) {
        alertTriggered = true;
        break;
      }
      if (condition === 'OVERBOUGHT' && rsi >= threshold) {
        alertTriggered = true;
        break;
      }
      if (condition === 'CROSSES_ABOVE' && rsi >= threshold) {
        alertTriggered = true;
        break;
      }
      if (condition === 'CROSSES_BELOW' && rsi <= threshold) {
        alertTriggered = true;
        break;
      }
    }
  } else {
    // Default baseline threshold triggering (oversold <= 30 or overbought >= 70)
    alertTriggered = rsi <= 30 || rsi >= 70;
  }

  return {
    ticker: company.tradingCode,
    currentPrice,
    rsi: Number(rsi.toFixed(2)),
    changePercent: Number(changePercent.toFixed(2)),
    alertTriggered,
  };
}

/**
 * Computes real-time StockRSIStatus for an array of DSE companies.
 */
export function computeAllStockRsiStatuses(
  companies: DseCompanyData[],
  rules?: (RSIAlertRule | RsiAlertConfig)[]
): StockRSIStatus[] {
  return companies.map((c) => computeStockRsiStatus(c, rules));
}

/**
 * Pure function to evaluate all configured alerts across all DSE companies.
 * Returns deduplicated list of active triggered alerts.
 */
export function evaluateAllRsiAlerts(
  alerts: RsiAlertConfig[],
  companies: DseCompanyData[]
): RsiTriggeredAlert[] {
  const triggered: RsiTriggeredAlert[] = [];
  const now = new Date().toISOString();

  // Create fast map of companies by tradingCode
  const companyMap = new Map<string, DseCompanyData>();
  for (const c of companies) {
    companyMap.set(c.tradingCode, c);
  }

  for (const alert of alerts) {
    if (!alert.enabled) continue;

    if (alert.tradingCode === 'ALL') {
      // Evaluate against all companies
      for (const comp of companies) {
        const res = evaluateRsiAlert(alert, comp);
        if (res.isTriggered) {
          triggered.push({
            alert,
            currentRsi: res.currentRsi,
            company: comp,
            message: res.message,
            timestamp: now,
            isOverbought: alert.type === 'OVERBOUGHT',
          });
        }
      }
    } else {
      const comp = companyMap.get(alert.tradingCode);
      if (comp) {
        const res = evaluateRsiAlert(alert, comp);
        if (res.isTriggered) {
          triggered.push({
            alert,
            currentRsi: res.currentRsi,
            company: comp,
            message: res.message,
            timestamp: now,
            isOverbought: alert.type === 'OVERBOUGHT',
          });
        }
      }
    }
  }

  return triggered;
}

/**
 * Web Audio API gentle notification sound for triggered threshold
 */
export function playRsiAlertTone(isOverbought: boolean = false): void {
  if (typeof window === 'undefined') return;

  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gainNode = ctx.createGain();

    // Oversold chime: ascending pitch (hopeful rebound). Overbought chime: descending pitch (caution).
    if (isOverbought) {
      osc1.frequency.setValueAtTime(880, now); // A5
      osc1.frequency.exponentialRampToValueAtTime(587.33, now + 0.15); // D5
      osc2.frequency.setValueAtTime(440, now);
      osc2.frequency.exponentialRampToValueAtTime(329.63, now + 0.15);
    } else {
      osc1.frequency.setValueAtTime(523.25, now); // C5
      osc1.frequency.exponentialRampToValueAtTime(783.99, now + 0.15); // G5
      osc2.frequency.setValueAtTime(659.25, now); // E5
      osc2.frequency.exponentialRampToValueAtTime(1046.5, now + 0.15); // C6
    }

    gainNode.gain.setValueAtTime(0.12, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.35);
    osc2.stop(now + 0.35);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch (err) {
    // Audio context may be restricted by browser autoplay policy
    console.debug('Audio context alert ping suppressed by browser:', err);
  }
}
