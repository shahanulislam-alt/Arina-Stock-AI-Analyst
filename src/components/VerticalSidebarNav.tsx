import { LayoutGrid, Star, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext.js";
import React from "react";
import { Lock, Mail, Phone, ShieldCheck } from "lucide-react";
import { UserProfile } from "../types/auth.js";

export type TabType =
  | "overview"
  | "candlestick"
  | "long-term"
  | "approvals"
  | "payment"
  | "orderbook"
  | "ds30-netting"
  | "vsa-tracker"
  | "scanner"
  | "bullish-scanner"
  | "rsi-macd-scanner"
  | "smart-swing"
  | "master-bullish"
  | "sbm-10"
  | "macd-signals"
  | "potential-bullish-candidate"
  | "ai-notifications"
  | "technical"
  | "fundamental"
  | "bullish"
  | "swing"
  | "intraday"
  | "backtest"
  | "schedule"
  | "ai-breakout-predictor"
  | "olhc-predictor";

export interface TabItem {
  id: TabType;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  isPremium: boolean;
  featureTitle: string;
  category?: "CORE" | "INTELLIGENCE" | "STRATEGY" | "ACCOUNT";
}

interface VerticalSidebarNavProps {
  tabs: TabItem[];
  activeTab: TabType;
  onSelectTab: (tabId: TabType) => void;
  isSubscribed: boolean;
  className?: string;
}

const navigationGroups: { title: string; ids: TabType[] }[] = [
  {
    title: "Market Overview",
    ids: ["overview", "candlestick", "long-term", "orderbook", "ds30-netting"],
  },
  {
    title: "Scanners & Indicators",
    ids: [
      "smart-swing",
      "master-bullish",
      "vsa-tracker",
      "scanner",
      "bullish-scanner",
      "rsi-macd-scanner",
      "sbm-10",
      "macd-signals",
      "potential-bullish-candidate",
      "technical",
      "fundamental",
    ],
  },
  {
    title: "Analysis & Strategies",
    ids: [
      "ai-breakout-predictor",
      "olhc-predictor",
      "bullish",
      "swing",
      "intraday",
      "backtest",
    ],
  },
  { title: "Alerts & Automation", ids: ["ai-notifications", "schedule"] },
];

export const VerticalSidebarNav: React.FC<VerticalSidebarNavProps> = ({
  tabs,
  activeTab,
  onSelectTab,
  isSubscribed,
}) => {
  const { language } = useLanguage(),
    bn = language === "bn";
  const dialog = React.useRef<HTMLDialogElement>(null);
  React.useEffect(()=>{
   const close=()=>dialog.current?.close();
   window.addEventListener("popstate",close);
   return ()=>window.removeEventListener("popstate",close);
  },[]);
  const [query, search] = React.useState("");
  const [pins, update] = React.useState<TabType[]>(() => {
    try {
      const a = JSON.parse(localStorage.getItem("arina-pins") || "[]");
      return Array.isArray(a) ? a : [];
    } catch {
      return [];
    }
  });
  const byId = new Map(tabs.map((t) => [t.id, t]));
  const pinned = pins.filter((id) => byId.has(id));
  const current = byId.get(activeTab);
  function choose(id: TabType) {
    dialog.current?.close();
    onSelectTab(id);
    window.scrollTo(0, 0);
  }
  function toggle(id: TabType) {
    const next = pins.includes(id)
      ? pins.filter((x) => x !== id)
      : [id, ...pins].slice(0, 8);
    update(next);
    try {
      localStorage.setItem("arina-pins", JSON.stringify(next));
    } catch {}
  }
  const quick = [
    ...new Set<TabType>([
      "overview",
      ...pinned,
      "smart-swing",
      "master-bullish",
      "macd-signals",
      "technical",
      "scanner",
      "candlestick",
      "payment",
    ]),
  ]
    .filter((id) => byId.has(id))
    .slice(0, 7);
  const names: Partial<Record<TabType, string>> = {
    overview: bn ? "বাজার" : "Market",
    "smart-swing": bn ? "সুইং" : "Swing",
    "master-bullish": bn ? "স্ক্যানার" : "Scanner",
    "macd-signals": "MACD",
    technical: bn ? "চার্ট" : "Charts",
    scanner: bn ? "সব শেয়ার" : "All stocks",
    candlestick: bn ? "ক্যান্ডেল" : "Candles",
  };
  const groups = [
    ...navigationGroups,
    { title: "Account", ids: ["payment", "approvals"] as TabType[] },
  ].map((g, i) => ({
    title: bn
      ? ["বাজার", "স্ক্যানার ও সূচক", "বিশ্লেষণ ও কৌশল", "অ্যালার্ট", "অ্যাকাউন্ট"][i]
      : g.title,
    items: g.ids.flatMap((id) => {
      const t = byId.get(id);
      return t &&
        [id, t.label, t.featureTitle, names[id], g.title]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase())
        ? [t]
        : [];
    }),
  }));
  return (
    <nav aria-label="Dashboard navigation" className="arina-nav">
      <div className="arina-bar">
        {quick.map((id) => {
          const t = byId.get(id)!;
          return (
            <button
              key={id}
              type="button"
              data-quick={id}
              aria-current={id === activeTab ? "page" : undefined}
              title={t.label}
              onClick={() => choose(id)}
            >
              {t.icon}
              <span>{names[id] || t.label}</span>
            </button>
          );
        })}
        <button
          className="tools"
          aria-haspopup="dialog"
          onClick={() => {
            search("");
            dialog.current?.showModal();
            dialog.current?.scrollTo(0, 0);
          }}
        >
          <LayoutGrid size={18} />
          {bn ? "সব ট্যাব" : "All tools"}
        </button>
      </div>
      <div className="flex items-center justify-between gap-3 py-1">
        <h2
          aria-live="polite"
          className="text-base font-semibold text-slate-100"
        >
          {current?.label}
        </h2>
        {current && (
          <button
            className="pin"
            aria-pressed={pins.includes(activeTab)}
            onClick={() => toggle(activeTab)}
          >
            <Star
              size={16}
              fill={pins.includes(activeTab) ? "currentColor" : "none"}
            />
            {pins.includes(activeTab)
              ? bn
                ? "সরান"
                : "Unpin"
              : bn
                ? "পিন"
                : "Pin"}
          </button>
        )}
      </div>
      <dialog
        ref={dialog}
        className="toolpicker"
        aria-label="All tools"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="sticky top-0 z-10 bg-slate-900 p-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold">
              {bn ? "সব ট্যাব" : "All tools"}
            </h2>
            <button aria-label="Close" onClick={() => dialog.current?.close()}>
              <X size={21} />
            </button>
          </div>
          <input
            aria-label="Search tools"
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder={bn ? "ট্যাব খুঁজুন" : "Search tools, e.g. RSI or volume"}
            className="w-full rounded-lg bg-slate-950 border border-slate-600 p-3"
          />
        </div>
        <div className="p-4 pt-0 space-y-4">
          {!query && pinned.length > 0 && (
            <section>
              <h3 className="text-xs text-amber-300 mb-2">
                {bn ? "পিন করা" : "Pinned"}
              </h3>
              <div className="flex gap-2 flex-wrap">
                {pinned.map((id) => (
                  <button
                    key={id}
                    onClick={() => choose(id)}
                    className="bg-slate-800 px-3 text-sm"
                  >
                    {byId.get(id)?.label}
                  </button>
                ))}
              </div>
            </section>
          )}
          {groups.every((g) => !g.items.length) && (
            <p>
              {bn
                ? "কোনো ফলাফল নেই"
                : "No matching tools. Try another keyword."}
            </p>
          )}
          {groups.map(
            (g) =>
              g.items.length > 0 && (
                <section key={g.title}>
                  <h3 className="text-xs text-cyan-300 uppercase tracking-widest mb-2">
                    {g.title}
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {g.items.map((t) => (
                      <div key={t.id} className="flex rounded-xl bg-slate-800">
                        <button
                          data-tool={t.id}
                          className="flex-1 text-left gap-3 p-3 text-sm"
                          aria-current={t.id === activeTab ? "page" : undefined}
                          onClick={() => choose(t.id)}
                        >
                          {t.icon}
                          <span className="flex-1">{t.label}</span>
                          {t.isPremium && !isSubscribed ? (
                            <Lock aria-label="Membership required" size={15} />
                          ) : (
                            t.id === "approvals" && <small>{t.badge}</small>
                          )}
                        </button>
                        <button
                          aria-label={
                            (pins.includes(t.id) ? "Unpin " : "Pin ") + t.label
                          }
                          aria-pressed={pins.includes(t.id)}
                          onClick={() => toggle(t.id)}
                        >
                          <Star
                            size={16}
                            fill={pins.includes(t.id) ? "currentColor" : "none"}
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ),
          )}
          <div className="flex flex-wrap gap-4 text-sm text-cyan-300">
            <a href="/privacy.html">Privacy</a>
            <a href="/delete-account.html">Delete account</a>
          </div>
        </div>
      </dialog>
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
  const paymentTab = tabs.find((tab) => tab.id === "payment");
  const approvalTab = isOwner
    ? tabs.find((tab) => tab.id === "approvals")
    : undefined;
  const renderQuickLink = (tab: TabItem) => (
    <button
      key={tab.id}
      type="button"
      onClick={() => onSelectTab(tab.id)}
      aria-current={activeTab === tab.id ? "page" : undefined}
      className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors sm:w-auto ${
        activeTab === tab.id
          ? "border-cyan-500/60 bg-cyan-950/60 text-cyan-200"
          : "border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-700 hover:bg-slate-800"
      }`}
    >
      <span>{tab.icon}</span>
      <span>{tab.label}</span>
    </button>
  );

  return (
    <section
      aria-label="Account and support links"
      className="w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:p-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {paymentTab && renderQuickLink(paymentTab)}
          {approvalTab && renderQuickLink(approvalTab)}
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs text-slate-300 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2">
          <div className="mb-2 flex items-center gap-2 font-semibold text-slate-100 sm:mb-0">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <span>Admin Desk</span>
            <span className="rounded border border-cyan-800/60 bg-cyan-950/60 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300">
              DSE Terminal
            </span>
          </div>
          <span className="font-semibold text-white">Shahanul Islam</span>
          <a
            href="mailto:shahanul.islam@gmail.com"
            className="inline-flex items-center gap-1.5 hover:text-cyan-300"
          >
            <Mail className="h-3.5 w-3.5 text-cyan-400" />{" "}
            shahanul.islam@gmail.com
          </a>
          <a
            href="tel:+8801913509446"
            className="inline-flex items-center gap-1.5 hover:text-emerald-300"
          >
            <Phone className="h-3.5 w-3.5 text-emerald-400" /> +8801913509446
          </a>
        </div>
      </div>
    </section>
  );
};
