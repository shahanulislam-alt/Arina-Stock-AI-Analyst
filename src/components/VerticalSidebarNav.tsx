import React, { useState } from 'react';
import {
  Lock,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Sparkles,
  Mail,
  Phone,
  ShieldCheck,
  Layers
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';
import { UserProfile } from '../types/auth.js';

export type TabType =
  | 'overview'
  | 'candlestick'
  | 'long-term'
  | 'approvals'
  | 'payment'
  | 'orderbook'
  | 'vsa-tracker'
  | 'scanner'
  | 'bullish-scanner'
  | 'rsi-macd-scanner'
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
  isOwner: boolean;
  currentUser: UserProfile | null;
  className?: string;
}

export const VerticalSidebarNav: React.FC<VerticalSidebarNavProps> = ({
  tabs,
  activeTab,
  onSelectTab,
  isSubscribed,
  isOwner,
  currentUser,
  className = '',
}) => {
  const { t } = useLanguage();
  // Keep more room for the active dashboard on compact desktop screens while
  // leaving the full navigation one click away.
  const [isCollapsed, setIsCollapsed] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 1440px)').matches
  );
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const activeTabItem = tabs.find((t) => t.id === activeTab) || tabs[0];

  // Group tabs into logical sections for vertical organization
  const coreTabs = tabs.filter((t) =>
    ['overview', 'candlestick', 'long-term', 'orderbook'].includes(t.id)
  );
  const scannerTabs = tabs.filter((t) =>
    ['vsa-tracker', 'scanner', 'bullish-scanner', 'potential-bullish-candidate', 'rsi-macd-scanner', 'sbm-10', 'macd-signals', 'technical', 'fundamental'].includes(t.id)
  );
  const strategyTabs = tabs.filter((t) =>
    ['ai-breakout-predictor', 'olhc-predictor', 'bullish', 'swing', 'intraday', 'backtest'].includes(t.id)
  );
  const systemTabs = tabs.filter((t) =>
    ['payment', 'approvals', 'ai-notifications', 'schedule'].includes(t.id)
  );

  const renderTabButton = (tab: TabItem) => {
    const isActive = activeTab === tab.id;
    const isLocked = tab.isPremium && !isSubscribed;

    return (
      <button
        key={tab.id}
        onClick={() => {
          onSelectTab(tab.id);
          setIsMobileMenuOpen(false);
        }}
        title={`${tab.label} ${isLocked ? '(Requires Subscription)' : ''}`}
        className={`w-full group relative flex items-center justify-between px-3.5 py-2.5 my-0.5 rounded-xl text-xs font-medium transition-all duration-200 text-left ${
          isActive
            ? 'bg-gradient-to-r from-cyan-950/95 via-slate-900 to-slate-900 text-cyan-300 border-l-4 border-l-cyan-400 border-y border-r border-cyan-700/60 shadow-md shadow-cyan-950/50 font-semibold ring-1 ring-cyan-500/20'
            : isLocked
            ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent'
            : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`shrink-0 transition-transform duration-200 ${
              isActive ? 'scale-110 text-cyan-400' : 'group-hover:scale-105'
            }`}
          >
            {tab.icon}
          </div>
          {!isCollapsed && (
            <span className="truncate leading-snug">{tab.label}</span>
          )}
        </div>

        {!isCollapsed && (
          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            {isLocked && (
              <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/30">
                <Lock className="w-2.5 h-2.5" />
                <span>PRO</span>
              </span>
            )}
            {tab.badge && !isLocked && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[9px] font-mono tracking-wider font-bold ${
                  isActive
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-800 text-slate-400 border border-slate-700/60'
                }`}
              >
                {tab.badge}
              </span>
            )}
            {isActive && (
              <ChevronRight className="w-3.5 h-3.5 text-cyan-400 opacity-90" />
            )}
          </div>
        )}

        {/* Tooltip for collapsed mode */}
        {isCollapsed && (
          <div className="hidden group-hover:flex absolute left-full ml-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-cyan-500/40 text-white text-xs font-sans whitespace-nowrap z-50 shadow-xl items-center gap-1.5">
            <span>{tab.label}</span>
            {isLocked && (
              <span className="text-[10px] font-bold text-amber-400 font-mono">(PRO)</span>
            )}
          </div>
        )}
      </button>
    );
  };

  return (
    <>
      {/* MOBILE VERTICAL DROPDOWN TOGGLE BAR (Visible on screens < lg) */}
      <div className="lg:hidden w-full bg-slate-900 border-b border-slate-800 p-2.5 sticky top-[68px] z-20 backdrop-blur-md">
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-800/90 border border-cyan-500/30 text-white text-xs font-semibold shadow-sm"
        >
          <div className="flex items-center gap-2 truncate">
            <span className="text-cyan-400">{activeTabItem.icon}</span>
            <span className="truncate">Tab: {activeTabItem.label}</span>
            {activeTabItem.badge && (
              <span className="px-1.5 py-0.2 rounded text-[9px] bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono">
                {activeTabItem.badge}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-cyan-300 font-mono text-[11px] shrink-0">
            <span>{isMobileMenuOpen ? 'Close Menu' : 'Vertical Tabs'}</span>
            {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </div>
        </button>

        {/* Mobile Vertical Drawer Dropdown */}
        {isMobileMenuOpen && (
          <div className="mt-2 p-2 bg-slate-950 border border-slate-800 rounded-2xl shadow-2xl max-h-[75vh] overflow-y-auto space-y-4">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 px-3 font-bold">
                Core Market Views
              </span>
              <div className="space-y-1 mt-1">{coreTabs.map(renderTabButton)}</div>
            </div>

            <div className="space-y-1 border-t border-slate-800/80 pt-2">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 px-3 font-bold">
                Scanners & Indicators
              </span>
              <div className="space-y-1 mt-1">{scannerTabs.map(renderTabButton)}</div>
            </div>

            <div className="space-y-1 border-t border-slate-800/80 pt-2">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 px-3 font-bold">
                Alpha Strategies
              </span>
              <div className="space-y-1 mt-1">{strategyTabs.map(renderTabButton)}</div>
            </div>

            <div className="space-y-1 border-t border-slate-800/80 pt-2">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 px-3 font-bold">
                Account & Operations
              </span>
              <div className="space-y-1 mt-1">{systemTabs.map(renderTabButton)}</div>
            </div>
          </div>
        )}
      </div>

      {/* DESKTOP VERTICAL SIDEBAR (Visible on screens >= lg) */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 transition-all duration-300 ${
          isCollapsed ? 'w-16' : 'w-72 xl:w-80'
        } ${className}`}
      >
        <div className="sticky top-[86px] bg-[#0F1216] border border-slate-800/90 rounded-2xl p-3.5 sm:p-4 shadow-2xl flex flex-col justify-between overflow-hidden h-[calc(100vh-102px)] max-h-[calc(100vh-92px)]">
          {/* Sidebar Top: Title + Collapse Toggle */}
          <div className="flex items-center justify-between pb-3.5 mb-2.5 border-b border-slate-800/80 px-2 shrink-0">
            {!isCollapsed && (
              <div className="flex items-center gap-2">
                <div className="p-1 rounded-md bg-cyan-950/60 border border-cyan-800/50">
                  <Layers className="w-3.5 h-3.5 text-cyan-400" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-slate-200 font-sans block leading-none">
                    Navigation Tabs
                  </span>
                  <span className="text-[9px] text-slate-400 font-mono">Terminal 18 Views</span>
                </div>
              </div>
            )}
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition ml-auto"
              title={isCollapsed ? 'Expand Vertical Menu' : 'Collapse Vertical Menu'}
            >
              {isCollapsed ? (
                <PanelLeftOpen className="w-4 h-4 text-cyan-400" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Vertical Tabs List (With sleek custom scrollbar & generous vertical breathing room) */}
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-1.5 py-1 custom-sidebar-scroll">
            {/* Section 1: Core Markets */}
            <div className="space-y-1">
              {!isCollapsed && (
                <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-slate-400 px-2.5">
                  Core Markets
                </span>
              )}
              <div className="space-y-1 mt-1">{coreTabs.map(renderTabButton)}</div>
            </div>

            {/* Section 2: Scanners & Quant */}
            <div className="space-y-1 pt-2.5 border-t border-slate-800/60">
              {!isCollapsed && (
                <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-slate-400 px-2.5">
                  Scanners & AI
                </span>
              )}
              <div className="space-y-1 mt-1">{scannerTabs.map(renderTabButton)}</div>
            </div>

            {/* Section 3: Strategies */}
            <div className="space-y-1 pt-2.5 border-t border-slate-800/60">
              {!isCollapsed && (
                <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-slate-400 px-2.5">
                  Trading Strategies
                </span>
              )}
              <div className="space-y-1 mt-1">{strategyTabs.map(renderTabButton)}</div>
            </div>

            {/* Section 4: Account & Setup */}
            <div className="space-y-1 pt-2.5 border-t border-slate-800/60">
              {!isCollapsed && (
                <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-slate-400 px-2.5">
                  Management
                </span>
              )}
              <div className="space-y-1 mt-1">{systemTabs.map(renderTabButton)}</div>
            </div>
          </div>

          {/* Sidebar Bottom: Admin / Support Contact Information Card */}
          {!isCollapsed && (
            <div className="mt-3 pt-3 border-t border-slate-800/80 bg-slate-950/70 rounded-xl p-3 text-[11px] space-y-1.5 shrink-0">
              <div className="flex items-center justify-between text-slate-400 font-sans">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                  Admin Desk
                </span>
                <span className="text-[9px] text-cyan-300 font-mono bg-cyan-950/60 px-1.5 py-0.5 rounded border border-cyan-800/50">DSE Terminal</span>
              </div>
              <div className="font-bold text-white text-xs font-sans truncate">
                Shahanul Islam
              </div>
              <div className="flex items-center gap-2 pt-0.5 font-mono text-[10px] text-slate-300">
                <a
                  href="mailto:shahanul.islam@gmail.com"
                  className="flex items-center gap-1 hover:text-cyan-300 transition truncate"
                  title="shahanul.islam@gmail.com"
                >
                  <Mail className="w-3 h-3 text-cyan-400 shrink-0" />
                  <span className="truncate">shahanul.islam@gmail.com</span>
                </a>
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] text-slate-300">
                <a
                  href="tel:+8801913509446"
                  className="flex items-center gap-1 hover:text-emerald-300 transition"
                  title="+8801913509446"
                >
                  <Phone className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>+8801913509446</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
