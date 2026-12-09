import { DseCompanyData, OHLCV } from '../types/dse.js';
export type SbmSignal = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED' | 'GRAY';
export interface SbmStockResult { tradingCode: string; companyName: string; category: string; sector: string; price: number; rsi: number; macd: number; macdSignal: number; macdHistogram: number; rvol: number; adx: number; plusDi: number; minusDi: number; cmf20: number; obvRising: boolean; score: number; bullishDays: number; bullishStartDate: string; entryPrice: number; confirmationLevel: number; target1: number; target2: number; stopLoss: number; signal: SbmSignal; reasons: string[]; warnings: string[]; recentBars: OHLCV[]; backtest: { sampleCount: number; hit5Pct7dRate: number | null; hit10Pct10dRate: number | null; }; }
function getCompletedRealBars(history: OHLCV[]): OHLCV[] { const bst = new Date(Date.now() + 6 * 3600 * 1000); const todayBst = bst.toISOString().slice(0, 10); const day = bst.getUTCDay(); const mins = bst.getUTCHours() * 60 + bst.getUTCMinutes(); const marketOpen = day >= 0 && day <= 4 && mins >= 600 && mins < 870; return (history || []).filter((bar) => { const rec = bar as OHLCV & { synthetic?: boolean; isSynthetic?: boolean; date?: string }; if (rec.synthetic || rec.isSynthetic) return false; if (!bar || bar.close <= 0 || bar.high <= 0 || bar.low <= 0) return false; if (marketOpen && rec.date === todayBst) return false; return true; }); }
function calcEma(values: number[], period: number): number[] { const out = new Array<number>(values.length).fill(0); if (values.length < period) return out; const k = 2 / (period + 1); let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period; out[period - 1] = prev; for (let i = period; i < values.length; i++) { prev = values[i] * k + prev * (1 - k); out[i] = prev; } return out; }
function calcRsiSeries(closes: number[], period = 14): number[] { const out = new Array<number>(closes.length).fill(50); if (closes.length <= period) return out; let gainSum = 0; let lossSum = 0; for (let i = 1; i <= period; i++) { const d = closes[i] - closes[i - 1]; if (d >= 0) gainSum += d; else lossSum -= d; } let avgGain = gainSum / period; let avgLoss = lossSum / period; out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss); for (let i = period + 1; i < closes.length; i++) { const d = closes[i] - closes[i - 1]; avgGain = (avgGain * (period - 1) + (d > 0 ? d : 0)) / period; avgLoss = (avgLoss * (period - 1) + (d < 0 ? -d : 0)) / period; out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss); } return out; }
function calcCmf(bars: OHLCV[], period = 20): number { const slice = bars.slice(-period); let mfv = 0; let vol = 0; for (const b of slice) { const range = b.high - b.low; const mult = range === 0 ? 0 : ((b.close - b.low) - (b.high - b.close)) / range; mfv += mult * b.volume; vol += b.volume; } return vol === 0 ? 0 : mfv / vol; }
function calcObvRising(bars: OHLCV[], lookback = 5): boolean { if (bars.length < lookback + 2) return false; const obv: number[] = [0]; for (let i = 1; i < bars.length; i++) { const prev = obv[i - 1]; if (bars[i].close > bars[i - 1].close) obv.push(prev + bars[i].volume); else if (bars[i].close < bars[i - 1].close) obv.push(prev - bars[i].volume); else obv.push(prev); } return obv[obv.length - 1] > obv[obv.length - 1 - lookback]; }
function calcAdx(bars: OHLCV[], period = 14): { adx: number; plusDi: number; minusDi: number } { if (bars.length < period * 2) return { adx: 0, plusDi: 0, minusDi: 0 }; const tr: number[] = []; const pDm: number[] = []; const mDm: number[] = []; for (let i = 1; i < bars.length; i++) { const c = bars[i]; const p = bars[i - 1]; tr.push(Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close))); const up = c.high - p.high; const dn = p.low - c.low; pDm.push(up > dn && up > 0 ? up : 0); mDm.push(dn > up && dn > 0 ? dn : 0); } const dxSeries: number[] = []; let lastPlus = 0; let lastMinus = 0; for (let i = period; i <= tr.length; i++) { const trSum = tr.slice(i - period, i).reduce((a, b) => a + b, 0) || 1; const pSum = pDm.slice(i - period, i).reduce((a, b) => a + b, 0); const mSum = mDm.slice(i - period, i).reduce((a, b) => a + b, 0); lastPlus = (pSum / trSum) * 100; lastMinus = (mSum / trSum) * 100; const dx = lastPlus + lastMinus === 0 ? 0 : (Math.abs(lastPlus - lastMinus) / (lastPlus + lastMinus)) * 100; dxSeries.push(dx); } const adx = dxSeries.slice(-period).reduce((a, b) => a + b, 0) / Math.min(period, dxSeries.length || 1); return { adx, plusDi: lastPlus, minusDi: lastMinus }; }
export function scanSbm10Companies(companies: DseCompanyData[], limit = 10): SbmStockResult[] {
  const sectorStats = new Map<string, { up: number; total: number }>();
  let marketUp = 0, marketTotal = 0;
  for (const c of companies) {
    const bars = getCompletedRealBars(c.ohlcvHistory);
    if (bars.length < 22) continue;
    const closes = bars.map((b) => b.close);
    const ema21 = calcEma(closes, 21);
    const isUp = closes[closes.length - 1] > ema21[ema21.length - 1];
    marketTotal++; if (isUp) marketUp++;
    const sec = c.sector || 'General';
    const cur = sectorStats.get(sec) || { up: 0, total: 0 };
    cur.total++; if (isUp) cur.up++;
    sectorStats.set(sec, cur);
  }
  const dsexBullish = marketTotal > 0 && marketUp / marketTotal >= 0.5;
  const results: SbmStockResult[] = [];
  for (const company of companies) {
    const cat = String(company.category || '').toUpperCase().trim();
    const status = company.fundamentals?.listingStatus;
    const bars = getCompletedRealBars(company.ohlcvHistory);
    if (status === 'Suspended' || status === 'Delisted' || cat === 'Z' || bars.length < 55) continue;
    const closes = bars.map((b) => b.close);
    const volumes = bars.map((b) => b.volume);
    const idx = bars.length - 1, last = bars[idx], prev = bars[idx - 1];
    const ema9 = calcEma(closes, 9), ema21 = calcEma(closes, 21), ema50 = calcEma(closes, 50);
    const ema12 = calcEma(closes, 12), ema26 = calcEma(closes, 26);
    const macdSeries = closes.map((_, i) => (i >= 25 ? ema12[i] - ema26[i] : 0));
    const signalRaw = calcEma(macdSeries.slice(25), 9);
    const signalSeries = closes.map((_, i) => (i >= 33 ? signalRaw[i - 25] : 0));
    const histSeries = closes.map((_, i) => (i >= 33 ? macdSeries[i] - signalSeries[i] : 0));
    const rsiSeries = calcRsiSeries(closes, 14);
    const price = last.close, rsi = rsiSeries[idx], macd = macdSeries[idx], macdSignal = signalSeries[idx], macdHistogram = histSeries[idx];
    const avgVol20 = volumes.slice(-21, -1).reduce((a, b) => a + b, 0) / 20 || 1;
    const rvol = last.volume / avgVol20, cmf20 = calcCmf(bars, 20), obvRising = calcObvRising(bars, 5);
    const { adx, plusDi, minusDi } = calcAdx(bars, 14);
    let emaScore = (price > ema9[idx] && ema9[idx] > ema21[idx] ? 14 : 0) + (ema21[idx] > ema21[idx - 1] ? 6 : 0) + (price > ema50[idx] ? 5 : 0);
    let rsiMacdScore = (rsi >= 52 && rsi <= 68 ? 10 : rsi > 50 && rsi <= 72 ? 5 : 0) + (macd > macdSignal && macdHistogram > 0 ? 6 : 0) + (macdHistogram >= histSeries[idx - 1] ? 4 : 0);
    let volFlowScore = (rvol >= 1.5 ? 8 : rvol >= 1.1 ? 4 : 0) + (cmf20 > 0 ? 6 : 0) + (obvRising ? 6 : 0);
    let adxScore = adx >= 20 && plusDi > minusDi ? 10 : plusDi > minusDi ? 5 : 0;
    const secStat = sectorStats.get(company.sector || 'General');
    const sectorBullish = !!secStat && secStat.total > 0 && secStat.up / secStat.total >= 0.5;
    const marketScore = (dsexBullish ? 5 : 0) + (sectorBullish ? 5 : 0);
    const liquidityScore = cat === 'A' ? 10 : cat === 'B' ? 7 : 3;
    const prior20High = Math.max(...bars.slice(-21, -1).map((b) => b.high));
    const resistanceScore = price >= prior20High * 0.99 ? 5 : 2;
    const score = emaScore + rsiMacdScore + volFlowScore + adxScore + marketScore + liquidityScore + resistanceScore;
    let bullishDays = 0;
    let bullishStartDate = (last as OHLCV & { date?: string }).date || '-';
    for (let i = idx; i >= 34; i--) {
      if (closes[i] > ema21[i] && macdSeries[i] > signalSeries[i] && histSeries[i] > 0) {
        bullishDays++; bullishStartDate = (bars[i] as OHLCV & { date?: string }).date || bullishStartDate;
      } else break;
    }
    let signal: SbmSignal = price < ema21[idx] || macd < macdSignal ? 'RED' : macdHistogram < histSeries[idx - 1] && rsi < 52 ? 'ORANGE' : score >= 80 && bullishDays >= 2 ? 'GREEN' : score >= 65 ? 'YELLOW' : 'ORANGE';
    if (signal === 'RED' || score < 65) continue;
    const swingLow5 = Math.min(...bars.slice(-5).map((b) => b.low));
    const stopLoss = Number(Math.max(price * 0.96, Math.min(ema21[idx] * 0.99, swingLow5)).toFixed(2));
    const target1 = Number((price * 1.05).toFixed(2)), target2 = Number((price * 1.1).toFixed(2));
    const reasons: string[] = [];
    if (emaScore >= 20) reasons.push(`Price (${price.toFixed(1)}) > EMA9 > EMA21 > EMA50 with rising trend.`);
    if (rsi >= 52 && rsi <= 68) reasons.push(`RSI(14) at ${rsi.toFixed(1)} sits inside the 52Ã¢â‚¬â€œ68 momentum zone.`);
    if (macdHistogram > 0) reasons.push(`MACD (${macd.toFixed(2)}) above Signal (${macdSignal.toFixed(2)}) with positive histogram.`);
    if (rvol >= 1.5) reasons.push(`Strong volume confirmation at ${rvol.toFixed(2)}x 20-day average.`);
    if (cmf20 > 0 && obvRising) reasons.push(`Positive CMF(20) (${cmf20.toFixed(2)}) and rising OBV accumulation.`);
    if (adx >= 20 && plusDi > minusDi) reasons.push(`Trend strength ADX(14) ${adx.toFixed(1)} with +DI > -DI.`);
    const warnings: string[] = [];
    if (rsi > 68) warnings.push('RSI above 68: watch for short-term profit-taking or bull-trap pullback.');
    if (rvol < 1.2) warnings.push('Moderate relative volume (<1.2x): wait for breakout volume confirmation.');
    if (macdHistogram < histSeries[idx - 1]) warnings.push('Histogram ticked lower than prior session: monitor momentum closely.');
    if (last.close < last.open && last.volume > prev.volume) warnings.push('Red candle on higher volume: potential supply near resistance.');
    let sampleCount = 0, hit5Count = 0, hit10Count = 0;
    for (let i = 35; i < bars.length - 10; i++) {
      if (closes[i] > ema9[i] && ema9[i] > ema21[i] && macdSeries[i] > signalSeries[i] && histSeries[i] > 0 && rsiSeries[i] >= 52 && rsiSeries[i] <= 68) {
        sampleCount++;
        const entry = closes[i];
        if (Math.max(...bars.slice(i + 1, i + 8).map((b) => b.high)) >= entry * 1.05) hit5Count++;
        if (Math.max(...bars.slice(i + 1, i + 11).map((b) => b.high)) >= entry * 1.1) hit10Count++;
      }
    }
    results.push({ tradingCode: company.tradingCode, companyName: company.companyName, category: cat, sector: company.sector || 'General', price, rsi: Number(rsi.toFixed(1)), macd: Number(macd.toFixed(2)), macdSignal: Number(macdSignal.toFixed(2)), macdHistogram: Number(macdHistogram.toFixed(2)), rvol: Number(rvol.toFixed(2)), adx: Number(adx.toFixed(1)), plusDi: Number(plusDi.toFixed(1)), minusDi: Number(minusDi.toFixed(1)), cmf20: Number(cmf20.toFixed(2)), obvRising, score, bullishDays, bullishStartDate, entryPrice: Number(price.toFixed(2)), confirmationLevel: Number(last.high.toFixed(2)), target1, target2, stopLoss, signal, reasons, warnings, recentBars: bars.slice(-25), backtest: { sampleCount, hit5Pct7dRate: sampleCount > 0 ? Math.round((hit5Count / sampleCount) * 100) : null, hit10Pct10dRate: sampleCount > 0 ? Math.round((hit10Count / sampleCount) * 100) : null } });
  }
  return results.sort((a, b) => b.score - a.score || b.bullishDays - a.bullishDays || b.rvol - a.rvol).slice(0, limit);
}
