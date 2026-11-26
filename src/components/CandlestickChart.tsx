import React, { useState, useMemo } from 'react';
import { OHLCV, TechnicalIndicators } from '../types/dse.js';
import { calculateEMA, calculateSMA, calculateRSI, calculateMACD, calculateBollingerBands } from '../utils/indicators.js';

interface CandlestickChartProps {
  history: OHLCV[];
  technicals: TechnicalIndicators;
  tradingCode: string;
}

export const CandlestickChart: React.FC<CandlestickChartProps> = ({
  history,
  technicals,
  tradingCode,
}) => {
  const [timeframe, setTimeframe] = useState<'30D' | '60D' | 'ALL'>('60D');
  const [showSMA20, setShowSMA20] = useState(true);
  const [showSMA50, setShowSMA50] = useState(true);
  const [showBollinger, setShowBollinger] = useState(false);
  const [activePane, setActivePane] = useState<'RSI' | 'MACD'>('RSI');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const displayData = useMemo(() => {
    if (timeframe === '30D') return history.slice(-30);
    if (timeframe === '60D') return history.slice(-60);
    return history;
  }, [history, timeframe]);

  const closes = useMemo(() => displayData.map((d) => d.close), [displayData]);
  const sma20 = useMemo(() => calculateSMA(closes, 20), [closes]);
  const sma50 = useMemo(() => calculateSMA(closes, 50), [closes]);
  const bollinger = useMemo(() => calculateBollingerBands(closes, 20, 2), [closes]);
  const rsi = useMemo(() => calculateRSI(closes, 14), [closes]);
  const macd = useMemo(() => calculateMACD(closes, 12, 26, 9), [closes]);

  // Chart dimensions
  const svgWidth = 850;
  const mainHeight = 280;
  const subHeight = 90;
  const padding = { top: 20, right: 60, bottom: 25, left: 10 };

  const usableWidth = svgWidth - padding.left - padding.right;
  const candleCount = displayData.length;
  const candleSlotWidth = candleCount > 0 ? usableWidth / candleCount : 10;
  const candleBodyWidth = Math.max(2, candleSlotWidth * 0.7);

  // Price range calculation
  const { minPrice, maxPrice, maxVol } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    let mVol = 0;
    displayData.forEach((d) => {
      if (d.low < min) min = d.low;
      if (d.high > max) max = d.high;
      if (d.volume > mVol) mVol = d.volume;
    });
    // Add small buffer
    const range = max - min || 1;
    return {
      minPrice: Math.max(0, min - range * 0.05),
      maxPrice: max + range * 0.05,
      maxVol: mVol || 1,
    };
  }, [displayData]);

  const priceToY = (price: number) => {
    const range = maxPrice - minPrice || 1;
    return padding.top + (1 - (price - minPrice) / range) * (mainHeight - padding.top - padding.bottom);
  };

  const volumeToHeight = (vol: number) => {
    const maxBarHeight = 50;
    return (vol / maxVol) * maxBarHeight;
  };

  const rsiToY = (val: number | null) => {
    if (val === null) return null;
    const h = subHeight - 20;
    return 10 + (1 - Math.min(100, Math.max(0, val)) / 100) * h;
  };

  const hoveredCandle = hoveredIndex !== null && displayData[hoveredIndex] ? displayData[hoveredIndex] : displayData[displayData.length - 1];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg flex flex-col gap-3">
      {/* Chart Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-white tracking-wide">{tradingCode}</span>
          <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono border border-emerald-500/30">
            BDT {technicals.currentPrice.toFixed(1)} ({technicals.changePercent > 0 ? '+' : ''}{technicals.changePercent}%)
          </span>
          <span className="text-xs text-slate-400">
            Support: <strong className="text-cyan-400">{technicals.support1}</strong> | Resist: <strong className="text-amber-400">{technicals.resistance1}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Timeframe Select */}
          <div className="flex rounded-md bg-slate-800 p-0.5 border border-slate-700">
            {(['30D', '60D', 'ALL'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1 rounded transition-colors ${
                  timeframe === tf ? 'bg-cyan-600 text-white font-medium' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          {/* Overlays */}
          <button
            onClick={() => setShowSMA20(!showSMA20)}
            className={`px-2.5 py-1 rounded border transition-colors ${
              showSMA20 ? 'bg-amber-500/20 text-amber-300 border-amber-500/50' : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            SMA 20
          </button>
          <button
            onClick={() => setShowSMA50(!showSMA50)}
            className={`px-2.5 py-1 rounded border transition-colors ${
              showSMA50 ? 'bg-blue-500/20 text-blue-300 border-blue-500/50' : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            SMA 50
          </button>
          <button
            onClick={() => setShowBollinger(!showBollinger)}
            className={`px-2.5 py-1 rounded border transition-colors ${
              showBollinger ? 'bg-purple-500/20 text-purple-300 border-purple-500/50' : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            Bollinger (20,2)
          </button>

          {/* Sub-pane Toggle */}
          <div className="flex rounded-md bg-slate-800 p-0.5 border border-slate-700">
            {(['RSI', 'MACD'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setActivePane(p)}
                className={`px-2.5 py-1 rounded transition-colors ${
                  activePane === p ? 'bg-emerald-600 text-white font-medium' : 'text-slate-400 hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hover Info Header */}
      {hoveredCandle && (
        <div className="flex flex-wrap gap-4 text-xs font-mono text-slate-300 bg-slate-950/60 p-2 rounded border border-slate-800/80">
          <span>Date: <strong className="text-white">{hoveredCandle.date}</strong></span>
          <span>O: <strong className="text-white">{hoveredCandle.open}</strong></span>
          <span>H: <strong className="text-emerald-400">{hoveredCandle.high}</strong></span>
          <span>L: <strong className="text-rose-400">{hoveredCandle.low}</strong></span>
          <span>C: <strong className="text-white">{hoveredCandle.close}</strong></span>
          <span>Vol: <strong className="text-cyan-400">{hoveredCandle.volume.toLocaleString()}</strong></span>
          {hoveredIndex !== null && rsi[hoveredIndex] !== null && (
            <span>RSI(14): <strong className={rsi[hoveredIndex]! > 70 ? 'text-amber-400' : rsi[hoveredIndex]! < 30 ? 'text-emerald-400' : 'text-slate-200'}>{rsi[hoveredIndex]}</strong></span>
          )}
        </div>
      )}

      {/* Main SVG Candlestick & Volume Canvas */}
      <div className="relative overflow-x-auto select-none">
        <svg
          viewBox={`0 0 ${svgWidth} ${mainHeight + subHeight}`}
          className="w-full h-auto"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          {/* Background grid lines */}
          {[0.2, 0.4, 0.6, 0.8].map((ratio) => {
            const y = padding.top + ratio * (mainHeight - padding.top - padding.bottom);
            const price = maxPrice - ratio * (maxPrice - minPrice);
            return (
              <g key={ratio}>
                <line x1={padding.left} y1={y} x2={svgWidth - padding.right} y2={y} stroke="#1e293b" strokeDasharray="3 3" />
                <text x={svgWidth - padding.right + 8} y={y + 4} fill="#64748b" fontSize="10" fontFamily="monospace">
                  {price.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Support and Resistance Horizontal Marker Lines */}
          {technicals.support1 >= minPrice && technicals.support1 <= maxPrice && (
            <g>
              <line
                x1={padding.left}
                y1={priceToY(technicals.support1)}
                x2={svgWidth - padding.right}
                y2={priceToY(technicals.support1)}
                stroke="#06b6d4"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <text x={svgWidth - padding.right + 6} y={priceToY(technicals.support1) + 3} fill="#06b6d4" fontSize="9">
                S1 {technicals.support1}
              </text>
            </g>
          )}

          {technicals.resistance1 >= minPrice && technicals.resistance1 <= maxPrice && (
            <g>
              <line
                x1={padding.left}
                y1={priceToY(technicals.resistance1)}
                x2={svgWidth - padding.right}
                y2={priceToY(technicals.resistance1)}
                stroke="#f59e0b"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <text x={svgWidth - padding.right + 6} y={priceToY(technicals.resistance1) + 3} fill="#f59e0b" fontSize="9">
                R1 {technicals.resistance1}
              </text>
            </g>
          )}

          {/* Bollinger Bands Fill and Lines */}
          {showBollinger && (
            <g>
              {displayData.map((_, i) => {
                if (i === 0 || bollinger.upper[i] === null || bollinger.lower[i] === null) return null;
                const prevX = padding.left + (i - 1) * candleSlotWidth + candleSlotWidth / 2;
                const currX = padding.left + i * candleSlotWidth + candleSlotWidth / 2;
                const prevUp = priceToY(bollinger.upper[i - 1] as number);
                const currUp = priceToY(bollinger.upper[i] as number);
                const prevLow = priceToY(bollinger.lower[i - 1] as number);
                const currLow = priceToY(bollinger.lower[i] as number);
                return (
                  <g key={`bb-${i}`}>
                    <polygon
                      points={`${prevX},${prevUp} ${currX},${currUp} ${currX},${currLow} ${prevX},${prevLow}`}
                      fill="#a855f7"
                      fillOpacity="0.08"
                    />
                    <line x1={prevX} y1={prevUp} x2={currX} y2={currUp} stroke="#a855f7" strokeWidth="1" strokeOpacity="0.5" />
                    <line x1={prevX} y1={prevLow} x2={currX} y2={currLow} stroke="#a855f7" strokeWidth="1" strokeOpacity="0.5" />
                  </g>
                );
              })}
            </g>
          )}

          {/* Moving Averages Lines */}
          {showSMA20 && (
            <polyline
              fill="none"
              stroke="#fbbf24"
              strokeWidth="1.5"
              points={displayData
                .map((_, i) => {
                  const val = sma20[i];
                  if (val === null) return null;
                  const x = padding.left + i * candleSlotWidth + candleSlotWidth / 2;
                  return `${x},${priceToY(val)}`;
                })
                .filter(Boolean)
                .join(' ')}
            />
          )}

          {showSMA50 && (
            <polyline
              fill="none"
              stroke="#3b82f6"
              strokeWidth="1.5"
              points={displayData
                .map((_, i) => {
                  const val = sma50[i];
                  if (val === null) return null;
                  const x = padding.left + i * candleSlotWidth + candleSlotWidth / 2;
                  return `${x},${priceToY(val)}`;
                })
                .filter(Boolean)
                .join(' ')}
            />
          )}

          {/* Candlesticks & Volume Bars */}
          {displayData.map((d, i) => {
            const x = padding.left + i * candleSlotWidth;
            const centerX = x + candleSlotWidth / 2;
            const isBullish = d.close >= d.open;
            const color = isBullish ? '#10b981' : '#f43f5e';

            const highY = priceToY(d.high);
            const lowY = priceToY(d.low);
            const openY = priceToY(d.open);
            const closeY = priceToY(d.close);

            const bodyTop = Math.min(openY, closeY);
            const bodyHeight = Math.max(2, Math.abs(openY - closeY));

            // Volume bar in lower portion of main chart
            const volHeight = volumeToHeight(d.volume);
            const volY = mainHeight - padding.bottom - volHeight;

            return (
              <g
                key={d.date}
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIndex(i)}
              >
                {/* Volume bar */}
                <rect
                  x={centerX - candleBodyWidth / 2}
                  y={volY}
                  width={candleBodyWidth}
                  height={volHeight}
                  fill={color}
                  fillOpacity="0.25"
                />

                {/* Candlestick Wick */}
                <line x1={centerX} y1={highY} x2={centerX} y2={lowY} stroke={color} strokeWidth="1.2" />

                {/* Candlestick Body */}
                <rect
                  x={centerX - candleBodyWidth / 2}
                  y={bodyTop}
                  width={candleBodyWidth}
                  height={bodyHeight}
                  fill={color}
                  stroke={color}
                  strokeWidth="0.5"
                  rx="1"
                />

                {/* Crosshair highlight column */}
                {hoveredIndex === i && (
                  <rect
                    x={x}
                    y={padding.top}
                    width={candleSlotWidth}
                    height={mainHeight + subHeight - padding.top}
                    fill="#38bdf8"
                    fillOpacity="0.08"
                    pointerEvents="none"
                  />
                )}
              </g>
            );
          })}

          {/* Sub-pane Separator */}
          <line
            x1={padding.left}
            y1={mainHeight}
            x2={svgWidth - padding.right}
            y2={mainHeight}
            stroke="#334155"
            strokeWidth="1"
          />

          {/* Sub-pane: RSI */}
          {activePane === 'RSI' && (
            <g transform={`translate(0, ${mainHeight})`}>
              <text x={padding.left + 5} y={15} fill="#94a3b8" fontSize="10" fontWeight="bold">
                RSI (14)
              </text>
              {/* Reference lines at 70 and 30 */}
              <line x1={padding.left} y1={rsiToY(70)!} x2={svgWidth - padding.right} y2={rsiToY(70)!} stroke="#f43f5e" strokeDasharray="3 3" strokeOpacity="0.6" />
              <text x={svgWidth - padding.right + 8} y={rsiToY(70)! + 3} fill="#f43f5e" fontSize="9">70</text>
              <line x1={padding.left} y1={rsiToY(50)!} x2={svgWidth - padding.right} y2={rsiToY(50)!} stroke="#475569" strokeDasharray="2 2" strokeOpacity="0.4" />
              <line x1={padding.left} y1={rsiToY(30)!} x2={svgWidth - padding.right} y2={rsiToY(30)!} stroke="#10b981" strokeDasharray="3 3" strokeOpacity="0.6" />
              <text x={svgWidth - padding.right + 8} y={rsiToY(30)! + 3} fill="#10b981" fontSize="9">30</text>

              {/* RSI Line */}
              <polyline
                fill="none"
                stroke="#06b6d4"
                strokeWidth="1.5"
                points={displayData
                  .map((_, i) => {
                    const val = rsi[i];
                    const y = rsiToY(val);
                    if (y === null) return null;
                    const x = padding.left + i * candleSlotWidth + candleSlotWidth / 2;
                    return `${x},${y}`;
                  })
                  .filter(Boolean)
                  .join(' ')}
              />
            </g>
          )}

          {/* Sub-pane: MACD */}
          {activePane === 'MACD' && (
            <g transform={`translate(0, ${mainHeight})`}>
              <text x={padding.left + 5} y={15} fill="#94a3b8" fontSize="10" fontWeight="bold">
                MACD (12, 26, 9)
              </text>
              {/* Zero baseline */}
              <line x1={padding.left} y1={subHeight / 2} x2={svgWidth - padding.right} y2={subHeight / 2} stroke="#475569" strokeDasharray="2 2" />

              {/* Histogram */}
              {displayData.map((_, i) => {
                const hist = macd.histogram[i];
                if (hist === null) return null;
                const x = padding.left + i * candleSlotWidth + candleSlotWidth / 2;
                const h = Math.min(30, Math.abs(hist) * 8);
                const y = hist >= 0 ? subHeight / 2 - h : subHeight / 2;
                const color = hist >= 0 ? '#10b981' : '#f43f5e';
                return (
                  <rect
                    key={`hist-${i}`}
                    x={x - 1.5}
                    y={y}
                    width={3}
                    height={Math.max(1, h)}
                    fill={color}
                  />
                );
              })}

              {/* MACD Line & Signal Line */}
              <polyline
                fill="none"
                stroke="#06b6d4"
                strokeWidth="1.2"
                points={displayData
                  .map((_, i) => {
                    const m = macd.macdLine[i];
                    if (m === null) return null;
                    const x = padding.left + i * candleSlotWidth + candleSlotWidth / 2;
                    const y = subHeight / 2 - Math.max(-35, Math.min(35, m * 6));
                    return `${x},${y}`;
                  })
                  .filter(Boolean)
                  .join(' ')}
              />
              <polyline
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.2"
                points={displayData
                  .map((_, i) => {
                    const s = macd.signalLine[i];
                    if (s === null) return null;
                    const x = padding.left + i * candleSlotWidth + candleSlotWidth / 2;
                    const y = subHeight / 2 - Math.max(-35, Math.min(35, s * 6));
                    return `${x},${y}`;
                  })
                  .filter(Boolean)
                  .join(' ')}
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
