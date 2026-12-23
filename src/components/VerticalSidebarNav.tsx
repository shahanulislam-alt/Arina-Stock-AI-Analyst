import React from 'react';
import { Lock, Mail, Phone, ShieldCheck } from 'lucide-react';
import { UserProfile } from '../types/auth.js';

export type TabType =
  | 'overview'
  | 'candlestick'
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
  | 'schedule'
  | 'ai-breakout-predictor'
  | 'olhc-predictor';

export interface TabItem {
  id: TabType;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  isPremium: boolean;
  featureTitle: string;
  category?: 'CORE' | 'INTELLIGENCE' | 'STRATEGY' | 'ACCOUNT';
}

interface VerticalSidebarNavProps {
  tabs: TabItem[];
  activeTab: TabType;
  onSelectTab: (tabId: TabType) => void;
  isSubscribed: boolean;
  className?: string;
}

const navigationGroups: { title: string; ids: TabType[] }[] = [
  { title: 'Market Overview', ids: ['overview', 'candlestick', 'long-term', 'orderbook', 'ds30-netting'] },
  {
    title: 'Scanners & Indicators',
    ids: ['smart-swing', 'master-bullish', 'vsa-tracker', 'scanner', 'bullish-scanner', 'rsi-macd-scanner', 'sbm-10', 'macd-signals', 'potential-bullish-candidate', 'technical', 'fundamental'],
  },
  {
    title: 'Analysis & Strategies',
    ids: ['ai-breakout-predictor', 'olhc-predictor', 'bullish', 'swing', 'intraday', 'backtest'],
  },
  { title: 'Alerts & Automation', ids: ['ai-notifications', 'schedule'] },
];

export const VerticalSidebarNav: React.FC<VerticalSidebarNavProps> = ({
  tabs,
  activeTab,
  onSelectTab,
  isSubscribed,
  className = '',
}) => {
  const tabById = new Map(tabs.map((tab) => [tab.id, tab]));
  const renderTabButton = (tab: TabItem) => {
    const isActive = activeTab === tab.id;
    const isLocked = tab.isPremium && !isSubscribed;

    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => onSelectTab(tab.id)}
        title={`${tab.label}${isLocked ? ' (Requires Subscription)' : ''}`}
        aria-current={isActive ? 'page' : undefined}
        className={`group inline-flex min-h-10 max-w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
          isActive
            ? 'border-cyan-500/60 bg-cyan-950/70 text-cyan-200 shadow-sm shadow-cyan-950/40'
            : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-cyan-700/70 hover:bg-slate-800 hover:text-white'
        }`}
      >
        <span className={`shrink-0 ${isActive ? 'text-cyan-300' : ''}`}>{tab.icon}</span>
        <span className="leading-snug">{tab.label}</span>
        {isLocked ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
            <Lock className="h-2.5 w-2.5" /> PRO
          </span>
        ) : tab.badge ? (
          <span className="shrink-0 rounded-md border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wide text-slate-400">
            {tab.badge}
          </span>
        ) : null}
      </button>
    );
  };

  return (
    <nav
      aria-label="Dashboard navigation"
      className={`w-full rounded-2xl border border-slate-800 bg-slate-900/80 p-3 shadow-lg sm:p-4 ${className}`}
    >
      <div className="mb-3 border-b border-slate-800 pb-2 text-center">
        <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-200">Navigation Tabs</h2>
        <p className="mt-1 text-[10px] text-slate-500">Choose a dashboard view</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {navigationGroups.map((group) => {
          const groupTabs = group.ids
            .map((id) => tabById.get(id))
            .filter((tab): tab is TabItem => Boolean(tab));
          if (!groupTabs.length) return null;

          return (
            <section key={group.title} className="min-w-0 rounded-xl border border-slate-800/80 bg-slate-950/50 p-2.5">
              <h3 className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </h3>
              <div className="flex flex-wrap gap-1.5">{groupTabs.map(renderTabButton)}</div>
            </section>
          );
        })}
      </div>
    </nav>
  );
};

interface DashboardAccountLinksProps {
  tabs: TabItem[];
  activeTab: TabType;
  onSelectTab: (tabId: TabType) => void;
  isOwner: boolean;
}

export const DashboardAccountLinks: React.FC<DashboardAccountLinksProps> = ({
  tabs,
  activeTab,
  onSelectTab,
  isOwner,
}) => {
  const paymentTab = tabs.find((tab) => tab.id === 'payment');
  const approvalTab = isOwner ? tabs.find((tab) => tab.id === 'approvals') : undefined;
  const renderQuickLink = (tab: TabItem) => (
    <button
      key={tab.id}
      type="button"
      onClick={() => onSelectTab(tab.id)}
      aria-current={activeTab === tab.id ? 'page' : undefined}
      className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors sm:w-auto ${
        activeTab === tab.id
          ? 'border-cyan-500/60 bg-cyan-950/60 text-cyan-200'
          : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-700 hover:bg-slate-800'
      }`}
    >
      <span>{tab.icon}</span>
      <span>{tab.label}</span>
    </button>
  );

  return (
    <section aria-label="Account and support links" className="w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:p-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {paymentTab && renderQuickLink(paymentTab)}
          {approvalTab && renderQuickLink(approvalTab)}
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs text-slate-300 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2">
          <div className="mb-2 flex items-center gap-2 font-semibold text-slate-100 sm:mb-0">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <span>Admin Desk</span>
            <span className="rounded border border-cyan-800/60 bg-cyan-950/60 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300">DSE Terminal</span>
          </div>
          <span className="font-semibold text-white">Shahanul Islam</span>
          <a href="mailto:shahanul.islam@gmail.com" className="inline-flex items-center gap-1.5 hover:text-cyan-300">
            <Mail className="h-3.5 w-3.5 text-cyan-400" /> shahanul.islam@gmail.com
          </a>
          <a href="tel:+8801913509446" className="inline-flex items-center gap-1.5 hover:text-emerald-300">
            <Phone className="h-3.5 w-3.5 text-emerald-400" /> +8801913509446
          </a>
        </div>
      </div>
    </section>
  );
};
