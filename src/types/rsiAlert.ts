import { DseCompanyData } from './dse.js';

export type RSICondition = 'OVERSOLD' | 'OVERBOUGHT' | 'CROSSES_ABOVE' | 'CROSSES_BELOW';
export type RsiAlertType = 'OVERSOLD' | 'OVERBOUGHT' | 'CROSSES_ABOVE' | 'CROSSES_BELOW';
export type RsiAlertStatus = 'ACTIVE' | 'TRIGGERED' | 'DISMISSED';

/**
 * Standard RSI Alert Rule configuration requested by the quantitative system.
 */
export interface RSIAlertRule {
  id: string;
  ticker: string;
  condition: 'OVERSOLD' | 'OVERBOUGHT' | 'CROSSES_ABOVE' | 'CROSSES_BELOW';
  threshold: number; // e.g., 30 for oversold, 70 for overbought
  active: boolean;
  createdAt: string;
}

/**
 * Real-time RSI Status for an individual stock.
 */
export interface StockRSIStatus {
  ticker: string;
  currentPrice: number;
  rsi: number;
  changePercent: number;
  alertTriggered?: boolean;
}

/**
 * Extended RSI Alert Config supporting notes, sound, and universe-wide tracking.
 */
export interface RsiAlertConfig {
  id: string;
  tradingCode: string; // Ticker (e.g., 'SQURPHARMA') or 'ALL' for universe-wide
  companyName?: string;
  type: RsiAlertType;
  threshold: number; // e.g. 30 for oversold, 70 for overbought
  enabled: boolean;
  createdAt: string;
  lastTriggeredAt?: string | null;
  note?: string;
  soundEnabled?: boolean;
}

export interface RsiTriggeredAlert {
  alert: RsiAlertConfig;
  currentRsi: number;
  company: DseCompanyData;
  message: string;
  timestamp: string;
  isOverbought: boolean;
}
