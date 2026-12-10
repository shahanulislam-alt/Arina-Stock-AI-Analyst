import { adminFetch, lockAdminApi, adminSessionActive } from './utils/adminApi.js';
import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Layers,
  Search,
  LineChart,
  FileSpreadsheet,
  Award,
  Target,
  Zap,
  History,
  Calendar,
  CheckCircle2,
  AlertCircle,
  X,
  TrendingUp,
  Bell,
  Sparkles,
} from 'lucide-react';
import { Header } from './components/Header.js';
import { MarketOverviewView } from './components/MarketOverviewView.js';
import { CompanyScannerView } from './components/CompanyScannerView.js';
import { BullishStockScannerView } from './components/BullishStockScannerView.js';
import { RsiMacdBullishScannerView } from './components/RsiMacdBullishScannerView.js';
import { Ds30NettingView } from './components/Ds30NettingView.js';
import { MasterBullishScannerView } from './components/MasterBullishScannerView.js';
import { Sbm10View } from './components/Sbm10View.js';
import { MacdSignalsView } from './components/MacdSignalsView.js';
import { MacdAlertToasts, useMacdAlerts } from './components/MacdAlerts.js';
import { AiPriceProfitNotificationsView } from './components/AiPriceProfitNotificationsView.js';
import { PotentialBullishCandidateView } from './components/PotentialBullishCandidateView.js';
import { TechnicalAnalysisView } from './components/TechnicalAnalysisView.js';
import { FundamentalAnalysisView } from './components/FundamentalAnalysisView.js';
import { BullishSignalView } from './components/BullishSignalView.js';
import { SwingTradingView } from './components/SwingTradingView.js';
import { IntradayTradingView } from './components/IntradayTradingView.js';
import { BacktestingView } from './components/BacktestingView.js';
import { ScheduledReportsView } from './components/ScheduledReportsView.js';
import { TopVolumeOrderBookView } from './components/TopVolumeOrderBookView.js';
import { VsaSyndicateTrackerView } from './components/VsaSyndicateTrackerView.js';
import { MarketLeaderboard } from './components/MarketLeaderboard.js';
import { AuthModal } from './components/AuthModal.js';
import { DataImportModal } from './components/DataImportModal.js';
import { AiAnalysisModal } from './components/AiAnalysisModal.js';
import { SettingsModal } from './components/SettingsModal.js';
import { DseCompanyData, MarketOverviewData } from './types/dse.js';
import { UserProfile } from './types/auth.js';
import { getCurrentUser, clearCurrentUser, saveCurrentUser } from './utils/authStorage.js';
import { buildMarketOverview, buildSeedDatabase } from './data/dseSeedData.js';
import { ShieldAlert } from 'lucide-react';

import { TradingScheduleModal } from './components/TradingScheduleModal.js';
import { LongTermInvestmentView } from './components/LongTermInvestmentView.js';
import { CandlestickTerminalView } from './components/CandlestickTerminalView.js';
import { SubscriptionLockView } from './components/SubscriptionLockView.js';
import { PaymentSubscriptionModal } from './components/PaymentSubscriptionModal.js';
import { SubscriptionApprovalPanel } from './components/SubscriptionApprovalPanel.js';
import { PaymentGatewayCheckoutView } from './components/PaymentGatewayCheckoutView.js';
import { DashboardAccountLinks, VerticalSidebarNav } from './components/VerticalSidebarNav.js';
import { PredictiveSwingAnalyzerView } from './components/PredictiveSwingAnalyzerView.js';
import { NextDayOlhcAnalyzerView } from './components/NextDayOlhcAnalyzerView.js';
import { MarketStatusIndicator } from './types/dse.js';
import { throttledFetchWithBackoff } from './utils/apiClient.js';
import { BarChart2, UserCheck, CreditCard, Mail, Phone } from 'lucide-react';
import { isOwnerEmail } from './utils/authStorage.js';
import { useLanguage } from './context/LanguageContext.js';

type TabType =
  | 'overview'
  | 'candlestick'
  | 'ai-breakout-predictor'
  | 'olhc-predictor'
  | 'long-term'
  | 'approvals'
  | 'payment'
  | 'orderbook'
  | 'ds30-netting'
  | 'vsa-tracker'
  | 'scanner'
  | 'bullish-scanner'
  | 'rsi-macd-scanner'
  | 'master-bullish'
  | 'sbm-10'
  | 'macd-signals'
  | 'potential-bullish-candidate'
  | 'ai-notifications'
  | 'technical'
  | 'fundamental'
  | 'bullish'
  | 'swing'
  | 'intraday'
  | 'backtest'
  | 'schedule';


/** Header badge derived from real overview fields (used when no SSE stream is available, e.g. on Cloudflare). */
function indicatorFromOverview(o: MarketOverviewData): MarketStatusIndicator {
  if (o.freshnessStatus === 'STALE') return 'STALE';
  if (o.freshnessStatus === 'LIVE') return 'LIVE DATA';
  return o.marketStatus === 'OPEN' ? 'LIVE DATA' : 'LAST TRADING SESSION';
}

export default function App() {
  const { t, language } = useLanguage();
  // Primary App State
  const [companies, setCompanies] = useState<DseCompanyData[]>(() => buildSeedDatabase());
  // MACD buy/sell alerts run here so they arrive whichever tab is open.
  const [overview, setOverview] = useState<MarketOverviewData>(() => buildMarketOverview(buildSeedDatabase()));
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [selectedStockCode, setSelectedStockCode] = useState<string>('SQURPHARMA');

  // User Authentication State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => getCurrentUser());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  useEffect(()=>{
    if(!currentUser||!isOwnerEmail(currentUser.email))return;
    let active=true;
    const verify=async()=>{if(!await adminSessionActive(currentUser.email)&&active){clearCurrentUser();setCurrentUser(null);setIsAuthModalOpen(true);}};
    void verify();
    const timer=setInterval(verify,60000);
    return ()=>{active=false;clearInterval(timer);};
  },[currentUser?.email]);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);

  // Loading & Sync states
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isInitialFeedLoading, setIsInitialFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const macdAlerts = useMacdAlerts(companies, {isLoading:isInitialFeedLoading || isSyncing, feedError:feedError ?? overview.feedError ?? null, marketDate:overview.marketDate ?? null});
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  // Module 1: Live Updates & Countdown State
  const [nextUpdateSec, setNextUpdateSec] = useState<number>(60);
  const [marketStatusIndicator, setMarketStatusIndicator] = useState<string>('DATA UNAVAILABLE');
  const [isAutoUpdatePaused, setIsAutoUpdatePaused] = useState<boolean>(false);
  // A ref lets the one-time polling/SSE effect honor the latest pause state without reconnecting.
  const autoUpdatePausedRef = useRef(isAutoUpdatePaused);
  useEffect(() => { autoUpdatePausedRef.current = isAutoUpdatePaused; }, [isAutoUpdatePaused]);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState<boolean>(false);

  // Modals
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [aiModalCode, setAiModalCode] = useState<string | null>(null);

  // Settings State
  const [capital, setCapital] = useState<number>(200_000);
  const [riskPct, setRiskPct] = useState<number>(2.0);
  const [feeRatePct, setFeeRatePct] = useState<number>(0.4);

  // Module 1: Connect to Real-Time Server-Sent Events (SSE) & initial fetch
  useEffect(() => {
    // Initial fetch using throttled client with 45s cache & exponential backoff
    throttledFetchWithBackoff<{ success: boolean; companies: DseCompanyData[]; overview: MarketOverviewData }>('/api/dse/data', {
      cacheTtlMs: 45_000,
      clientPriority: 'high',
      maxRetries: 3,
      initialDelayMs: 1000,
    })
      .then(async (data) => {
        if (data && data.success && data.companies && data.overview) {
          setCompanies(data.companies);
          setOverview(data.overview);
          setFeedError(data.overview.feedError ?? null);
          setMarketStatusIndicator(indicatorFromOverview(data.overview));
          if (data.companies[0]) {
            setSelectedStockCode(data.companies[0].tradingCode);
          }
        }
        return data;
      })
      .then(async (data) => {
        // Seed has ~65 names. Official feed has ~600. Pull it via our API proxy.
        if (!data?.companies || data.companies.length < 100) {
          try {
            const res = await fetch('/api/dse/sync-live', { method: 'POST' });
            const official = await res.json();
            if (official?.success && official.companies?.length >= 100) {
              setCompanies(official.companies);
              if (official.overview) { setOverview(official.overview); setFeedError(official.overview.feedError ?? null); }
              if (official.companies[0]) setSelectedStockCode(official.companies[0].tradingCode);
              console.info(`[DSE] Official sync loaded ${official.companies.length} instruments`);
            }
          } catch (e) {
            console.warn('Official sync fallback failed:', e);
          }
        }
      })
      .catch((err) => {
        console.warn('Backend /api/dse/data fallback to local seed data:', err);
        setFeedError('Verified DSE feed could not be loaded.');
        setNotification({
          message: 'The server API is not reachable at this address (site is served as static files only). Deploy it as a Cloudflare Worker: see DEPLOY_STEP_BY_STEP.md.',
          type: 'error',
        });
      }).finally(() => setIsInitialFeedLoading(false));

    // Establish persistent Server-Sent Events stream with 1000ms initial stagger to prevent preview contention
    let eventSource: EventSource | null = null;
    const sseTimer = setTimeout(() => {
      try {
        eventSource = new EventSource('/api/dse/stream');

        eventSource.addEventListener('init', (e: MessageEvent) => {
          if (autoUpdatePausedRef.current) return;
          try {
            const payload = JSON.parse(e.data);
            if (payload.overview) setOverview(payload.overview);
            if (payload.sessionStatus) setMarketStatusIndicator(payload.sessionStatus);
            if (typeof payload.nextUpdateInSec === 'number') setNextUpdateSec(payload.nextUpdateInSec);
          } catch (err) {
            console.debug('SSE init parse notice:', err);
          }
        });

        let isFetchingData = false;
        eventSource.addEventListener('market-tick', (e: MessageEvent) => {
          if (autoUpdatePausedRef.current) return;
          try {
            const payload = JSON.parse(e.data);
            if (payload.overview) setOverview(payload.overview);
            if (payload.sessionStatus) setMarketStatusIndicator(payload.sessionStatus);
            if (typeof payload.nextUpdateInSec === 'number') setNextUpdateSec(payload.nextUpdateInSec);

            // Update companies whenever a tick arrives with company counts
            if (payload.companiesCount && !isFetchingData) {
              isFetchingData = true;
              throttledFetchWithBackoff<{ success: boolean; companies: DseCompanyData[]; overview: MarketOverviewData }>('/api/dse/data', {
                cacheTtlMs: 15_000,
              })
                .then((data) => {
                  if (data?.companies) setCompanies(data.companies);
                  if (data?.overview) {
                  setOverview(data.overview);
                  setMarketStatusIndicator(indicatorFromOverview(data.overview));
                }
                })
                .catch((err) => console.warn('Cached data retained on tick notice:', err))
                .finally(() => {
                  isFetchingData = false;
                });
            }
          } catch (err) {
            console.debug('SSE market-tick parse notice:', err);
          }
        });

        eventSource.addEventListener('countdown-ping', (e: MessageEvent) => {
          if (autoUpdatePausedRef.current) return;
          try {
            const payload = JSON.parse(e.data);
            if (typeof payload.nextUpdateInSec === 'number') {
              setNextUpdateSec(payload.nextUpdateInSec);
            }
            if (payload.sessionStatus) {
              setMarketStatusIndicator(payload.sessionStatus);
            }
          } catch {}
        });
      } catch (e) {
        console.warn('EventSource connection error:', e);
      }
    }, 1000);

    // Polling is separate from React state updates: the pause control must stop
    // both network requests and the countdown, and a failed request must not look live.
    let secondsUntilPoll = 60;
    const timer = setInterval(() => {
      if (autoUpdatePausedRef.current) return;
      secondsUntilPoll -= 1;
      if (secondsUntilPoll > 0) {
        setNextUpdateSec(secondsUntilPoll);
        return;
      }
      secondsUntilPoll = 60;
      setNextUpdateSec(secondsUntilPoll);
      void throttledFetchWithBackoff<{ success: boolean; companies: DseCompanyData[]; overview: MarketOverviewData }>('/api/dse/data', {
        cacheTtlMs: 10_000,
      })
        .then((data) => {
          if (!data?.success || !Array.isArray(data.companies) || !data.overview) {
            throw new Error('DSE API returned an incomplete response.');
          }
          setCompanies(data.companies);
          setOverview(data.overview);
          setFeedError(data.overview.feedError ?? null);
          setMarketStatusIndicator(indicatorFromOverview(data.overview));
        })
        .catch(() => {
          const message = 'Automatic DSE refresh failed. Previously displayed prices may be stale.';
          setFeedError(message);
          setMarketStatusIndicator('STALE');
          setOverview((previous) => ({ ...previous, freshnessStatus: 'STALE', feedError: message }));
        });
    }, 1000);

    return () => {
      clearTimeout(sseTimer);
      if (eventSource) eventSource.close();
      clearInterval(timer);
    };
  }, []);

  const showNotification = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), message.length > 80 ? 12000 : 4000); // long messages need time to read
  };

  const handleSyncLive = async () => {
    setIsSyncing(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 120_000);
    try {
      const res = await fetch('/api/dse/sync-live', { method: 'POST', signal: controller.signal });
      const raw = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(raw);
      } catch {
        // HTML or plain text came back instead of JSON: the API is not running at this address.
        const staticOnly = res.status === 404 || res.status === 405;
        throw new Error(
          staticOnly
            ? `The server API is not reachable here (HTTP ${res.status}). The site is being served as static files only. Deploy the Worker with "npm run cf:deploy" (see README_CLOUDFLARE.md).`
            : `The server answered with something other than data (HTTP ${res.status}).`
        );
      }
      if (data?.overview) {
        setOverview(data.overview);
        setMarketStatusIndicator(indicatorFromOverview(data.overview));
      }
      if (!res.ok || data?.success === false) {
        // The server is reachable but DSE did not answer: say so, and say what is on screen.
        if (data?.companies?.length) setCompanies(data.companies);
        throw new Error(data?.message || data?.error || `Sync HTTP ${res.status}`);
      }
      if (data.companies && data.companies.length) setCompanies(data.companies);
      setFeedError(data.overview?.feedError ?? null);
      const n = data.totalMarketQuotes ?? data.totalTrackedUpdated ?? data.companies?.length;
      showNotification(data.message || `Connected. ${n ?? ''} instruments.`);
    } catch (err: any) {
      const msg = err?.name === 'AbortError' ? 'The server took too long to answer (120 s).' : err?.message || 'API unavailable';
      setFeedError(msg);
      showNotification(`Sync failed: ${msg}`, 'info');
    } finally {
      window.clearTimeout(timer);
      setIsSyncing(false);
    }
  };

  const handleRunScheduledCycle = async () => {
    try {
      const res = await adminFetch('/api/schedule/run', { method: 'POST' });
      const data = await res.json();
      if (data.overview) setOverview(data.overview);
      if (data.companies) setCompanies(data.companies);
      showNotification(data.message || '11:00 AM cycle executed.');
    } catch (err) {
      showNotification('Failed to run scheduled cycle.', 'error');
    }
  };

  const handleExportExcel = () => {
    window.location.href = '/api/dse/export/excel';
    showNotification('Multi-sheet Excel workbook export initiated (.xlsx)');
  };

  const handleExportCsv = () => {
    window.location.href = '/api/dse/export/csv';
    showNotification('CSV export downloaded.');
  };

  const handleLogOut = () => {
    lockAdminApi();
    clearCurrentUser();
    setCurrentUser(null);
    showNotification('You have logged out of the terminal session.', 'info');
  };

  const handleAuthSuccess = (user: UserProfile, message: string) => {
    setCurrentUser(user);
    showNotification(message, 'success');
  };

  const handleSelectStock = (code: string) => {
    setSelectedStockCode(code);
    setActiveTab('technical');
  };

  const handleImportSuccess = (msg: string) => {
    showNotification(msg, 'success');
    // Refresh data
    fetch('/api/dse/data')
      .then((r) => r.json())
      .then((data) => {
        if (data.companies) setCompanies(data.companies);
        if (data.overview) setOverview(data.overview);
      });
  };

  const isOwner = isOwnerEmail(currentUser?.email);

  // Browser membership fields alone must not unlock the subscriber interface.
  // This is a UI guard only; paid APIs remain admin-only until subscriber sessions exist.
  const [verifiedEntitlement,setVerifiedEntitlement]=useState<{email:string;expiresAt:string}|null>(null);
  const isSubscribed=isOwner||Boolean(currentUser&&verifiedEntitlement?.email===currentUser.email&&Date.parse(verifiedEntitlement.expiresAt)>Date.now());

  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<number>(0);

  // Poll server for pending subscription requests if owner, or check approval status if logged in user
  useEffect(() => {
    let cancelled=false;
    setVerifiedEntitlement(null);
    const checkSubscriptions = async () => {
      // 1. If owner, check pending requests count for badge
      if (isOwner) {
        try {
          const res = await adminFetch('/api/subscription/requests');
          const data = await res.json();
          if (data.success && typeof data.pendingCount === 'number') {
            setPendingApprovalsCount(data.pendingCount);
          }
        } catch (e) {
          // ignore
        }
      }

      // 2. If logged in subscriber, check if owner approved access
      if (currentUser && currentUser.email && !isOwner) {
        try {
          const res = await fetch(`/api/subscription/status?email=${encodeURIComponent(currentUser.email)}`,{cache:'no-store',credentials:'same-origin'});
          const data = await res.json();
          if(cancelled)return;
          if (res.ok && data.success && data.isApproved===true && data.isSubscribed===true && data.status === 'ACTIVE' && Date.parse(data.expiresAt)>Date.now()) {
            setVerifiedEntitlement({email:currentUser.email,expiresAt:data.expiresAt});
            if (currentUser.membershipTier !== data.tier || currentUser.membership?.status !== 'ACTIVE') {
              const updatedUser: UserProfile = {
                ...currentUser,
                membershipTier: data.tier,
                membership: {
                  tier: data.tier,
                  planName: data.planName || 'Terminal Pro',
                  status: 'ACTIVE',
                  expiresAt: data.expiresAt || new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
                },
              };
              saveCurrentUser(updatedUser, true);
              setCurrentUser(updatedUser);
              showNotification('Subscription approval confirmed. Research interface unlocked; paid AI remains administrator-only during testing.', 'success');
            }
          } else setVerifiedEntitlement(null);
        } catch (e) {
          if(!cancelled)setVerifiedEntitlement(null);
        }
      }
    };

    checkSubscriptions();
    const interval = setInterval(checkSubscriptions, 8000);
    return () => {cancelled=true;clearInterval(interval);};
  }, [currentUser?.email, isOwner]);



  const tabs: {
    id: TabType;
    label: string;
    icon: React.ReactNode;
    badge?: string;
    isPremium: boolean;
    featureTitle: string;
  }[] = [
    { id: 'overview', label: t('tabOverview', 'Market Overview'), icon: <LayoutDashboard className="w-4 h-4" />, isPremium: false, featureTitle: 'DSE Market Statistics & Overview' },
    { id: 'candlestick', label: t('tabCandlestick', 'Candlestick Analysis (StockNow)'), icon: <BarChart2 className="w-4 h-4 text-cyan-400" />, badge: 'INDICATORS', isPremium: true, featureTitle: 'StockNow Candlestick Analysis with Volume 20 SMA, RSI 14 & MACD' },
    { id: 'ai-breakout-predictor', label: t('tabPredictiveAnalyzer', 'DSE AI Breakout & Predictive Swing Analyzer'), icon: <Zap className="w-4 h-4 text-emerald-400" />, badge: 'MACD+RSI', isPremium: true, featureTitle: 'DSE AI Breakout & Predictive Swing Analyzer (10-Factor False Breakout & Price Targets)' },
    { id: 'olhc-predictor', label: t('tabOlhcPredictor', 'Next-Day OLHC (AI Price Idea)'), icon: <Sparkles className="w-4 h-4 text-cyan-400" />, badge: 'ALL STOCKS', isPremium: true, featureTitle: 'Next-Day OLHC Price Idea based on Previous Day OLHC (AI Quantitative System)' },
    { id: 'long-term', label: t('tabLongTerm', 'Long-Term (3M & 6M)'), icon: <TrendingUp className="w-4 h-4 text-emerald-400" />, badge: '3M & 6M', isPremium: true, featureTitle: 'Long-Term Fundamental Investment Models' },
    { id: 'payment', label: t('tabPayment', 'Payment Site (bKash & Card)'), icon: <CreditCard className="w-4 h-4 text-amber-400" />, badge: 'GATEWAY', isPremium: false, featureTitle: 'bKash & Bank Card Payment Gateway' },
    ...(isOwner ? [{
      id: 'approvals' as TabType,
      label: t('tabApprovals', 'Approval Desk'),
      icon: <UserCheck className="w-4 h-4 text-purple-400" />,
      badge: pendingApprovalsCount > 0 ? `${pendingApprovalsCount} PENDING` : 'OWNER VIP',
      isPremium: false,
      featureTitle: 'Owner Subscription Approval Desk'
    }] : []),
    { id: 'orderbook', label: t('tabOrderbook', 'Top 20 Volume (Buy/Sell Qty)'), icon: <Layers className="w-4 h-4" />, badge: 'TOP 20', isPremium: true, featureTitle: 'Top 20 Volume Order Book Depth' },
    { id: 'ds30-netting', label: language === 'bn' ? 'ডিএস৩০ স্টক নেটিং বিশ্লেষণ' : 'DS30 Stock Netting Analysis', icon: <BarChart2 className="w-4 h-4 text-cyan-400" />, badge: '30 STOCKS', isPremium: true, featureTitle: 'DS30 Completed-Session Volume Pressure Research' },
    { id: 'vsa-tracker', label: t('tabVsaTracker', 'VSA & Syndicate Tracker'), icon: <ShieldAlert className="w-4 h-4 text-cyan-400" />, badge: 'SMART MONEY', isPremium: true, featureTitle: 'VSA & Syndicate Volume Manipulation Tracker' },
    { id: 'scanner', label: t('tabScanner', 'All-Company Scanner'), icon: <Search className="w-4 h-4" />, badge: `${companies.length}`, isPremium: true, featureTitle: 'All-Company Market Scanner' },
    { id: 'bullish-scanner', label: t('tabBullishScanner', 'Bullish Stock Scanner'), icon: <TrendingUp className="w-4 h-4" />, badge: '100-PT', isPremium: true, featureTitle: '100-Point Bullish Algorithm Scanner' },
    { id: 'rsi-macd-scanner', label: 'RSI 50–60 + MACD Scanner', icon: <TrendingUp className="w-4 h-4 text-cyan-400" />, badge: 'RSI 50-60', isPremium: true, featureTitle: 'RSI 50–60 + MACD Bullish Crossover & RVOL Scanner' },
      { id: 'master-bullish', label: 'AI Master Bullish Scanner', icon: <TrendingUp className="w-4 h-4 text-emerald-400" />, badge: '10–15%', isPremium: true, featureTitle: 'Master Bullish Scanner — 10 Sessions' },
      { id: 'sbm-10', label: 'Sustained Bullish Momentum (SBM-10)', icon: <TrendingUp className="w-4 h-4 text-emerald-400" />, badge: 'SBM-10', isPremium: true, featureTitle: 'Sustained Bullish Momentum (SBM-10) 7–10 Day Scanner' },
    { id: 'macd-signals', label: 'MACD Indication', icon: <TrendingUp className="w-4 h-4 text-emerald-400" />, badge: `${macdAlerts.buyCount}▲ ${macdAlerts.sellCount}▼`, isPremium: true, featureTitle: 'MACD Indication: green BUY when MACD turns up, red SELL when it turns down' },
    { id: 'potential-bullish-candidate', label: 'Potential Bullish Stock Candidate', icon: <Award className="w-4 h-4 text-amber-400" />, badge: 'SETUP TAB', isPremium: true, featureTitle: 'Potential Bullish Stock Candidate Screener (RSI 50-60 & MACD Setups)' },
    { id: 'ai-notifications', label: 'AI Price & Profit Alerts (10%-15%)', icon: <Bell className="w-4 h-4 text-emerald-400" />, badge: 'AI NOTIFICATIONS', isPremium: true, featureTitle: 'AI Price & Profit Notifications with Buyer/Seller Dominance Analysis' },
    { id: 'technical', label: t('tabTechnical', 'Technical Analysis'), icon: <LineChart className="w-4 h-4" />, isPremium: true, featureTitle: 'Technical Indicators & RSI Alerts' },
    { id: 'fundamental', label: t('tabFundamental', 'Fundamental Quality'), icon: <FileSpreadsheet className="w-4 h-4" />, isPremium: true, featureTitle: 'Fundamental Balance Sheet Analysis' },
    { id: 'bullish', label: t('tabBullishSignals', 'Bull-Trap & Signals'), icon: <Award className="w-4 h-4" />, isPremium: true, featureTitle: 'Bull-Trap Defense & Scoring' },
    { id: 'swing', label: t('tabSwing', 'Swing Trading (7–10D)'), icon: <Target className="w-4 h-4" />, badge: '5% & 10%', isPremium: true, featureTitle: 'Swing Trading Strategy (7-10 Days)' },
    { id: 'intraday', label: t('tabIntraday', 'Intraday First-Hour'), icon: <Zap className="w-4 h-4" />, isPremium: true, featureTitle: 'Intraday First-Hour Momentum' },
    { id: 'backtest', label: t('tabBacktest', 'Historical Backtesting'), icon: <History className="w-4 h-4" />, isPremium: true, featureTitle: 'Historical Strategy Backtesting' },
    { id: 'schedule', label: t('tabAutomation', 'Automation & Notifications'), icon: <Calendar className="w-4 h-4" />, badge: 'TELEGRAM & EMAIL', isPremium: true, featureTitle: 'Automated Telegram & Email Notifications' },
  ];

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'} flex flex-col font-sans selection:bg-cyan-500 selection:text-white`}>
      {/* Platform Header */}
      <Header
        overview={overview}
        user={currentUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogOut={handleLogOut}
        onSyncLive={handleSyncLive}
        onOpenUpload={() => setIsUploadOpen(true)}
        onRunScheduledCycle={handleRunScheduledCycle}
        onExportExcel={handleExportExcel}
        onExportCsv={handleExportCsv}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenTelegram={() => setActiveTab('schedule')}
        onOpenSchedule={() => setIsScheduleModalOpen(true)}
        onOpenPayment={() => setActiveTab('payment')}
        onOpenApprovals={() => setActiveTab('approvals')}
        isOwner={isOwner}
        nextUpdateSec={nextUpdateSec}
        marketStatusIndicator={marketStatusIndicator}
        isAutoUpdatePaused={isAutoUpdatePaused}
        onToggleAutoUpdate={() => setIsAutoUpdatePaused(!isAutoUpdatePaused)}
        isSyncing={isSyncing}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
      />

      {/* Authenticated Persistent Market Leaderboard Header Component */}
      {currentUser && (
        <MarketLeaderboard
          overview={overview}
          companies={companies}
          user={currentUser}
          onSelectStock={handleSelectStock}
        />
      )}

      {/* MACD BUY (green) / SELL (red) alerts */}
      <MacdAlertToasts
        toasts={macdAlerts.toasts}
        onDismiss={macdAlerts.dismissToast}
        onOpen={() => setActiveTab('macd-signals')}
      />

      {/* Floating Notification Toast */}
      {notification && (
        <div className="fixed bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-50 sm:max-w-md bg-slate-900 border border-slate-700 shadow-xl rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-white">
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-cyan-400 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Full-width dashboard navigation and active view */}
      <div className="w-full flex-1 px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-[1880px] flex-col gap-5">
          <VerticalSidebarNav
            tabs={tabs}
            activeTab={activeTab}
            onSelectTab={(tabId) => setActiveTab(tabId)}
            isSubscribed={isSubscribed}
          />

          {/* Main Content Area */}
          <main className="w-full min-w-0">
        {/* Unsubscribed / Unauthenticated Paywall: only Market Overview and Payment Gateway are accessible without active subscription */}
        {!isSubscribed && activeTab !== 'overview' && activeTab !== 'payment' ? (
          <SubscriptionLockView
            featureName={tabs.find((t) => t.id === activeTab)?.featureTitle || 'Subscriber Facility'}
            currentUser={currentUser}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onOpenPayment={() => setActiveTab('payment')}
          />
        ) : (
          <>
            {activeTab === 'overview' && (
              <MarketOverviewView
                overview={overview}
                companies={companies}
                onSelectStock={handleSelectStock}
                onNavigateTab={(tab) => setActiveTab(tab as TabType)}
              />
            )}

            {activeTab === 'candlestick' && (
              <CandlestickTerminalView
                companies={companies}
                overview={overview}
                initialCode={selectedStockCode}
                onSelectStock={handleSelectStock}
              />
            )}

            {activeTab === 'ai-breakout-predictor' && (
              <PredictiveSwingAnalyzerView
                companies={companies}
                overview={overview}
                onSelectStock={handleSelectStock}
                onOpenAiModal={(code) => setAiModalCode(code)}
              />
            )}

            {activeTab === 'olhc-predictor' && (
              <NextDayOlhcAnalyzerView
                companies={companies}
                overview={overview}
                onSelectStock={handleSelectStock}
                onOpenAiModal={(code) => setAiModalCode(code)}
                onRefreshData={handleSyncLive}
              />
            )}

            {activeTab === 'long-term' && (
              <LongTermInvestmentView
                companies={companies}
                currentUser={currentUser}
                onOpenPaymentModal={() => setIsPaymentModalOpen(true)}
                onSelectCompany={handleSelectStock}
              />
            )}

            {activeTab === 'payment' && (
              <PaymentGatewayCheckoutView
                currentUser={currentUser}
                onPaymentSubmitted={() => {
                  showNotification('Subscription payment submitted! Awaiting owner review.', 'success');
                }}
                onNavigateToTab={(tab) => setActiveTab(tab as TabType)}
              />
            )}

            {activeTab === 'approvals' && (
              <SubscriptionApprovalPanel
                currentUser={currentUser}
                onRefreshUser={() => {
                  const refreshed = getCurrentUser();
                  setCurrentUser(refreshed);
                }}
              />
            )}

            {activeTab === 'orderbook' && (
              <TopVolumeOrderBookView
                overview={overview}
                companies={companies}
                onSelectStock={handleSelectStock}
                onSyncLive={handleSyncLive}
                isSyncing={isSyncing}
              />
            )}

            {activeTab === 'ds30-netting' && (<Ds30NettingView companies={companies} overview={overview} onSelectStock={handleSelectStock} />)}
            {activeTab === 'vsa-tracker' && (
              <VsaSyndicateTrackerView
                companies={companies}
                onSelectStock={handleSelectStock}
                onOpenAiAnalysis={(code) => setAiModalCode(code)}
              />
            )}

            {activeTab === 'scanner' && (
              <CompanyScannerView
                companies={companies}
                onSelectStock={handleSelectStock}
                onOpenAiAnalysis={(code) => setAiModalCode(code)}
              />
            )}

            {activeTab === 'bullish-scanner' && (
              <BullishStockScannerView
                companies={companies}
                overview={overview}
                onSelectStock={handleSelectStock}
                onOpenAiAnalysis={(code) => setAiModalCode(code)}
              />
            )}

            {activeTab === 'rsi-macd-scanner' && (
              <RsiMacdBullishScannerView
                companies={companies}
                onSelectStock={handleSelectStock}
                isSubscribed={isSubscribed}
                onOpenPayment={() => setIsPaymentModalOpen(true)}
              />
            )}
          {activeTab === 'master-bullish' && (<MasterBullishScannerView companies={companies} overview={overview} onSelectStock={handleSelectStock} />)}
          {activeTab === 'sbm-10' && (
            <Sbm10View companies={companies} onSelectStock={handleSelectStock} />
          )}

            {activeTab === 'macd-signals' && (
              <MacdSignalsView
                alerts={{...macdAlerts,onSyncLive:handleSyncLive}}
                onSelectStock={handleSelectStock}
              />
            )}

            {activeTab === 'potential-bullish-candidate' && (
              <PotentialBullishCandidateView
                companies={companies}
                onSelectStock={handleSelectStock}
                isSubscribed={isSubscribed}
                onOpenPayment={() => setIsPaymentModalOpen(true)}
              />
            )}

            {activeTab === 'ai-notifications' && (
              <AiPriceProfitNotificationsView
                companies={companies}
                onSelectStock={handleSelectStock}
                isSubscribed={isSubscribed}
                onOpenPayment={() => setIsPaymentModalOpen(true)}
              />
            )}

            {activeTab === 'technical' && (
              <TechnicalAnalysisView
                companies={companies}
                selectedCode={selectedStockCode}
                onSelectCode={setSelectedStockCode}
                onOpenAiAnalysis={(code) => setAiModalCode(code)}
                onNavigateTab={(tab) => setActiveTab(tab as TabType)}
              />
            )}

            {activeTab === 'fundamental' && (
              <FundamentalAnalysisView
                companies={companies}
                selectedCode={selectedStockCode}
                onSelectCode={setSelectedStockCode}
              />
            )}

            {activeTab === 'bullish' && (
              <BullishSignalView
                companies={companies}
                onSelectStock={handleSelectStock}
                onOpenAiAnalysis={(code) => setAiModalCode(code)}
              />
            )}

            {activeTab === 'swing' && (
              <SwingTradingView
                companies={companies}
                onSelectStock={handleSelectStock}
                onOpenAiAnalysis={(code) => setAiModalCode(code)}
              />
            )}

            {activeTab === 'intraday' && (
              <IntradayTradingView
                companies={companies}
                onSelectStock={handleSelectStock}
                onOpenAiAnalysis={(code) => setAiModalCode(code)}
              />
            )}

            {activeTab === 'backtest' && (
              <BacktestingView
                companies={companies}
                onOpenUpload={() => setIsUploadOpen(true)}
              />
            )}

            {activeTab === 'schedule' && (
              <ScheduledReportsView />
            )}
          </>
        )}
          </main>
        </div>
      </div>

      <div className="w-full px-4 pb-5 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1880px]">
          <DashboardAccountLinks
            tabs={tabs}
            activeTab={activeTab}
            onSelectTab={(tabId) => setActiveTab(tabId)}
            isOwner={isOwner}
          />
        </div>
      </div>

      {/* Footer with Administrator Contact Details */}
      <footer className="border-t border-slate-800 bg-slate-950/95 py-6 px-6 text-xs text-slate-400 text-center space-y-3">
        {/* Administrator Contact Details Bar */}
        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Application Administrator:</span>
            <strong className="text-white">Shahanul Islam</strong>
          </div>
          <div className="flex items-center gap-1.5 font-mono">
            <Mail className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="text-slate-400 font-sans">Email:</span>
            <a
              href="mailto:shahanul.islam@gmail.com"
              className="text-cyan-400 hover:text-cyan-300 underline font-semibold transition"
            >
              shahanul.islam@gmail.com
            </a>
          </div>
          <div className="flex items-center gap-1.5 font-mono">
            <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-slate-400 font-sans">Contact Detail:</span>
            <a
              href="tel:+8801913509446"
              className="text-emerald-400 hover:text-emerald-300 underline font-semibold transition"
            >
              +8801913509446
            </a>
          </div>
        </div>

        <p>
          <strong className="text-white">DSE Smart Analyst AI (ARINA Pro)</strong> — Research & Decision-Support System for the Dhaka Stock Exchange (DSE), Bangladesh.
        </p>
        <p className="text-[11px] text-slate-500 max-w-4xl mx-auto">
          Official primary data source: <strong>https://www.dse.com.bd/</strong> | Time zone: <strong>Asia/Dhaka (BST)</strong>. Not financial advice. Past performance and scenario targets (+5% / +10%) do not guarantee future returns.
        </p>
      </footer>

      {/* Modals */}
      <DataImportModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onImportSuccess={handleImportSuccess}
      />

      <AiAnalysisModal
        isOpen={Boolean(aiModalCode)}
        onClose={() => setAiModalCode(null)}
        tradingCode={aiModalCode}
        companies={companies}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        capital={capital}
        setCapital={setCapital}
        riskPct={riskPct}
        setRiskPct={setRiskPct}
        feeRatePct={feeRatePct}
        setFeeRatePct={setFeeRatePct}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      <TradingScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        marketStatus={marketStatusIndicator as MarketStatusIndicator}
        lastUpdatedBst={overview.dataTimestampBst}
        nextUpdateSec={nextUpdateSec}
        onForceRefresh={handleSyncLive}
      />

      <PaymentSubscriptionModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        currentUser={currentUser}
        onSubscriptionSuccess={(upgradedProfile: UserProfile) => {
          setCurrentUser(upgradedProfile);
          setNotification({
            message: `Membership upgraded to ${upgradedProfile.membershipTier || upgradedProfile.membership?.tier}! Real-time institutional valuation unlocked.`,
            type: 'success',
          });
        }}
      />
    </div>
  );
}
