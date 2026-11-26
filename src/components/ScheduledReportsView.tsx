import React, { useState, useEffect } from 'react';
import {
  Clock,
  Send,
  Calendar,
  CheckCircle,
  AlertCircle,
  Code,
  Copy,
  Check,
  RefreshCw,
  Mail,
  Smartphone,
  ShieldCheck,
  Activity,
  Sliders,
  CheckCircle2,
  XCircle,
  Eye,
  Trash2,
  Radio,
  Sparkles,
} from 'lucide-react';
import { throttledFetchWithBackoff } from '../utils/apiClient.js';

interface NotificationHistoryItem {
  id: string;
  timestampBst: string;
  channel: 'TELEGRAM' | 'EMAIL';
  recipient: string;
  subject: string;
  status: 'DELIVERED' | 'FAILED' | 'SIMULATED';
  details: string;
}

interface SystemHealthData {
  status: string;
  system: string;
  serverUptimeSeconds: number;
  serverTimeBst: string;
  dseDataStatus: {
    marketStatus: string;
    lastSuccessfulFetchBst: string;
    equitiesTrackedCount: number;
    freshnessStatus: string;
    rateLimitCircuitBreaker: string;
  };
  integrations: {
    telegram: { configured: boolean; chatId: string; phoneNumber: string };
    email: { configured: boolean; recipientEmail: string; smtpActive: boolean };
    geminiAi: { configured: boolean; model: string; aiMarketSummaryCached: boolean };
  };
}

export const ScheduledReportsView: React.FC = () => {
  // Telegram State
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('+8801913509446');
  const [isTelegramConfigured, setIsTelegramConfigured] = useState(false);
  const [detectedChats, setDetectedChats] = useState<Array<{ id: string; name: string; username: string }>>([]);

  // Email State
  const [recipientEmail, setRecipientEmail] = useState('shahanul.islam@gmail.com');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [showSmtpAdvanced, setShowSmtpAdvanced] = useState(false);
  const [isSmtpConfigured, setIsSmtpConfigured] = useState(false);
  const [emailPreviewSnippet, setEmailPreviewSnippet] = useState<string | null>(null);

  // General Notification & System State
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [copiedScript, setCopiedScript] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<'telegram' | 'email' | 'history' | 'diagnostics'>('telegram');

  // Trigger Toggles
  const [triggerFirstHour, setTriggerFirstHour] = useState(true);
  const [triggerBreakoutAlerts, setTriggerBreakoutAlerts] = useState(true);
  const [triggerEodSummary, setTriggerEodSummary] = useState(true);
  const [triggerStopLoss, setTriggerStopLoss] = useState(true);

  // History & Health
  const [notificationHistory, setNotificationHistory] = useState<NotificationHistoryItem[]>([]);
  const [systemHealth, setSystemHealth] = useState<SystemHealthData | null>(null);
  const [scheduleLogs, setScheduleLogs] = useState<{
    timestampBst: string;
    status: 'SUCCESS' | 'SKIPPED_HOLIDAY' | 'ERROR';
    details: string;
    stocksCount: number;
    reportSentToTelegram: boolean;
  }[]>([]);

  // Initial Data Fetch using aggregated endpoint with client-side caching & exponential backoff
  const loadAllData = async (forceRefresh = false) => {
    try {
      const overviewData = await throttledFetchWithBackoff<{
        success: boolean;
        telegram?: { isConfigured: boolean; chatId: string; phoneNumber: string };
        email?: { recipientEmail: string; smtpHost: string; smtpPort: number; isSmtpConfigured: boolean };
        history?: NotificationHistoryItem[];
        schedule?: { runsLog: typeof scheduleLogs };
      }>('/api/notifications/overview', {
        cacheTtlMs: 15_000,
        maxRetries: 3,
        initialDelayMs: 1000,
        forceRefresh,
      });

      if (overviewData?.success) {
        if (overviewData.telegram) {
          setIsTelegramConfigured(overviewData.telegram.isConfigured);
          if (overviewData.telegram.chatId) setChatId(overviewData.telegram.chatId);
          if (overviewData.telegram.phoneNumber) setPhoneNumber(overviewData.telegram.phoneNumber);
        }
        if (overviewData.email) {
          if (overviewData.email.recipientEmail) setRecipientEmail(overviewData.email.recipientEmail);
          if (overviewData.email.smtpHost) setSmtpHost(overviewData.email.smtpHost);
          if (overviewData.email.smtpPort) setSmtpPort(overviewData.email.smtpPort);
          setIsSmtpConfigured(overviewData.email.isSmtpConfigured);
        }
        if (overviewData.history) {
          setNotificationHistory(overviewData.history);
        }
        if (overviewData.schedule?.runsLog) {
          setScheduleLogs(overviewData.schedule.runsLog);
        }
      }

      // Fetch health telemetry with 15s cache
      const healthData = await throttledFetchWithBackoff<SystemHealthData>('/api/health', {
        cacheTtlMs: 15_000,
        maxRetries: 2,
        initialDelayMs: 800,
        forceRefresh,
      });
      if (healthData) {
        setSystemHealth(healthData);
      }
    } catch (err) {
      console.warn('Error loading notification telemetry:', err);
    }
  };

  useEffect(() => {
    loadAllData();
    const interval = setInterval(loadAllData, 30000);
    return () => clearInterval(interval);
  }, []);

  // Telegram Actions
  const handleSaveTelegram = async () => {
    setIsLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/telegram/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken, chatId, phoneNumber, enabled: true }),
      });
      const data = await res.json();
      setIsSuccess(data.success);
      setStatusMessage(data.message);
      await loadAllData();
    } catch (err) {
      setIsSuccess(false);
      setStatusMessage('Failed to save Telegram settings.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDetectChatId = async () => {
    setIsLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/telegram/detect-chat-id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken }),
      });
      const data = await res.json();
      setIsSuccess(data.success);
      setStatusMessage(data.message);
      if (data.detectedChats && data.detectedChats.length > 0) {
        setDetectedChats(data.detectedChats);
        setChatId(data.selectedChatId || data.detectedChats[0].id);
      }
    } catch (err) {
      setIsSuccess(false);
      setStatusMessage('Failed to auto-detect Telegram chat ID.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestTelegram = async () => {
    setIsLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/telegram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken, chatId, phoneNumber }),
      });
      const data = await res.json();
      setIsSuccess(data.success);
      setStatusMessage(data.message);
      await loadAllData();
    } catch (err: unknown) {
      setIsSuccess(false);
      setStatusMessage(err instanceof Error ? err.message : 'Failed to reach Telegram endpoint.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendTelegramReport = async () => {
    setIsLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/telegram/send-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken, chatId }),
      });
      const data = await res.json();
      setIsSuccess(data.success);
      setStatusMessage(data.message);
      await loadAllData();
    } catch (err: unknown) {
      setIsSuccess(false);
      setStatusMessage(err instanceof Error ? err.message : 'Error sending report.');
    } finally {
      setIsLoading(false);
    }
  };

  // Email Actions
  const handleSaveEmail = async () => {
    setIsLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/email/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientEmail, smtpHost, smtpPort, smtpUser, smtpPass, enabled: true }),
      });
      const data = await res.json();
      setIsSuccess(data.success);
      setStatusMessage(data.message);
      await loadAllData();
    } catch (err) {
      setIsSuccess(false);
      setStatusMessage('Failed to save email configuration.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestEmail = async () => {
    setIsLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/email/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientEmail }),
      });
      const data = await res.json();
      setIsSuccess(data.success);
      setStatusMessage(data.message);
      await loadAllData();
    } catch (err: unknown) {
      setIsSuccess(false);
      setStatusMessage(err instanceof Error ? err.message : 'Failed to dispatch test email.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendEmailReport = async () => {
    setIsLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/email/send-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientEmail }),
      });
      const data = await res.json();
      setIsSuccess(data.success);
      setStatusMessage(data.message);
      if (data.preview?.htmlPreviewSnippet) {
        setEmailPreviewSnippet(data.preview.htmlPreviewSnippet);
      }
      await loadAllData();
    } catch (err: unknown) {
      setIsSuccess(false);
      setStatusMessage(err instanceof Error ? err.message : 'Error sending email report.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      await fetch('/api/notifications/clear-history', { method: 'POST' });
      await loadAllData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleManualRun = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/schedule/run', { method: 'POST' });
      const data = await res.json();
      setIsSuccess(data.status === 'SUCCESS');
      setStatusMessage(data.message);
      await loadAllData();
    } catch (err) {
      setIsSuccess(false);
      setStatusMessage('Failed to trigger 11:00 AM cycle.');
    } finally {
      setIsLoading(false);
    }
  };

  const appsScriptCode = `// Google Apps Script Trigger for DSE Smart Analyst AI
// Runs daily at 11:00 AM Bangladesh Standard Time (Asia/Dhaka)

function runDseDailyAnalysis() {
  var targetAppUrl = "${typeof window !== 'undefined' ? window.location.origin : 'https://ais-dev-quj7ji6bsleyqwrvojddvo-263231143343.asia-southeast1.run.app'}/api/schedule/run";
  
  var now = new Date();
  var dayOfWeek = now.getDay(); // 0 = Sun, 5 = Fri, 6 = Sat
  
  // Skip weekend in Bangladesh (Friday and Saturday)
  if (dayOfWeek === 5 || dayOfWeek === 6) {
    Logger.log("Friday/Saturday DSE trading holiday. Skipped.");
    return;
  }
  
  var options = {
    method: "post",
    contentType: "application/json",
    muteHttpExceptions: true
  };
  
  var response = UrlFetchApp.fetch(targetAppUrl, options);
  Logger.log("DSE Analysis Response: " + response.getContentText());
}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(appsScriptCode);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Top Automated Scheduling Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center font-bold">
                <Calendar className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-white">
                Daily Scheduled Automation & Multichannel Notifications
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
              Real-time monitoring and scheduled reporting for the <strong>Dhaka Stock Exchange (DSE)</strong>. Primary execution cycle fires at <strong>11:00 AM BST</strong> (1 hour into continuous trading), filtering by high relative volume, positive Net R:R, and stop-loss boundaries.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleManualRun}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold shadow transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Trigger 11:00 AM Cycle Now</span>
            </button>
          </div>
        </div>

        {/* Schedule Highlights Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-800 text-xs font-mono">
          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80">
            <span className="text-[10px] text-slate-500 uppercase font-sans block">Trigger Window</span>
            <strong className="text-cyan-300">11:00 AM BST</strong>
          </div>
          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80">
            <span className="text-[10px] text-slate-500 uppercase font-sans block">Trading Days</span>
            <strong className="text-white">Sunday – Thursday</strong>
          </div>
          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80">
            <span className="text-[10px] text-slate-500 uppercase font-sans block">Continuous Session</span>
            <strong className="text-slate-300">10:00 AM – 2:30 PM</strong>
          </div>
          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80">
            <span className="text-[10px] text-slate-500 uppercase font-sans block">Official Timezone</span>
            <strong className="text-emerald-400">Asia/Dhaka (GMT+6)</strong>
          </div>
        </div>

        {/* Status Alert Banner */}
        {statusMessage && (
          <div className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            isSuccess ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800' : 'bg-rose-950/60 text-rose-300 border-rose-800'
          }`}>
            <div className="flex items-center gap-2">
              {isSuccess ? <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" /> : <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />}
              <span>{statusMessage}</span>
            </div>
            <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-white text-xs">
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveSection('telegram')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeSection === 'telegram'
              ? 'bg-blue-600 text-white shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Telegram Integration (+8801913509446)</span>
        </button>

        <button
          onClick={() => setActiveSection('email')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeSection === 'email'
              ? 'bg-cyan-600 text-white shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Email Delivery (shahanul.islam@gmail.com)</span>
        </button>

        <button
          onClick={() => setActiveSection('history')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeSection === 'history'
              ? 'bg-slate-700 text-white shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Dispatch History ({notificationHistory.length})</span>
        </button>

        <button
          onClick={() => setActiveSection('diagnostics')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeSection === 'diagnostics'
              ? 'bg-emerald-700 text-white shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>System Health & Diagnostics</span>
        </button>
      </div>

      {/* SECTION 1: TELEGRAM BOT INTEGRATION */}
      {activeSection === 'telegram' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-semibold text-white">Telegram Bot API Configuration</h3>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                isTelegramConfigured ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-amber-950 text-amber-300 border border-amber-800'
              }`}>
                {isTelegramConfigured ? 'CONNECTED' : 'REQUIRES BOT TOKEN & CHAT ID'}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              {/* Phone / Account Identification */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-mono block">Registered Phone / Trader Handle</span>
                  <strong className="text-cyan-300 font-mono text-sm">{phoneNumber}</strong>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-500 block">Telegram Protocol</span>
                  <span className="text-emerald-400 font-mono text-xs">Bot API v7.0</span>
                </div>
              </div>

              {/* Telegram Bot Token Input */}
              <div>
                <label className="text-slate-300 font-medium block mb-1">
                  Telegram Bot Token (from @BotFather)
                </label>
                <input
                  type="password"
                  placeholder="e.g. 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Create a bot in 30 seconds via Telegram: message <strong>@BotFather</strong>, send <code>/newbot</code>, and paste the API token here.
                </p>
              </div>

              {/* Chat ID / Channel Input + Auto-detect */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-300 font-medium">
                    Chat ID or Channel ID
                  </label>
                  <button
                    onClick={handleDetectChatId}
                    disabled={isLoading}
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 underline font-mono flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Auto-Detect Chat ID from /start</span>
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="e.g. 123456789 or @dse_analyst_signals"
                  value={chatId}
                  onChange={(e) => setChatId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                />
                {detectedChats.length > 0 && (
                  <div className="mt-2 p-2 bg-slate-950 rounded-lg border border-cyan-800 text-[11px] text-slate-300 space-y-1">
                    <span className="text-cyan-400 font-semibold block">Detected Chat Channels:</span>
                    {detectedChats.map((dc) => (
                      <button
                        key={dc.id}
                        onClick={() => setChatId(dc.id)}
                        className="block w-full text-left px-2 py-1 hover:bg-slate-800 rounded font-mono text-xs"
                      >
                        • <strong>{dc.name}</strong> ({dc.username || dc.id}) — ID: <span className="text-cyan-300">{dc.id}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800">
                <button
                  onClick={handleSaveTelegram}
                  disabled={isLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium border border-slate-700 transition text-xs"
                >
                  Save Telegram Credentials
                </button>
                <button
                  onClick={handleTestTelegram}
                  disabled={isLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-600 text-white font-medium shadow transition text-xs"
                >
                  Send Test Verification Message
                </button>
                <button
                  onClick={handleSendTelegramReport}
                  disabled={isLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-semibold shadow transition text-xs"
                >
                  Dispatch Daily Report Now
                </button>
              </div>
            </div>
          </div>

          {/* Quick Setup Instructions & Verification Checklist */}
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Telegram Fast Connection Guide
            </h4>
            <ol className="space-y-3 text-xs text-slate-300 list-decimal list-inside leading-relaxed">
              <li>
                Open Telegram app on phone <strong className="text-cyan-300">{phoneNumber}</strong>.
              </li>
              <li>
                Search for <strong>@BotFather</strong> and send <code>/newbot</code>.
              </li>
              <li>
                Give your bot a name and username (e.g. <code>MyDseAlertBot</code>). Copy the HTTP API Token.
              </li>
              <li>
                Search your new bot username on Telegram and click <strong>Start</strong> (or send <code>/start</code>).
              </li>
              <li>
                Paste your token on the left and click <strong>Auto-Detect Chat ID from /start</strong>!
              </li>
            </ol>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs space-y-1.5">
              <span className="font-semibold text-slate-200 block">Automated Message Triggers</span>
              <div className="space-y-1 text-slate-400 text-[11px]">
                <div>• <strong>11:00 AM BST:</strong> Top 3–5 qualified swing picks (R:R &gt; 1.5x)</div>
                <div>• <strong>Continuous:</strong> 30-session peak volume breakouts + RVOL &gt; 2.0x</div>
                <div>• <strong>2:30 PM BST:</strong> Official DSE market closing dossier</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: EMAIL DELIVERY */}
      {activeSection === 'email' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-white">Email Notification Delivery</h3>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                {isSmtpConfigured ? 'LIVE SMTP SERVER' : 'VERIFIED SANDBOX PREVIEW'}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              {/* Recipient Email Input */}
              <div>
                <label className="text-slate-300 font-medium block mb-1">
                  Recipient Email Address
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Configured primary delivery target for <strong>{recipientEmail}</strong>.
                </span>
              </div>

              {/* Optional Custom SMTP Accordion */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowSmtpAdvanced(!showSmtpAdvanced)}
                  className="text-xs text-cyan-400 hover:text-cyan-300 font-medium flex items-center gap-1.5"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>{showSmtpAdvanced ? 'Hide Custom SMTP Mail Server Settings' : 'Configure Custom SMTP (Optional)'}</span>
                </button>

                {showSmtpAdvanced && (
                  <div className="mt-3 p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                    <p className="text-[11px] text-slate-400">
                      You can route through your own mail server (e.g. Gmail App Password, Amazon SES, SendGrid, or custom SMTP):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-slate-400 text-[11px] block mb-0.5">SMTP Host</label>
                        <input
                          type="text"
                          placeholder="smtp.gmail.com"
                          value={smtpHost}
                          onChange={(e) => setSmtpHost(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-white font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-slate-400 text-[11px] block mb-0.5">SMTP Port</label>
                        <input
                          type="number"
                          placeholder="587"
                          value={smtpPort}
                          onChange={(e) => setSmtpPort(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-white font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-slate-400 text-[11px] block mb-0.5">SMTP Username / Email</label>
                        <input
                          type="text"
                          placeholder="user@gmail.com"
                          value={smtpUser}
                          onChange={(e) => setSmtpUser(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-white font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-slate-400 text-[11px] block mb-0.5">SMTP App Password</label>
                        <input
                          type="password"
                          placeholder="••••••••••••••••"
                          value={smtpPass}
                          onChange={(e) => setSmtpPass(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-white font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800">
                <button
                  onClick={handleSaveEmail}
                  disabled={isLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium border border-slate-700 transition text-xs"
                >
                  Save Email Settings
                </button>
                <button
                  onClick={handleTestEmail}
                  disabled={isLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white font-medium shadow transition text-xs"
                >
                  Send Test Email to {recipientEmail}
                </button>
                <button
                  onClick={handleSendEmailReport}
                  disabled={isLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold shadow transition text-xs"
                >
                  Dispatch Daily HTML Report Now
                </button>
              </div>
            </div>
          </div>

          {/* Email Preview & Features Card */}
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-cyan-400" />
              Responsive HTML Briefing Architecture
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              Every dispatched email features a high-density tabular breakdown engineered for desktop and mobile reading:
            </p>
            <ul className="space-y-2 text-xs text-slate-400">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Market Overview Bar:</strong> DSEX Index, Daily Change %, Advances / Declines, and Turnover (Cr).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Top Swing Setups Table:</strong> Ticker, verified LTP, Entry Zone, Stop-Loss, Target 1 (+5%), Target 2 (+10%), and Net R:R.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Capital Risk Safeguard:</strong> Explicit stop-loss discipline and DSE volatility disclaimers.</span>
              </li>
            </ul>

            {emailPreviewSnippet && (
              <div className="mt-3 p-3 bg-slate-950 rounded-xl border border-cyan-800 text-[11px] font-mono text-cyan-300 overflow-x-auto">
                <span className="text-slate-500 block mb-1 font-sans">Latest Rendered Snippet:</span>
                <code>{emailPreviewSnippet}</code>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: DISPATCH HISTORY */}
      {activeSection === 'history' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-white">Multichannel Notification Delivery Log</h3>
            </div>
            <button
              onClick={handleClearHistory}
              className="text-xs text-slate-400 hover:text-rose-400 flex items-center gap-1 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[11px] uppercase tracking-wider font-mono">
                  <th className="py-2.5 px-3">Timestamp (BST)</th>
                  <th className="py-2.5 px-3">Channel</th>
                  <th className="py-2.5 px-3">Recipient</th>
                  <th className="py-2.5 px-3">Subject / Trigger</th>
                  <th className="py-2.5 px-3">Delivery Status</th>
                  <th className="py-2.5 px-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-xs">
                {notificationHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No notifications dispatched in this session yet.
                    </td>
                  </tr>
                ) : (
                  notificationHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-2.5 px-3 text-slate-300">{item.timestampBst}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.channel === 'TELEGRAM' ? 'bg-blue-950 text-blue-300 border border-blue-800' : 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                        }`}>
                          {item.channel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-white font-sans">{item.recipient}</td>
                      <td className="py-2.5 px-3 text-slate-300 font-sans">{item.subject}</td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.status === 'DELIVERED'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                            : item.status === 'SIMULATED'
                            ? 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                            : 'bg-rose-950 text-rose-300 border border-rose-800'
                        }`}>
                          {item.status === 'DELIVERED' && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                          {item.status === 'SIMULATED' && <Radio className="w-3 h-3 text-cyan-400" />}
                          {item.status === 'FAILED' && <XCircle className="w-3 h-3 text-rose-400" />}
                          <span>{item.status}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-400 font-sans text-[11px]">{item.details}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 4: SYSTEM HEALTH & DIAGNOSTICS */}
      {activeSection === 'diagnostics' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-white">System Diagnostics & Rate-Limit Circuit Breaker</h3>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                {systemHealth?.status ?? 'HEALTHY'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-mono">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-500 font-sans uppercase block">Backend Server Uptime</span>
                <strong className="text-white text-sm">
                  {systemHealth ? `${Math.floor(systemHealth.serverUptimeSeconds / 60)} min ${systemHealth.serverUptimeSeconds % 60}s` : 'Active'}
                </strong>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-500 font-sans uppercase block">DSE Feed Freshness</span>
                <strong className="text-cyan-300 text-sm">
                  {systemHealth?.dseDataStatus?.freshnessStatus ?? 'END_OF_DAY'}
                </strong>
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  Status: {systemHealth?.dseDataStatus?.marketStatus ?? 'CLOSED'}
                </span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-500 font-sans uppercase block">Rate-Limit Circuit Breaker</span>
                <strong className={systemHealth?.dseDataStatus?.rateLimitCircuitBreaker === 'CLEAR' ? 'text-emerald-400 text-sm' : 'text-amber-400 text-sm'}>
                  {systemHealth?.dseDataStatus?.rateLimitCircuitBreaker ?? 'CLEAR'}
                </strong>
                <span className="text-[10px] text-slate-500 block mt-0.5">Upstream 429 Shield Active</span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-500 font-sans uppercase block">AI Model & Summary Cache</span>
                <strong className="text-teal-300 text-sm">gemini-3.8-flash</strong>
                <span className="text-[10px] text-slate-500 block mt-0.5">30m Mutex Cache Enabled</span>
              </div>
            </div>
          </div>

          {/* Free Cloud Scheduler / Google Apps Script Setup Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Code className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-white">Google Apps Script Adapter (Zero-Cost Daily 11:00 AM Cron)</h3>
              </div>
              <button
                onClick={copyToClipboard}
                className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 font-medium"
              >
                {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedScript ? 'Copied to Clipboard!' : 'Copy Apps Script'}</span>
              </button>
            </div>
            <p className="text-xs text-slate-300">
              Run automatically without requiring paid cloud cron services. Paste this snippet into <strong>script.google.com</strong> and create a time-driven trigger for 11:00 AM daily:
            </p>
            <pre className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] text-cyan-300 font-mono overflow-x-auto">
              <code>{appsScriptCode}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
