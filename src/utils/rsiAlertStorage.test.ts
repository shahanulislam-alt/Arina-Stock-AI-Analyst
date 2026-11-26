import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateRsiAlert,
  evaluateAllRsiAlerts,
  DEFAULT_RSI_ALERTS,
} from './rsiAlertStorage.js';
import { DseCompanyData } from '../types/dse.js';
import { RsiAlertConfig } from '../types/rsiAlert.js';

// Helper to create mock company with specific RSI
function createMockCompany(tradingCode: string, rsi14: number | null): DseCompanyData {
  return {
    tradingCode,
    companyName: `${tradingCode} Corporation`,
    sector: 'Pharmaceuticals',
    category: 'A',
    ltp: 210.5,
    high: 212.0,
    low: 209.0,
    open: 210.0,
    close: 210.5,
    ycp: 208.0,
    change: 2.5,
    changePct: 1.2,
    volume: 150000,
    tradeCount: 1200,
    valueMn: 31.5,
    marketCapMn: 50000,
    peRatio: 16.5,
    lastUpdated: '2026-10-30',
    technicals: {
      rsi14,
    },
  } as unknown as DseCompanyData;
}

test('evaluateRsiAlert triggers OVERSOLD when RSI is at or below threshold', () => {
  const alert: RsiAlertConfig = {
    id: 'test-oversold-1',
    tradingCode: 'SQURPHARMA',
    type: 'OVERSOLD',
    threshold: 30,
    enabled: true,
    createdAt: new Date().toISOString(),
  };

  const companyTriggered = createMockCompany('SQURPHARMA', 28.4);
  const resTriggered = evaluateRsiAlert(alert, companyTriggered);
  assert.equal(resTriggered.isTriggered, true);
  assert.equal(resTriggered.currentRsi, 28.4);
  assert.match(resTriggered.message, /OVERSOLD ALERT/);

  const companyNotTriggered = createMockCompany('SQURPHARMA', 35.0);
  const resNotTriggered = evaluateRsiAlert(alert, companyNotTriggered);
  assert.equal(resNotTriggered.isTriggered, false);
});

test('evaluateRsiAlert triggers OVERBOUGHT when RSI is at or above threshold', () => {
  const alert: RsiAlertConfig = {
    id: 'test-overbought-1',
    tradingCode: 'BEXIMCO',
    type: 'OVERBOUGHT',
    threshold: 70,
    enabled: true,
    createdAt: new Date().toISOString(),
  };

  const companyTriggered = createMockCompany('BEXIMCO', 76.2);
  const resTriggered = evaluateRsiAlert(alert, companyTriggered);
  assert.equal(resTriggered.isTriggered, true);
  assert.equal(resTriggered.currentRsi, 76.2);
  assert.match(resTriggered.message, /OVERBOUGHT ALERT/);

  const companyNotTriggered = createMockCompany('BEXIMCO', 64.1);
  const resNotTriggered = evaluateRsiAlert(alert, companyNotTriggered);
  assert.equal(resNotTriggered.isTriggered, false);
});

test('evaluateRsiAlert respects enabled: false', () => {
  const alert: RsiAlertConfig = {
    id: 'test-disabled',
    tradingCode: 'SQURPHARMA',
    type: 'OVERSOLD',
    threshold: 30,
    enabled: false,
    createdAt: new Date().toISOString(),
  };

  const company = createMockCompany('SQURPHARMA', 22.0);
  const res = evaluateRsiAlert(alert, company);
  assert.equal(res.isTriggered, false);
  assert.match(res.message, /disabled/);
});

test('evaluateRsiAlert safely handles null RSI', () => {
  const alert: RsiAlertConfig = {
    id: 'test-null',
    tradingCode: 'NEWSTOCK',
    type: 'OVERSOLD',
    threshold: 30,
    enabled: true,
    createdAt: new Date().toISOString(),
  };

  const company = createMockCompany('NEWSTOCK', null);
  const res = evaluateRsiAlert(alert, company);
  assert.equal(res.isTriggered, false);
  assert.match(res.message, /unavailable/);
});

test('evaluateAllRsiAlerts matches ticker-specific and ALL alerts across companies', () => {
  const alerts: RsiAlertConfig[] = [
    {
      id: 'a1',
      tradingCode: 'SQURPHARMA',
      type: 'OVERSOLD',
      threshold: 30,
      enabled: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'a2',
      tradingCode: 'ALL',
      type: 'OVERBOUGHT',
      threshold: 75,
      enabled: true,
      createdAt: new Date().toISOString(),
    },
  ];

  const companies: DseCompanyData[] = [
    createMockCompany('SQURPHARMA', 26.5), // hits a1
    createMockCompany('BATBC', 78.0),      // hits a2 (ALL)
    createMockCompany('RENATA', 55.0),     // hits neither
  ];

  const triggered = evaluateAllRsiAlerts(alerts, companies);
  assert.equal(triggered.length, 2);
  const codes = triggered.map((t) => t.company.tradingCode);
  assert.ok(codes.includes('SQURPHARMA'));
  assert.ok(codes.includes('BATBC'));
});
