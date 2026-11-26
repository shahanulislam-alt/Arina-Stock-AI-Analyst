import { DseCompanyData, MarketOverviewData } from '../types/dse.js';

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  phoneNumber?: string;
  enabled: boolean;
}

export interface EmailConfig {
  recipientEmail: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  senderName?: string;
  enabled: boolean;
}

export interface NotificationRecord {
  id: string;
  timestampBst: string;
  channel: 'TELEGRAM' | 'EMAIL';
  recipient: string;
  subject: string;
  status: 'DELIVERED' | 'FAILED' | 'SIMULATED';
  details: string;
}

/**
 * Builds professional, mobile-responsive HTML email for DSE Daily Analysis and Swing Recommendations
 */
export function buildDailyAnalysisHtmlEmail(
  companies: DseCompanyData[],
  overview: MarketOverviewData,
  recipientEmail: string = 'shahanul.islam@gmail.com'
): { subject: string; html: string; text: string } {
  const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
  const subject = `[DSE Smart Analyst AI] Daily Market Briefing & Swing Radar - ${bstTime}`;

  // Filter top bullish / swing setups
  const qualifiedSwing = companies
    .filter((c) => c.swingSetup?.qualified)
    .sort((a, b) => (b.score?.totalScore ?? 0) - (a.score?.totalScore ?? 0))
    .slice(0, 5);

  const topGainers = [...companies]
    .sort((a, b) => (b.technicals?.changePercent ?? 0) - (a.technicals?.changePercent ?? 0))
    .slice(0, 5);

  const swingRowsHtml = qualifiedSwing.length > 0
    ? qualifiedSwing
        .map((s) => {
          const ltp = s.technicals?.currentPrice ?? 0;
          const entryLow = s.swingSetup?.entryZoneMin ?? (ltp * 0.985);
          const entryHigh = s.swingSetup?.entryZoneMax ?? (ltp * 1.01);
          const stopLoss = s.swingSetup?.stopLoss ?? (ltp * 0.95);
          const target1 = s.swingSetup?.target1 ?? (ltp * 1.05);
          const target2 = s.swingSetup?.target2 ?? (ltp * 1.10);
          const t1Pct = s.swingSetup?.target1ReturnPct ?? 5;
          const t2Pct = s.swingSetup?.target2ReturnPct ?? 10;
          const rr = s.swingSetup?.netRewardRiskRatio ?? 1.5;
          const change = s.technicals?.changePercent ?? 0;

          return `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 12px; font-weight: bold; color: #0f172a; font-family: monospace;">${s.tradingCode}</td>
          <td style="padding: 10px 12px; font-weight: 600; color: #0284c7;">BDT ${ltp.toFixed(2)}</td>
          <td style="padding: 10px 12px; color: ${change >= 0 ? '#16a34a' : '#dc2626'}; font-weight: bold;">
            ${change >= 0 ? '+' : ''}${change.toFixed(2)}%
          </td>
          <td style="padding: 10px 12px; color: #475569;">${entryLow.toFixed(1)} - ${entryHigh.toFixed(1)}</td>
          <td style="padding: 10px 12px; color: #dc2626; font-weight: bold;">BDT ${stopLoss.toFixed(2)}</td>
          <td style="padding: 10px 12px; color: #16a34a; font-weight: bold;">BDT ${target1.toFixed(2)} (+${t1Pct}%)</td>
          <td style="padding: 10px 12px; color: #0284c7; font-weight: bold;">BDT ${target2.toFixed(2)} (+${t2Pct}%)</td>
          <td style="padding: 10px 12px; font-weight: bold; color: #0f172a;">${rr.toFixed(2)}x</td>
        </tr>
      `;
        })
        .join('')
    : `<tr><td colspan="8" style="padding: 16px; text-align: center; color: #64748b;">No high-probability swing setups met strict capital preservation filters today.</td></tr>`;

  const topGainersHtml = topGainers
    .map((g) => {
      const ltp = g.technicals?.currentPrice ?? 0;
      const chg = g.technicals?.changePercent ?? 0;
      return `<span style="display: inline-block; background-color: #f1f5f9; padding: 4px 8px; margin: 2px 4px; border-radius: 4px; font-size: 12px; font-family: monospace;"><strong>${g.tradingCode}</strong>: BDT ${ltp.toFixed(2)} (<span style="color:${chg >= 0 ? '#16a34a' : '#dc2626'}; font-weight:bold;">${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%</span>)</span>`;
    })
    .join(' ');

  const dsexOk = overview?.indicesAvailable !== false;
  const dsex = overview?.dsex ?? 0;
  const dsexText = dsexOk ? dsex.toFixed(2) : 'N/A';
  const dsexChg = overview?.dsexChange ?? 0;
  const dsexPct = overview?.dsexChangePct ?? 0;
  const turnoverCr = ((overview?.totalTurnoverMn ?? 0) / 10).toFixed(1);
  const advancing = overview?.advancing ?? 0;
  const declining = overview?.declining ?? 0;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #334155; line-height: 1.5;">
  <div style="max-width: 680px; margin: 20px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); border: 1px solid #e2e8f0;">
    
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 24px 30px; color: #ffffff;">
      <div style="display: flex; align-items: center; justify-content: space-between;">
        <div>
          <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #38bdf8; font-weight: bold;">Dhaka Stock Exchange (DSE)</span>
          <h1 style="margin: 4px 0 0 0; font-size: 22px; font-weight: 800; color: #ffffff;">DSE Smart Analyst AI</h1>
        </div>
        <div style="text-align: right;">
          <span style="display: inline-block; background-color: #0369a1; color: #ffffff; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: bold;">
            ${overview?.marketStatus ?? 'CLOSED'}
          </span>
          <div style="font-size: 11px; color: #94a3b8; margin-top: 4px;">${bstTime}</div>
        </div>
      </div>
    </div>

    <!-- Market Benchmark Bar -->
    <div style="background-color: #f1f5f9; padding: 14px 30px; border-bottom: 1px solid #e2e8f0;">
      <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
        <tr>
          <td style="padding: 4px 8px;"><strong>DSEX Index:</strong> ${dsexText}</td>
          <td style="padding: 4px 8px; color: ${dsexChg >= 0 ? '#16a34a' : '#dc2626'}; font-weight: bold;">
            ${dsexChg >= 0 ? '+' : ''}${dsexChg.toFixed(2)} (${dsexPct.toFixed(2)}%)
          </td>
          <td style="padding: 4px 8px;"><strong>Total Turnover:</strong> BDT ${turnoverCr} Cr</td>
          <td style="padding: 4px 8px; font-size: 12px; color: #64748b;">Adv: <span style="color:#16a34a; font-weight:bold;">${advancing}</span> | Dec: <span style="color:#dc2626; font-weight:bold;">${declining}</span></td>
        </tr>
      </table>
    </div>

    <!-- Body Content -->
    <div style="padding: 24px 30px;">
      
      <p style="margin-top: 0; font-size: 14px; color: #475569;">
        Hello <strong>${recipientEmail.split('@')[0]}</strong>,<br/>
        Here is your automated quantitative swing briefing generated for Dhaka Stock Exchange equity trading. All technical parameters are evaluated algorithmically using official DSE session data.
      </p>

      <!-- Section: Top Swing Candidates -->
      <div style="margin-top: 24px;">
        <h2 style="font-size: 16px; color: #0f172a; margin-bottom: 8px; border-left: 4px solid #0284c7; padding-left: 8px;">
          Top Qualified Swing Setups (5–10 Trading Days)
        </h2>
        <p style="font-size: 12px; color: #64748b; margin-top: 0; margin-bottom: 12px;">
          Candidate selection filtered by positive Net R:R (&gt;1.5x), verified Category A/B liquidity, and non-Z rating.
        </p>
        
        <div style="overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 8px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: left;">
            <thead>
              <tr style="background-color: #f8fafc; border-bottom: 2px solid #e2e8f0; color: #475569;">
                <th style="padding: 10px 12px;">Ticker</th>
                <th style="padding: 10px 12px;">LTP</th>
                <th style="padding: 10px 12px;">Chg %</th>
                <th style="padding: 10px 12px;">Entry Zone</th>
                <th style="padding: 10px 12px;">Stop-Loss</th>
                <th style="padding: 10px 12px;">Target 1 (+5%)</th>
                <th style="padding: 10px 12px;">Target 2 (+10%)</th>
                <th style="padding: 10px 12px;">Net R:R</th>
              </tr>
            </thead>
            <tbody>
              ${swingRowsHtml}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Section: Market Leaders & Volume Activity -->
      <div style="margin-top: 24px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 18px;">
        <h3 style="font-size: 13px; color: #0f172a; margin: 0 0 8px 0; font-weight: bold;">Top Gainers Spotlight</h3>
        <div>${topGainersHtml}</div>
      </div>

      <!-- Risk Disclaimer Notice -->
      <div style="margin-top: 28px; padding: 14px 18px; background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 8px;">
        <p style="margin: 0; font-size: 11px; color: #92400e; line-height: 1.4;">
          <strong>Capital Preservation Notice & Disclaimer:</strong> Stock trading on the Dhaka Stock Exchange carries market risk. The scenarios above (+5% / +10%) are algorithmic planning targets and do not guarantee future returns. Always honor stop-loss levels strictly and practice proper position sizing.
        </p>
      </div>

    </div>

    <!-- Footer -->
    <div style="background-color: #f1f5f9; padding: 16px 30px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b;">
      Sent automatically by <strong>DSE Smart Analyst AI Platform</strong> to <strong>${recipientEmail}</strong><br/>
      Official data source: <a href="https://www.dse.com.bd/" style="color: #0284c7; text-decoration: none;">Dhaka Stock Exchange (DSE)</a> | Timezone: Asia/Dhaka
    </div>

  </div>
</body>
</html>
  `;

  const text = `
DSE SMART ANALYST AI - DAILY MARKET BRIEFING
Timestamp: ${bstTime}
Recipient: ${recipientEmail}

MARKET BENCHMARK:
• DSEX Index: ${dsexOk ? `${dsex.toFixed(2)} (${dsexChg >= 0 ? '+' : ''}${dsexChg.toFixed(2)} / ${dsexPct.toFixed(2)}%)` : 'N/A'}
• Total Turnover: BDT ${turnoverCr} Cr
• Advances: ${advancing} | Declines: ${declining}

QUALIFIED SWING CANDIDATES:
${qualifiedSwing.length > 0 ? qualifiedSwing.map((s) => `• ${s.tradingCode} | LTP: BDT ${(s.technicals?.currentPrice ?? 0).toFixed(2)} | SL: BDT ${(s.swingSetup?.stopLoss ?? (s.technicals?.currentPrice ?? 0) * 0.95).toFixed(2)} | T1: BDT ${(s.swingSetup?.target1 ?? (s.technicals?.currentPrice ?? 0) * 1.05).toFixed(2)} (+${s.swingSetup?.target1ReturnPct ?? 5}%) | Net R:R: ${(s.swingSetup?.netRewardRiskRatio ?? 1.5).toFixed(2)}x`).join('\n') : 'No high-probability swing candidates met strict risk/reward filters.'}

DISCLAIMER:
Stock investments on the Dhaka Stock Exchange carry capital risk. Scenarios (+5% / +10%) do not guarantee future returns. Honor stop-loss levels strictly.
`;

  return { subject, html, text };
}

/**
 * Builds test alert message for Telegram
 */
export function buildTelegramTestMessage(chatId: string, phone: string = '+8801913509446'): string {
  const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
  return `🔔 *DSE SMART ANALYST AI — CONNECTION VERIFIED*
━━━━━━━━━━━━━━━━━━━━
✅ *Bot Status*: Active & Ready
🕒 *Timestamp*: \`${bstTime}\`
📱 *Associated Account*: \`${phone}\`
💬 *Chat / Channel ID*: \`${chatId}\`

Daily 11:00 AM BST swing reports and high-volume breakout alerts are successfully configured for your terminal.`;
}

/**
 * Builds immediate volume breakout alert for Telegram
 */
export function buildTelegramBreakoutAlert(company: DseCompanyData): string {
  const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
  const ltp = company.technicals?.currentPrice ?? 0;
  const changePct = company.technicals?.changePercent ?? 0;
  const rvol = company.technicals?.relativeVolume ?? 1.0;
  const stopLoss = company.swingSetup?.stopLoss ?? company.technicals?.support1 ?? (ltp * 0.95);
  const target1 = company.swingSetup?.target1 ?? (ltp * 1.05);
  const target2 = company.swingSetup?.target2 ?? (ltp * 1.10);

  return `🚀 *DSE BULLISH BREAKOUT ALERT*
━━━━━━━━━━━━━━━━━━━━
📈 *Symbol*: #${company.tradingCode}
💰 *LTP*: BDT ${ltp.toFixed(2)} (${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%)
📊 *RVOL*: ${rvol.toFixed(2)}x 20-Day Avg
🎯 *Classification*: ${company.bullishScore?.classification ?? 'Confirmed Bullish'}

🛑 *Stop-Loss*: BDT ${stopLoss.toFixed(2)}
🎯 *Target 1 (+5%)*: BDT ${target1.toFixed(2)}
🎯 *Target 2 (+10%)*: BDT ${target2.toFixed(2)}

🕒 \`${bstTime}\` | Dhaka Stock Exchange (DSE)`;
}
