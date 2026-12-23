import { SmartSwing } from './components/SmartSwing.js';
import {MarketPulse} from './components/MarketPulse.js';
import {playMode} from './platform.js';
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
const CompanyScannerView=React.lazy(()=>import('./components/CompanyScannerView.js').then(m=>({default:m.CompanyScannerView})));
const BullishStockScannerView=React.lazy(()=>import('./components/BullishStockScannerView.js').then(m=>({default:m.BullishStockScannerView})));
const RsiMacdBullishScannerView=React.lazy(()=>import('./components/RsiMacdBullishScannerView.js').then(m=>({default:m.RsiMacdBullishScannerView})));
const Ds30NettingView=React.lazy(()=>import('./components/Ds30NettingView.js').then(m=>({default:m.Ds30NettingView})));
const MasterBullishScannerView=React.lazy(()=>import('./components/MasterBullishScannerView.js').then(m=>({default:m.MasterBullishScannerView})));
const Sbm10View=React.lazy(()=>import('./components/Sbm10View.js').then(m=>({default:m.Sbm10View})));
const MacdSignalsView=React.lazy(()=>import('./components/MacdSignalsView.js').then(m=>({default:m.MacdSignalsView})));
import { MacdAlertToasts, useMacdAlerts } from './components/MacdAlerts.js';
const AiPriceProfitNotificationsView=React.lazy(()=>import('./components/AiPriceProfitNotificationsView.js').then(m=>({default:m.AiPriceProfitNotificationsView})));
const PotentialBullishCandidateView=React.lazy(()=>import('./components/PotentialBullishCandidateView.js').then(m=>({default:m.PotentialBullishCandidateView})));
const TechnicalAnalysisView=React.lazy(()=>import('./components/TechnicalAnalysisView.js').then(m=>({default:m.TechnicalAnalysisView})));
const FundamentalAnalysisView=React.lazy(()=>import('./components/FundamentalAnalysisView.js').then(m=>({default:m.FundamentalAnalysisView})));
const BullishSignalView=React.lazy(()=>import('./components/BullishSignalView.js').then(m=>({default:m.BullishSignalView})));
const SwingTradingView=React.lazy(()=>import('./components/SwingTradingView.js').then(m=>({default:m.SwingTradingView})));
const IntradayTradingView=React.lazy(()=>import('./components/IntradayTradingView.js').then(m=>({default:m.IntradayTradingView})));
const BacktestingView=React.lazy(()=>import('./components/BacktestingView.js').then(m=>({default:m.BacktestingView})));
const ScheduledReportsView=React.lazy(()=>import('./components/ScheduledReportsView.js').then(m=>({default:m.ScheduledReportsView})));
const TopVolumeOrderBookView=React.lazy(()=>import('./components/TopVolumeOrderBookView.js').then(m=>({default:m.TopVolumeOrderBookView})));
const VsaSyndicateTrackerView=React.lazy(()=>import('./components/VsaSyndicateTrackerView.js').then(m=>({default:m.VsaSyndicateTrackerView})));
import { MarketLeaderboard } from './components/MarketLeaderboard.js';
import { AuthModal } from './components/AuthModal.js';
import { DataImportModal } from './components/DataImportModal.js';
import { AiAnalysisModal } from './components/AiAnalysisModal.js';
import { SettingsModal } from './components/SettingsModal.js';
import { DseCompanyData, MarketOverviewData } from './types/dse.js';
import { UserProfile } from './types/auth.js';
import { getCurrentUser, clearCurrentUser } from './utils/authStorage.js';
import { buildMarketOverview } from './data/dseSeedData.js';
import { ShieldAlert } from 'lucide-react';

import { TradingScheduleModal } from './components/TradingScheduleModal.js';
const LongTermInvestmentView=React.lazy(()=>import('./components/LongTermInvestmentView.js').then(m=>({default:m.LongTermInvestmentView})));
const CandlestickTerminalView=React.lazy(()=>import('./components/CandlestickTerminalView.js').then(m=>({default:m.CandlestickTerminalView})));
import { SubscriptionLockView } from './components/SubscriptionLockView.js';
const SubscriptionApprovalPanel=React.lazy(()=>import('./components/SubscriptionApprovalPanel.js').then(m=>({default:m.SubscriptionApprovalPanel})));
import { PaymentGatewayCheckoutView, usePlan, Review, paymentSession } from './components/PaymentGatewayCheckoutView.js';
import { DashboardAccountLinks, VerticalSidebarNav } from './components/VerticalSidebarNav.js';
const PredictiveSwingAnalyzerView=React.lazy(()=>import('./components/PredictiveSwingAnalyzerView.js').then(m=>({default:m.PredictiveSwingAnalyzerView})));
const NextDayOlhcAnalyzerView=React.lazy(()=>import('./components/NextDayOlhcAnalyzerView.js').then(m=>({default:m.NextDayOlhcAnalyzerView})));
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
  | 'smart-swing'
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
  const [companies, setCompanies] = useState<DseCompanyData[]>([]);
  // MACD buy/sell alerts run here so they arrive whichever tab is open.
  const [overview, setOverview] = useState<MarketOverviewData>(() => buildMarketOverview(companies));
  const [route, changeRoute]=useState(()=>location.hash.slice(1)||(!playMode&&location.search.includes('checkout=')?'payment':'overview'));
  function setActiveTab(id:TabType){
   if(location.hash!=="#"+id)history.pushState(null,"","#"+id);
   changeRoute(id);window.scrollTo(0,0);
  }
  useEffect(()=>{
   const restore=()=>{changeRoute(location.hash.slice(1)||"overview");window.scrollTo(0,0)};
   window.addEventListener("popstate",restore);window.addEventListener("hashchange",restore);
   return ()=>{window.removeEventListener("popstate",restore);window.removeEventListener("hashchange",restore)};
  },[]);
  useEffect(()=>{document.documentElement.lang=language},[language]);
  const [selectedStockCode, setSelectedStockCode] = useState<string>('SQURPHARMA');

  // User Authentication State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => getCurrentUser());
  const [entryMode] = useState(() => new URLSearchParams(location.search).get("auth"));
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(
    !currentUser && (entryMode === "signup" || entryMode === "signin")
  );
  useEffect(() => {
    if (!entryMode) return;
    const url = new URL(location.href);
    url.searchParams.delete("auth");
    history.replaceState(history.state, "", url);
  }, [entryMode]);
  useEffect(()=>{
    if(!currentUser||!isOwnerEmail(currentUser.email))return;
    let active=true;
    const verify=async()=>{if(!await adminSessionActive(currentUser.email)&&active){clearCurrentUser();setCurrentUser(null);setIsAuthModalOpen(true);}};
    void verify();
    const timer=setInterval(verify,60000);
    return ()=>{active=false;clearInterval(timer);};
  },[currentUser?.email]);

  // Loading & Sync states
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isInitialFeedLoading, setIsInitialFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const macdAlerts = useMacdAlerts(overview.freshnessStatus==="STALE"||overview.dataSource==="SEED_BENCHMARK"?[]:companies, {isLoading:isInitialFeedLoading || isSyncing, feedError:feedError ?? overview.feedError ?? null, marketDate:overview.marketDate ?? null});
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
        if (isOwnerEmail(currentUser?.email) && (!data?.companies || data.companies.length < 100)) {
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
          message: 'Market data is unavailable. Check your connection and refresh.',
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
                  if (!data?.companies?.length || data.overview?.dataSource === 'SEED_BENCHMARK') return;
                  setCompanies(data.companies);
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
    let nextPollAt = Date.now() + 60000;
    const timer = setInterval(() => {
      if (autoUpdatePausedRef.current) { nextPollAt = Date.now() + secondsUntilPoll * 1000; return; }
      secondsUntilPoll = Math.ceil((nextPollAt - Date.now()) / 1000);
      if (secondsUntilPoll > 0) {
        setNextUpdateSec(secondsUntilPoll);
        return;
      }
      secondsUntilPoll = 60;
      nextPollAt = Date.now() + 60000;
      setNextUpdateSec(secondsUntilPoll);
      void throttledFetchWithBackoff<{ success: boolean; companies: DseCompanyData[]; overview: MarketOverviewData }>('/api/dse/data', {
        cacheTtlMs: 10_000,
      })
        .then((data) => {
          if (!data?.success || !Array.isArray(data.companies) || !data.companies.length || !data.overview || data.overview.dataSource === 'SEED_BENCHMARK' || data.companies[0]?.dataSource === 'SEED_BENCHMARK') {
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

  useEffect(()=>{
 if(currentUser)return;
 let active=true;
 fetch('/api/member/session',{cache:'no-store'}).then(r=>r.json()).then(data=>{
 if(active&&data.success&&data.user&&!isOwnerEmail(data.user.email))setCurrentUser(data.user);
 }).catch(()=>{});
 return ()=>{active=false};
 },[currentUser?.email]);
 const handleLogOut = async () => {
 try{
 if(!isOwnerEmail(currentUser?.email)){
 const r=await fetch('/api/member/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
 if(!r.ok)throw Error();
 }
 }catch{showNotification('Sign out failed. Please retry.','error');return;}

    lockAdminApi();
    clearCurrentUser();
    setCurrentUser(null);
    setActiveTab("overview");
    showNotification('You have logged out of the terminal session.', 'info');
  };

  const handleAuthSuccess = (user: UserProfile, message: string) => {
    setCurrentUser(user);
    if(!isOwnerEmail(user.email))setActiveTab(playMode?"overview":"payment");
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

  const isOwner = !playMode && isOwnerEmail(currentUser?.email);

  // Browser membership fields alone must not unlock the subscriber interface.
  // This is a UI guard only; paid APIs remain admin-only until subscriber sessions exist.
  const plan=usePlan(currentUser?.id);
  const isSubscribed=isOwner||Boolean(plan?.live && (!plan.accountId||plan.accountId===currentUser?.id)&&plan.expires>Date.now());

  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<number>(0);

  // Poll server for pending subscription requests if owner, or check approval status if logged in user
  useEffect(() => {
    let cancelled=false;

    const checkSubscriptions = async () => {
      // 1. If owner, check pending requests count for badge
      if (isOwner) {
        try {
          const res = await adminFetch('/api/subscription/requests');
          const data = await res.json();
          if (data.success && typeof data.pendingCount === 'number') {
            const queue=plan?.manual?await paymentSession("queue").catch(()=>null):null;
            if(!cancelled)setPendingApprovalsCount(data.pendingCount+(queue?.results?.length??0));
          }
        } catch (e) {
          // ignore
        }
      }

    };

    checkSubscriptions();
    const interval = setInterval(checkSubscriptions, 8000);
    return () => {cancelled=true;clearInterval(interval);};
  }, [currentUser?.email, isOwner, plan?.manual]);



  const tabs: {
    id: TabType;
    label: string;
    icon: React.ReactNode;
    badge?: string;
    isPremium: boolean;
    featureTitle: string;
  }[] = [
    { id: 'overview', label: t('tabOverview', 'Market Overview'), icon: <LayoutDashboard className="w-4 h-4" />, isPremium: false, featureTitle: 'DSE Market Statistics & Overview' },
    { id: 'candlestick', label: t('tabCandlestick', 'Candlestick Analysis (StockNow)'), icon: <BarChart2 className="w-4 h-4 text-cyan-400" />, badge: 'INDICATORS', isPremium: true, featureTitle: 'Candlestick chart with RSI, MACD and volume' },
    { id: 'ai-breakout-predictor', label: t('tabPredictiveAnalyzer', 'DSE AI Breakout & Predictive Swing Analyzer'), icon: <Zap className="w-4 h-4 text-emerald-400" />, badge: 'MACD+RSI', isPremium: true, featureTitle: 'DSE AI Breakout & Predictive Swing Analyzer (10-Factor False Breakout & Price Targets)' },
    { id: 'olhc-predictor', label: t('tabOlhcPredictor', 'Next-Day OLHC (AI Price Idea)'), icon: <Sparkles className="w-4 h-4 text-cyan-400" />, badge: 'ALL STOCKS', isPremium: true, featureTitle: 'Next-Day OLHC Price Idea based on Previous Day OLHC (AI Quantitative System)' },
    { id: 'long-term', label: t('tabLongTerm', 'Long-Term (3M & 6M)'), icon: <TrendingUp className="w-4 h-4 text-emerald-400" />, badge: '3M & 6M', isPremium: true, featureTitle: 'Long-Term Fundamental Investment Models' },
    { id: 'payment', label: t('tabPayment', 'Membership'), icon: <CreditCard className="w-4 h-4 text-amber-400" />, badge: 'GATEWAY', isPremium: false, featureTitle: 'Research membership' },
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
    { id: 'rsi-macd-scanner', label: language==='bn'?'RSI ও MACD স্ক্যানার':'RSI 50–60 + MACD scanner', icon: <TrendingUp className="w-4 h-4 text-cyan-400" />, badge: 'RSI 50-60', isPremium: true, featureTitle: 'RSI 50–60 + MACD Bullish Crossover & RVOL Scanner' },
      { id: 'smart-swing', label: 'Smart Swing · 3–4 Days', icon: <Target className="w-4 h-4 text-cyan-400" />, badge: '3–4D', isPremium: true, featureTitle: 'Smart Swing Research & Paper Trading' },
      { id: 'master-bullish', label: language==='bn'?'মাস্টার বুলিশ স্ক্যানার':'Master bullish scanner', icon: <TrendingUp className="w-4 h-4 text-emerald-400" />, badge: '10–15%', isPremium: true, featureTitle: 'Master Bullish Scanner — 10 Sessions' },
      { id: 'sbm-10', label: 'Sustained Bullish Momentum (SBM-10)', icon: <TrendingUp className="w-4 h-4 text-emerald-400" />, badge: 'SBM-10', isPremium: true, featureTitle: 'Sustained Bullish Momentum (SBM-10) 7–10 Day Scanner' },
    { id: 'macd-signals', label: language==='bn'?'MACD সংকেত':'MACD signals', icon: <TrendingUp className="w-4 h-4 text-emerald-400" />, badge: `${macdAlerts.buyCount}▲ ${macdAlerts.sellCount}▼`, isPremium: true, featureTitle: 'MACD Indication: green BUY when MACD turns up, red SELL when it turns down' },
    { id: 'potential-bullish-candidate', label: 'Potential Bullish Stock Candidate', icon: <Award className="w-4 h-4 text-amber-400" />, badge: 'SETUP TAB', isPremium: true, featureTitle: 'Potential Bullish Stock Candidate Screener (RSI 50-60 & MACD Setups)' },
    { id: 'ai-notifications', label: language==='bn'?'দাম সতর্কতা':'Price alerts', icon: <Bell className="w-4 h-4 text-emerald-400" />, badge: 'AI NOTIFICATIONS', isPremium: true, featureTitle: 'AI Price & Profit Notifications with Buyer/Seller Dominance Analysis' },
    { id: 'technical', label: t('tabTechnical', 'Technical Analysis'), icon: <LineChart className="w-4 h-4" />, isPremium: true, featureTitle: 'Technical Indicators & RSI Alerts' },
    { id: 'fundamental', label: t('tabFundamental', 'Fundamental Quality'), icon: <FileSpreadsheet className="w-4 h-4" />, isPremium: true, featureTitle: 'Fundamental Balance Sheet Analysis' },
    { id: 'bullish', label: t('tabBullishSignals', 'Bull-Trap & Signals'), icon: <Award className="w-4 h-4" />, isPremium: true, featureTitle: 'Bull-Trap Defense & Scoring' },
    { id: 'swing', label: t('tabSwing', 'Swing Trading (7–10D)'), icon: <Target className="w-4 h-4" />, badge: '5% & 10%', isPremium: true, featureTitle: 'Swing Trading Strategy (7-10 Days)' },
    { id: 'intraday', label: t('tabIntraday', 'Intraday First-Hour'), icon: <Zap className="w-4 h-4" />, isPremium: true, featureTitle: 'Intraday First-Hour Momentum' },
    { id: 'backtest', label: t('tabBacktest', 'Historical Backtesting'), icon: <History className="w-4 h-4" />, isPremium: true, featureTitle: 'Historical Strategy Backtesting' },
    { id: 'schedule', label: t('tabAutomation', 'Automation & Notifications'), icon: <Calendar className="w-4 h-4" />, badge: 'TELEGRAM & EMAIL', isPremium: true, featureTitle: 'Automated Telegram & Email Notifications' },
  ];

  const visibleTabs=tabs.filter(t=>(t.id!=="schedule"||isOwner)&&(!playMode||t.id!=="payment"));
  const activeTab:TabType=visibleTabs.find(t=>t.id===route)?.id||"overview";
  const demo=!companies.length||overview.dataSource==="SEED_BENCHMARK"||companies[0]?.dataSource==="SEED_BENCHMARK";
  return (
    <div className={`min-h-screen ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'} flex flex-col font-sans selection:bg-cyan-500 selection:text-white`}>
      {/* Platform Header */}
      <Header
        overview={overview}
        user={currentUser && !isOwner && isSubscribed ? {...currentUser,membershipTier:"PRO"} : currentUser}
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
        onOpenPayment={playMode?()=>setActiveTab("overview"):()=>setActiveTab("payment")}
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
      {currentUser && activeTab==="overview" && !demo && (
        <details className="mx-3 mt-2 text-slate-200"><summary className="cursor-pointer py-3 text-sm">{language==="bn"?"বাজারের শীর্ষ তালিকা":"Market leaders"}</summary><MarketLeaderboard
          overview={overview}
          companies={companies}
          user={currentUser && !isOwner && isSubscribed ? {...currentUser,membershipTier:"PRO"} : currentUser}
          onSelectStock={handleSelectStock}
        /></details>
      )}

      {/* MACD BUY (green) / SELL (red) alerts */}
      <MacdAlertToasts
        toasts={demo||!isSubscribed?[]:macdAlerts.toasts}
        onDismiss={macdAlerts.dismissToast}
        onOpen={() => setActiveTab('macd-signals')}
      />

      {/* Floating Notification Toast */}
      {notification && (
        <div className="fixed bottom-24 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-50 sm:max-w-md bg-slate-900 border border-slate-700 shadow-xl rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-white">
          <div className="flex items-center gap-2" role="status">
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
      <div className="w-full flex-1 px-3 py-2 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-[1880px] flex-col gap-1">
          <VerticalSidebarNav
            tabs={visibleTabs}
            activeTab={activeTab}
            onSelectTab={(tabId) => setActiveTab(tabId)}
            isSubscribed={isSubscribed}
          />

          {/* Main Content Area */}
          <main data-view={activeTab} className="w-full min-w-0">
          <ViewBoundary key={activeTab}>
          <React.Suspense fallback={<p role="status" className="p-6 text-cyan-200">{language==="bn"?"লোড হচ্ছে…":"Loading tool…"}</p>}>
          {!demo&&(isSubscribed||activeTab==="overview")&&activeTab!=="payment"&&activeTab!=="approvals"&&(feedError||overview.freshnessStatus==="STALE")&&<div role="status" className="rounded-xl bg-amber-950 text-amber-100 text-sm p-3 mb-3"><strong>{language==="bn"?"পুরোনো তথ্য":"Stale prices"}</strong>
            <span className="ml-2">{language==="bn"?"সর্বশেষ যাচাই":"Last verified"} {overview.lastSuccessfulFetchBst || overview.dataTimestampBst}</span>
            <p>{language==="bn"?"নতুন দাম যাচাই করা যায়নি। এই দাম লাইভ নয়।":"The latest update could not be verified. These prices are not live."}</p>
            {isOwner && (feedError || overview.feedError) && <details className="mt-2">
              <summary className="cursor-pointer">{language==="bn"?"ত্রুটির বিবরণ":"Feed diagnostics"}</summary>
              <p className="mt-1 break-words font-mono text-xs">{feedError || overview.feedError}</p>
            </details>}</div>}
        {/* Unsubscribed / Unauthenticated Paywall: only Market Overview and Payment Gateway are accessible without active subscription */}
        {!isSubscribed && activeTab !== 'overview' && activeTab !== 'payment' ? (
          <SubscriptionLockView
            featureName={tabs.find((t) => t.id === activeTab)?.featureTitle || 'Subscriber Facility'}
            currentUser={currentUser}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onOpenPayment={playMode?()=>setActiveTab("overview"):()=>setActiveTab("payment")}
          />
        ) : demo && !["payment","approvals","schedule"].includes(activeTab) ? (
          <section role="status" className="rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 p-6">
            {isInitialFeedLoading?<><p>{language==="bn"?"বাজারের তথ্য লোড হচ্ছে…":"Loading market data…"}</p><div className="h-1.5 mt-4 bg-cyan-600 animate-pulse rounded-full"/></>:<>
              <h2>{language==="bn"?"বাজারের তথ্য এখন পাওয়া যাচ্ছে না":"Market data is unavailable"}</h2>
              <button className="mt-3 px-4 py-3 rounded-xl bg-cyan-300 text-slate-950" onClick={()=>location.reload()}>{language==="bn"?"আবার চেষ্টা করুন":"Try again"}</button>
            </>}
          </section>
        ) : (
          <>
            {activeTab === 'overview' && (
              <><MarketPulse overview={overview} failed={!!feedError} bn={language==="bn"} select={handleSelectStock}/>
              <MarketOverviewView
                overview={overview}
                companies={companies}
                onSelectStock={handleSelectStock}
                onNavigateTab={(tab) => setActiveTab(tab as TabType)}
              /></>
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
                onOpenAiModal={(code) => isOwner?setAiModalCode(code):showNotification("AI summaries are available to administrators only.","info")}
              />
            )}

            {activeTab === 'olhc-predictor' && (
              <NextDayOlhcAnalyzerView
                companies={companies}
                overview={overview}
                onSelectStock={handleSelectStock}
                onOpenAiModal={(code) => isOwner?setAiModalCode(code):showNotification("AI summaries are available to administrators only.","info")}
                onRefreshData={handleSyncLive}
              />
            )}

            {activeTab === 'long-term' && (
              <LongTermInvestmentView
                companies={companies}
                currentUser={currentUser && isSubscribed ? {...currentUser,membershipTier:"PRO"} : currentUser}
                onOpenPaymentModal={playMode?undefined:()=>setActiveTab('payment')}
                onSelectCompany={handleSelectStock}
              />
            )}

            {activeTab === 'payment' && (
              <PaymentGatewayCheckoutView plan={plan} owner={isOwner} />
            )}

            {activeTab === 'approvals' && (
              <>
              {plan?.manual && isOwner && <Review />}
              <details className="mt-5 text-slate-300"><summary className="cursor-pointer p-4">Previous approval records and templates</summary><SubscriptionApprovalPanel
                currentUser={currentUser}
                onRefreshUser={() => {
                  const refreshed = getCurrentUser();
                  setCurrentUser(refreshed);
                }}
              /></details></>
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
                onOpenAiAnalysis={(code) => isOwner?setAiModalCode(code):showNotification("AI summaries are available to administrators only.","info")}
              />
            )}

            {activeTab === 'scanner' && (
              <CompanyScannerView
                companies={companies}
                onSelectStock={handleSelectStock}
                onOpenAiAnalysis={(code) => isOwner?setAiModalCode(code):showNotification("AI summaries are available to administrators only.","info")}
              />
            )}

            {activeTab === 'bullish-scanner' && (
              <BullishStockScannerView
                companies={companies}
                overview={overview}
                onSelectStock={handleSelectStock}
                onOpenAiAnalysis={(code) => isOwner?setAiModalCode(code):showNotification("AI summaries are available to administrators only.","info")}
              />
            )}

            {activeTab === 'rsi-macd-scanner' && (
              <RsiMacdBullishScannerView
                companies={companies}
                onSelectStock={handleSelectStock}
                isSubscribed={isSubscribed}
                onOpenPayment={playMode?()=>setActiveTab("overview"):()=>setActiveTab("payment")}
              />
            )}
          {activeTab === 'smart-swing' && <SmartSwing key={currentUser?.email} user={currentUser?.email || ''} companies={companies} overview={feedError ? {...overview, freshnessStatus:'STALE'} : overview} onSelectStock={handleSelectStock} />}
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
                onOpenPayment={playMode?()=>setActiveTab("overview"):()=>setActiveTab("payment")}
              />
            )}

            {activeTab === 'ai-notifications' && (
              <AiPriceProfitNotificationsView
                companies={companies}
                onSelectStock={handleSelectStock}
                isSubscribed={isSubscribed}
                onOpenPayment={playMode?()=>setActiveTab("overview"):()=>setActiveTab("payment")}
              />
            )}

            {activeTab === 'technical' && (
              <TechnicalAnalysisView
                companies={companies}
                selectedCode={selectedStockCode}
                onSelectCode={setSelectedStockCode}
                onOpenAiAnalysis={(code) => isOwner?setAiModalCode(code):showNotification("AI summaries are available to administrators only.","info")}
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
                onOpenAiAnalysis={(code) => isOwner?setAiModalCode(code):showNotification("AI summaries are available to administrators only.","info")}
              />
            )}

            {activeTab === 'swing' && (
              <SwingTradingView
                companies={companies}
                onSelectStock={handleSelectStock}
                onOpenAiAnalysis={(code) => isOwner?setAiModalCode(code):showNotification("AI summaries are available to administrators only.","info")}
              />
            )}

            {activeTab === 'intraday' && (
              <IntradayTradingView
                companies={companies}
                onSelectStock={handleSelectStock}
                onOpenAiAnalysis={(code) => isOwner?setAiModalCode(code):showNotification("AI summaries are available to administrators only.","info")}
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
          </React.Suspense></ViewBoundary></main>
        </div>
      </div>

      <div className="w-full px-4 pb-5 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1880px]">
          {!playMode&&<DashboardAccountLinks
            tabs={visibleTabs}
            activeTab={activeTab}
            onSelectTab={(tabId) => setActiveTab(tabId)}
            isOwner={isOwner}
          />}
        </div>
      </div>

      {/* Footer with Administrator Contact Details */}
      <footer className="border-t border-slate-800 bg-slate-950/95 py-6 px-6 text-xs text-slate-400 text-center space-y-3">
        <div className="flex flex-wrap justify-center gap-5 text-cyan-300"><a href="/privacy.html">Privacy policy</a><a href="/delete-account.html">Delete account</a><a href="mailto:shahanul.islam@gmail.com">Contact support</a></div>
        <p>
          <strong className="text-white">Arina Stock AI Analysis</strong> — Research & Decision-Support System for the Dhaka Stock Exchange (DSE), Bangladesh.
        </p>
        <p className="text-[11px] text-slate-500 max-w-4xl mx-auto">
          Independent research tool. Not affiliated with the Dhaka Stock Exchange. Times are shown in Dhaka time. Estimates can be wrong. No return is guaranteed.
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

      <SettingsModal owner={isOwner}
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
        initialTab={entryMode === "signup" ? "signup" : "signin"}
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


    </div>
  );
}

class ViewBoundary extends React.Component<{children:React.ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?<section role="alert" className="p-5 rounded-xl text-white bg-slate-900">This tool could not load. You can switch tools or <button className="text-cyan-300 underline" onClick={()=>location.reload()}>reload the app</button>.</section>:this.props.children}
}
