import React from 'react';
import {
  TrendingUp,
  RefreshCw,
  Upload,
  Download,
  Calendar,
  Settings as SettingsIcon,
  Moon,
  Sun,
  Send,
  LogIn,
  LogOut,
  User as UserIcon,
  Clock,
  Crown,
  Sparkles,
  UserCheck,
  Globe,
} from 'lucide-react';
import { MarketOverviewData } from '../types/dse.js';
import { UserProfile } from '../types/auth.js';
import { useLanguage } from '../context/LanguageContext.js';

interface HeaderProps {
  overview: MarketOverviewData;
  user: UserProfile | null;
  onOpenAuth: () => void;
  onLogOut: () => void;
  onSyncLive: () => void;
  onOpenUpload: () => void;
  onRunScheduledCycle: () => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onOpenSettings: () => void;
  onOpenTelegram: () => void;
  onOpenSchedule: () => void;
  onOpenPayment?: () => void;
  onOpenApprovals?: () => void;
  onLoginAsOwner?: () => void;
  isOwner?: boolean;
  nextUpdateSec?: number;
  marketStatusIndicator?: string;
  isAutoUpdatePaused?: boolean;
  onToggleAutoUpdate?: () => void;
  isSyncing: boolean;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
}

export const Header: React.FC<HeaderProps> = ({
  overview,
  user,
  onOpenAuth,
  onLogOut,
  onSyncLive,
  onOpenUpload,
  onRunScheduledCycle,
  onExportExcel,
  onExportCsv,
  onOpenSettings,
  onOpenTelegram,
  onOpenSchedule,
  onOpenPayment,
  onOpenApprovals,
  onLoginAsOwner,
  isOwner = false,
  nextUpdateSec = 60,
  marketStatusIndicator = 'LIVE',
  isAutoUpdatePaused = false,
  onToggleAutoUpdate,
  isSyncing,
  darkMode,
  setDarkMode,
}) => {
  const { language, toggleLanguage, t } = useLanguage();
  const isPositive = overview.dsexChange >= 0;

  // Get user initials for avatar
  const getInitials = (name: string): string => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase() || 'US';
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'LIVE DATA':
      case 'LIVE':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold uppercase text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
            LIVE DATA
          </span>
        );
      case 'DELAYED DATA':
      case 'DELAYED':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold uppercase text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
            DELAYED DATA
          </span>
        );
      case 'RATE LIMIT REACHED':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold uppercase text-[10px] bg-rose-950 text-rose-300 border border-rose-700/80 flex items-center gap-1.5 animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
            RATE LIMIT REACHED
          </span>
        );
      case 'DATA PROVIDER UNAVAILABLE':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold uppercase text-[10px] bg-orange-950 text-orange-300 border border-orange-700/80 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
            DATA PROVIDER UNAVAILABLE
          </span>
        );
      case 'LAST SUCCESSFUL UPDATE':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold uppercase text-[10px] bg-indigo-950 text-indigo-300 border border-indigo-700/80 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
            LAST SUCCESSFUL UPDATE
          </span>
        );
      case 'LAST TRADING SESSION':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold uppercase text-[10px] bg-cyan-950 text-cyan-300 border border-cyan-800 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
            LAST TRADING SESSION
          </span>
        );
      case 'MARKET CLOSED':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold uppercase text-[10px] bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
            MARKET CLOSED
          </span>
        );
      case 'STALE':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold uppercase text-[10px] bg-amber-950 text-amber-300 border border-amber-700 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
            STALE DATA
          </span>
        );
      case 'DATA UNAVAILABLE':
      default:
        return (
          <span className="px-2.5 py-0.5 rounded font-bold uppercase text-[10px] bg-rose-950 text-rose-300 border border-rose-800 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
            DATA UNAVAILABLE
          </span>
        );
    }
  };

  return (
    <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur sticky top-0 z-40">
      {/* Top Ticker and Status Bar */}
      <div className="px-4 py-2 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between text-xs gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-slate-300">
          <div className="flex items-center gap-1.5 font-semibold">
            <span className="text-slate-400">BST:</span>
            <span className="text-white font-mono">{overview.dataTimestampBst}</span>
          </div>
          {overview.marketDate && (
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Data for:</span>
              <span className="text-white font-mono">{overview.marketDate}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Status:</span>
            {getStatusBadge(marketStatusIndicator || overview.marketStatus)}
          </div>

          {/* Module 1 Visible 60-Second Countdown */}
          <div className="flex items-center gap-1.5 bg-slate-950 px-2 py-0.5 rounded-md border border-slate-800">
            <span className="text-slate-400 text-[11px]">Next auto-update in:</span>
            <span className="font-mono font-bold text-cyan-400 text-xs w-6 text-center">
              {isAutoUpdatePaused ? '||' : `${nextUpdateSec}s`}
            </span>
            {onToggleAutoUpdate && (
              <button
                type="button"
                onClick={onToggleAutoUpdate}
                title={isAutoUpdatePaused ? 'Resume auto-polling' : 'Pause auto-polling'}
                className="text-[10px] text-slate-400 hover:text-white ml-0.5"
              >
                {isAutoUpdatePaused ? '▶' : '⏸'}
              </button>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            <span className="text-slate-400">Feed:</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono text-[10px]">
              DSE Live & EOD Archive
            </span>
          </div>
        </div>

        {/* Index Flash */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs min-w-0">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-slate-400 font-sans">DSEX:</span>
            {overview.indicesAvailable === false ? (
              <strong className="text-slate-400" title="DSEX is not available from DSE right now">N/A</strong>
            ) : (
              <>
                <strong className="text-white">{overview.dsex.toFixed(2)}</strong>
                <span className={isPositive ? 'text-emerald-400' : 'text-rose-400'}>
                  {isPositive ? '+' : ''}
                  {overview.dsexChange} ({isPositive ? '+' : ''}
                  {overview.dsexChangePct}%)
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-slate-400 whitespace-nowrap">
            <span className="font-sans">Turnover:</span>
            <strong className="text-cyan-300">
              {overview.totalsSource === 'UNAVAILABLE'
                ? 'N/A'
                : `BDT ${overview.totalTurnoverMn.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mn`}
            </strong>
          </div>
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="text-emerald-400 font-sans">▲ {overview.advancing}</span>
            <span className="text-rose-400 font-sans">▼ {overview.declining}</span>
            <span className="text-slate-400 font-sans">■ {overview.unchanged}</span>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="relative group shrink-0">
            <div className="absolute -inset-0.5 bg-gradient-to-r from-cyan-500 to-emerald-400 rounded-xl blur-xs opacity-75 group-hover:opacity-100 transition duration-300"></div>
            <img
              src="/assets/aistudio/Gemini_Generated_Image_zdy8fizdy8fizdy8_5237aa74.jfif"
              alt="ARINA Stock AI Analysis Logo"
              className="relative w-10 h-10 rounded-xl object-cover border border-cyan-400/50 shadow-md"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-white tracking-wider font-sans leading-none">
                {t('arinaBrand', 'ARINA')}
              </h1>
              <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                PRO AI
              </span>
            </div>
            <p className="text-[10px] font-bold text-slate-200 uppercase tracking-widest mt-0.5">
              {t('arinaSubtitle', 'STOCK AI ANALYSIS')}
            </p>
          </div>
        </div>

        {/* Action Buttons & Auth Profile */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onSyncLive}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition disabled:opacity-50"
            title="Attempt live sync with official DSE portal"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-cyan-400' : ''}`} />
            <span className="hidden sm:inline">Sync DSE Feed</span>
          </button>

          <button
            onClick={onOpenUpload}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 text-xs font-medium transition"
            title="Import manual DSE CSV or XLSX dataset"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Import CSV</span>
          </button>

          <button
            onClick={onRunScheduledCycle}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-800 text-xs font-medium transition"
            title="Run simulated 11:00 AM BST First-Hour analysis cycle"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Run 11 AM Cycle</span>
          </button>

          <button
            onClick={onExportExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium shadow transition"
            title="Download complete multi-sheet Excel report (.xlsx)"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Export Excel</span>
          </button>

          <button
            onClick={onOpenTelegram}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-900/60 hover:bg-blue-800 text-blue-200 border border-blue-700 text-xs font-medium transition"
            title="Configure Telegram bot & Email notifications"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Alerts & Bots</span>
          </button>

          <button
            onClick={onOpenSchedule}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-850 hover:bg-slate-750 text-cyan-300 border border-cyan-800/60 text-xs font-medium transition"
            title="Configure DSE trading schedule, sessions and polling frequency"
          >
            <Clock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Schedule</span>
          </button>

          <button
            onClick={onOpenSettings}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            title="Risk, position sizing and adapter settings"
          >
            <SettingsIcon className="w-4 h-4" />
          </button>

          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            title="Toggle Theme"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Bilingual Language Switcher (EN | বাং) */}
          <button
            type="button"
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-cyan-800/60 hover:border-cyan-500/80 text-xs font-semibold shadow-xs transition"
            title={language === 'en' ? 'বাংলা ভাষায় পরিবর্তন করুন (Switch to Bangla)' : 'Switch to English (ইংরেজি করুন)'}
          >
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-mono text-[11px] font-bold tracking-wide">
              {language === 'en' ? 'EN | বাং' : 'বাং | EN'}
            </span>
          </button>

          {onOpenPayment && (
            <button
              onClick={onOpenPayment}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs shadow-md transition"
              title="Upgrade Membership (bKash / Bank Card / Nagad / Rocket)"
            >
              <Crown className="w-3.5 h-3.5 fill-slate-950" />
              <span className="hidden md:inline">Pricing & Plans</span>
              <span className="md:hidden">Plans</span>
            </button>
          )}

          {isOwner && onOpenApprovals && (
            <button
              onClick={onOpenApprovals}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-md border border-purple-400/40 transition"
              title="Owner Subscription Approval Desk (Verify bKash / Card payments & approve subscriptions)"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Approval Desk</span>
              <span className="md:hidden">Approvals</span>
            </button>
          )}

          <div className="h-6 w-px bg-slate-800 mx-1 hidden sm:block"></div>

          {/* USER AUTHENTICATION / PROFILE BAR */}
          {user ? (
            <div className="flex items-center gap-2 pl-1 bg-slate-900/90 border border-slate-800 rounded-xl p-1 shadow-sm">
              <div
                className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-600 to-emerald-400 flex items-center justify-center text-slate-950 font-mono font-bold text-xs shadow-sm"
                title={`${user.name} (${user.email})`}
              >
                {getInitials(user.name)}
              </div>

              <div className="hidden sm:flex flex-col text-left pr-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-white leading-tight truncate max-w-[90px]">
                    {user.name}
                  </span>
                  {isOwner ? (
                    <span className="px-1.5 py-0.2 rounded text-[8px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-0.5">
                      <Sparkles className="w-2.5 h-2.5 text-purple-300 fill-purple-300" />
                      <span>OWNER VIP</span>
                    </span>
                  ) : (user.membershipTier === 'PRO' || user.membership?.tier === 'PRO') ? (
                    <span className="px-1.5 py-0.2 rounded text-[8px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-0.5">
                      <Crown className="w-2.5 h-2.5 fill-amber-300" />
                      <span>PRO</span>
                    </span>
                  ) : (user.membershipTier === 'INSTITUTIONAL' || user.membership?.tier === 'INSTITUTIONAL') ? (
                    <span className="px-1.5 py-0.2 rounded text-[8px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/40">
                      INST
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.2 rounded text-[8px] font-bold bg-slate-800 text-amber-300/90 border border-amber-800/40">
                      FREE
                    </span>
                  )}
                </div>
                <span className="text-[9px] text-cyan-400 font-mono leading-tight truncate max-w-[110px]" title={user.email}>
                  {user.email}
                </span>
              </div>

              <button
                onClick={onLogOut}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-950 hover:text-rose-300 text-slate-400 hover:border-rose-800 text-[11px] font-medium border border-slate-700 transition"
                title="Log Out of Terminal"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {onLoginAsOwner && (
                <button
                  type="button"
                  onClick={onLoginAsOwner}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-md border border-purple-400/30 transition transform hover:-translate-y-0.5"
                  title="Owner VIP 1-Click Access"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300 animate-pulse" />
                  <span className="hidden sm:inline">Owner Access</span>
                  <span className="sm:hidden">Owner VIP</span>
                </button>
              )}

              <button
                onClick={onOpenAuth}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 text-slate-950 font-bold text-xs shadow-md transition"
                title="Sign in or register for authenticated market terminal access"
              >
                <LogIn className="w-3.5 h-3.5 stroke-[2.5]" />
                <span className="hidden sm:inline">Sign In / Register</span>
                <span className="sm:hidden">Sign In</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
