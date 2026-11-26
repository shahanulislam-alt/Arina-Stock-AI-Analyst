import React, { useState, useMemo } from 'react';
import { OHLCV, SwingSetup, TechnicalIndicators } from '../types/dse.js';
import { Target, ShieldAlert, TrendingUp, Layers, CheckCircle2 } from 'lucide-react';

interface AiCandlestickChartProps {
  history: OHLCV[];
  technicals: TechnicalIndicators;
  swingSetup: SwingSetup | null;
  tradingCode: string;
}

export const AiCandlestickChart: React.FC<AiCandlestickChartProps> = ({
  history,
  technicals,
  swingSetup,
  tradingCode,
}) => {
  const [timeframe, setTimeframe] = useState<'30D' | '60D' | 'ALL'>('30D');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const displayData = useMemo(() => {
    if (timeframe === '30D') return history.slice(-30);
    if (timeframe === '60D') return history.slice(-60);
    return history;
  }, [history, timeframe]);

  // Dimensions
  const svgWidth = 720;
  const svgHeight = 250;
  const padding = { top: 25, right: 75, bottom: 25, left: 10 };
  const usableWidth = svgWidth - padding.left - padding.right;
  const candleCount = displayData.length;
  const slotWidth = candleCount > 0 ? usableWidth / candleCount : 15;
  const candleBodyWidth = Math.max(2, Math.min(14, slotWidth * 0.72));

  // Determine price bounds including AI target and stoploss levels
  const currentPrice = technicals.currentPrice;
  const t1 = swingSetup?.target1 ?? Number((currentPrice * 1.05).toFixed(1));
  const t2 = swingSetup?.target2 ?? Number((currentPrice * 1.10).toFixed(1));
  const stopLoss = swingSetup?.stopLoss ?? Number((currentPrice * 0.965).toFixed(1));
  const entryMin = swingSetup?.entryZoneMin ?? Number((currentPrice * 0.995).toFixed(1));
  const entryMax = swingSetup?.entryZoneMax ?? Number((currentPrice * 1.005).toFixed(1));

  const { minPrice, maxPrice, maxVol } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    let mVol = 0;
    displayData.forEach((d) => {
      if (d.low < min) min = d.low;
      if (d.high > max) max = d.high;
      if (d.volume > mVol) mVol = d.volume;
    });

    // Ensure AI levels are visible in scale
    if (t2 > max) max = t2;
    if (t1 > max) max = t1;
    if (stopLoss < min && stopLoss > 0) min = stopLoss;

    const range = max - min || 1;
    return {
      minPrice: Math.max(0, min - range * 0.05),
      maxPrice: max + range * 0.05,
      maxVol: mVol || 1,
    };
  }, [displayData, t1, t2, stopLoss]);

  const priceToY = (price: number) => {
    const range = maxPrice - minPrice || 1;
    return padding.top + (1 - (price - minPrice) / range) * (svgHeight - padding.top - padding.bottom);
  };

  const volumeToHeight = (vol: number) => {
    const maxBarHeight = 35;
    return (vol / maxVol) * maxBarHeight;
  };

  const hoveredCandle =
    hoveredIndex !== null && displayData[hoveredIndex]
      ? displayData[hoveredIndex]
      : displayData[displayData.length - 1];

  const yTarget1 = priceToY(t1);
  const yTarget2 = priceToY(t2);
  const yStopLoss = priceToY(stopLoss);
  const yEntryMin = priceToY(entryMin);
  const yEntryMax = priceToY(entryMax);
  const yCurrent = priceToY(currentPrice);

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-white tracking-wide">{tradingCode}</span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono font-semibold border border-emerald-500/30">
            BDT {currentPrice.toFixed(1)}
          </span>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            Pattern:{' '}
            <strong className="text-cyan-300">
              {technicals.candlestickPattern || 'Reversal / Equilibrium'}
            </strong>
          </span>
        </div>

        {/* Timeframe Controls */}
        <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded border border-slate-800 text-[11px] font-mono">
          {(['30D', '60D', 'ALL'] as const).map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={`px-2 py-0.5 rounded font-semibold transition ${
                timeframe === tf
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* AI Levels Legend Bar */}
      <div className="flex flex-wrap items-center justify-between text-[11px] font-mono bg-slate-900/80 px-2.5 py-1.5 rounded border border-slate-800/80 gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1 text-emerald-400">
            <span className="w-2.5 h-0.5 bg-emerald-400"></span>
            Target 1 (+5%): <strong>{t1.toFixed(1)}</strong>
          </span>
          <span className="flex items-center gap-1 text-cyan-400">
            <span className="w-2.5 h-0.5 bg-cyan-400"></span>
            Target 2 (+10%): <strong>{t2.toFixed(1)}</strong>
          </span>
          <span className="flex items-center gap-1 text-rose-400">
            <span className="w-2.5 h-0.5 bg-rose-400"></span>
            Stop Loss: <strong>{stopLoss.toFixed(1)}</strong>
          </span>
        </div>
        {hoveredCandle && (
          <div className="text-slate-300 text-[10px]">
            {hoveredCandle.date} | O: <span className="text-white">{hoveredCandle.open}</span> H:{' '}
            <span className="text-emerald-400">{hoveredCandle.high}</span> L:{' '}
            <span className="text-rose-400">{hoveredCandle.low}</span> C:{' '}
            <span className="text-cyan-300 font-bold">{hoveredCandle.close}</span>
          </div>
        )}
      </div>

      {/* SVG Canvas with AI Overlays */}
      <div className="relative w-full overflow-x-auto bg-slate-950 rounded border border-slate-800/60 p-1">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto min-w-[550px] select-none"
        >
          {/* Horizontal Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
            const p = minPrice + (maxPrice - minPrice) * (1 - pct);
            const y = padding.top + pct * (svgHeight - padding.top - padding.bottom);
            return (
              <line
                key={pct}
                x1={padding.left}
                y1={y}
                x2={svgWidth - padding.right}
                y2={y}
                stroke="#1e293b"
                strokeDasharray="2 3"
              />
            );
          })}

          {/* AI Entry Zone Shaded Band */}
          {yEntryMin && yEntryMax && (
            <rect
              x={padding.left}
              y={Math.min(yEntryMin, yEntryMax)}
              width={svgWidth - padding.left - padding.right}
              height={Math.max(4, Math.abs(yEntryMin - yEntryMax))}
              fill="#06b6d4"
              opacity={0.08}
            />
          )}

          {/* AI Target 2 (+10%) Line */}
          <line
            x1={padding.left}
            y1={yTarget2}
            x2={svgWidth - padding.right}
            y2={yTarget2}
            stroke="#22d3ee"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <text
            x={svgWidth - padding.right + 4}
            y={yTarget2 + 3}
            fill="#22d3ee"
            fontSize="9"
            fontFamily="monospace"
            fontWeight="bold"
          >
            T2: {t2.toFixed(1)}
          </text>

          {/* AI Target 1 (+5%) Line */}
          <line
            x1={padding.left}
            y1={yTarget1}
            x2={svgWidth - padding.right}
            y2={yTarget1}
            stroke="#10b981"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <text
            x={svgWidth - padding.right + 4}
            y={yTarget1 + 3}
            fill="#10b981"
            fontSize="9"
            fontFamily="monospace"
            fontWeight="bold"
          >
            T1: {t1.toFixed(1)}
          </text>

          {/* Current Price Line */}
          <line
            x1={padding.left}
            y1={yCurrent}
            x2={svgWidth - padding.right}
            y2={yCurrent}
            stroke="#e2e8f0"
            strokeWidth="1"
            strokeDasharray="2 2"
            opacity={0.6}
          />
          <text
            x={svgWidth - padding.right + 4}
            y={yCurrent + 3}
            fill="#e2e8f0"
            fontSize="9"
            fontFamily="monospace"
          >
            LTP: {currentPrice.toFixed(1)}
          </text>

          {/* AI Stop Loss Line */}
          <line
            x1={padding.left}
            y1={yStopLoss}
            x2={svgWidth - padding.right}
            y2={yStopLoss}
            stroke="#f43f5e"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <text
            x={svgWidth - padding.right + 4}
            y={yStopLoss + 3}
            fill="#f43f5e"
            fontSize="9"
            fontFamily="monospace"
            fontWeight="bold"
          >
            SL: {stopLoss.toFixed(1)}
          </text>

          {/* Candlesticks & Volume Bars */}
          {displayData.map((d, i) => {
            const x = padding.left + i * slotWidth + slotWidth / 2;
            const isBull = d.close >= d.open;
            const candleColor = isBull ? '#10b981' : '#f43f5e';
            const yHigh = priceToY(d.high);
            const yLow = priceToY(d.low);
            const yOpen = priceToY(d.open);
            const yClose = priceToY(d.close);
            const bodyTop = Math.min(yOpen, yClose);
            const bodyHeight = Math.max(2, Math.abs(yClose - yOpen));

            const volHeight = volumeToHeight(d.volume);
            const volY = svgHeight - padding.bottom - volHeight;

            return (
              <g
                key={i}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                {/* Volume Bar */}
                <rect
                  x={x - candleBodyWidth / 2}
                  y={volY}
                  width={candleBodyWidth}
                  height={volHeight}
                  fill={isBull ? '#065f46' : '#881337'}
                  opacity={0.4}
                />

                {/* Wick */}
                <line
                  x1={x}
                  y1={yHigh}
                  x2={x}
                  y2={yLow}
                  stroke={candleColor}
                  strokeWidth="1.2"
                />

                {/* Body */}
                <rect
                  x={x - candleBodyWidth / 2}
                  y={bodyTop}
                  width={candleBodyWidth}
                  height={bodyHeight}
                  fill={candleColor}
                  rx={1}
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono px-1">
        <span>AI Target/SL lines represent recommended 7–10 trading session risk parameters.</span>
        <span>Hover candles for historical quote.</span>
      </div>
    </div>
  );
};
