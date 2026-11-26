export type Language = 'en' | 'bn';

export interface Translations {
  [key: string]: {
    en: string;
    bn: string;
  };
}

export const TRANSLATIONS: Translations = {
  // Brand & Header
  arinaBrand: {
    en: 'ARINA',
    bn: 'অ্যারিনা',
  },
  arinaSubtitle: {
    en: 'STOCK AI ANALYSIS',
    bn: 'স্টক এআই অ্যানালাইসিস',
  },
  dseiLabel: {
    en: 'DSEi',
    bn: 'ডিএসইআই',
  },
  totalSessionValue: {
    en: 'TOTAL SESSION VALUE',
    bn: 'টোটাল সেশন ভ্যালু',
  },
  volumeLabel: {
    en: 'VOLUME',
    bn: 'ভলিউম',
  },
  tradesLabel: {
    en: 'TRADES',
    bn: 'ট্রেডস',
  },
  marketCapLabel: {
    en: 'MARKET CAP',
    bn: 'মার্কেট ক্যাপ',
  },
  breadthLabel: {
    en: 'BREADTH',
    bn: 'ব্রেডথ',
  },
  appTitle: {
    en: 'ARINA Stock AI Analysis',
    bn: 'অ্যারিনা স্টক এআই অ্যানালাইসিস',
  },
  appSubtitle: {
    en: 'Dhaka Stock Exchange · Automated Terminal',
    bn: 'ঢাকা স্টক এক্সচেঞ্জ · অটোমেটেড টার্মিনাল',
  },
  liveData: {
    en: 'LIVE DATA',
    bn: 'লাইভ মার্কেট',
  },
  delayedData: {
    en: 'DELAYED DATA',
    bn: 'বিলম্বিত ডেটা',
  },
  rateLimitReached: {
    en: 'RATE LIMIT REACHED',
    bn: 'রেট লিমিট সমাপ্ত',
  },
  providerUnavailable: {
    en: 'PROVIDER UNAVAILABLE',
    bn: 'প্রোভাইডার সংযোগহীন',
  },
  lastUpdate: {
    en: 'Last Update',
    bn: 'সর্বশেষ আপডেট',
  },
  nextUpdateIn: {
    en: 'Next update in',
    bn: 'পরবর্তী আপডেট',
  },
  syncLive: {
    en: 'Sync Live',
    bn: 'লাইভ সিঙ্ক',
  },
  syncing: {
    en: 'Syncing...',
    bn: 'সিঙ্ক হচ্ছে...',
  },
  uploadCsv: {
    en: 'Upload CSV',
    bn: 'সিএসভি আপলোড',
  },
  alertsAndBots: {
    en: 'Alerts & Bots',
    bn: 'অ্যালার্ট ও বটস',
  },
  schedule: {
    en: 'Schedule',
    bn: 'সময়সূচী',
  },
  pricingPlans: {
    en: 'Pricing & Plans',
    bn: 'প্ল্যান ও ফি',
  },
  approvalDesk: {
    en: 'Approval Desk',
    bn: 'অনুমোদন ডেস্ক',
  },
  ownerVip: {
    en: 'OWNER VIP',
    bn: 'মালিক ভিআইপি',
  },
  signInRegister: {
    en: 'Sign In / Register',
    bn: 'সাইন ইন / রেজিস্টার',
  },
  logOut: {
    en: 'Log Out',
    bn: 'লগ আউট',
  },

  // Tabs
  tabOverview: {
    en: 'Market Overview',
    bn: 'বাজার ওভারভিউ',
  },
  tabCandlestick: {
    en: 'Candlestick Analysis (StockNow)',
    bn: 'ক্যান্ডেলস্টিক অ্যানালাইসিস (স্টকনও)',
  },
  tabLongTerm: {
    en: 'Long-Term (3M & 6M)',
    bn: 'দীর্ঘমেয়াদী (৩ ও ৬ মাস)',
  },
  tabPayment: {
    en: 'Payment Site (bKash & Card)',
    bn: 'পেমেন্ট পোর্টাল (বিকাশ ও কার্ড)',
  },
  tabApprovals: {
    en: 'Subscription Approval Desk',
    bn: 'সাবস্ক্রিপশন অনুমোদন ডেস্ক',
  },
  tabOrderbook: {
    en: 'Top 20 Volume (Buy/Sell Qty)',
    bn: 'শীর্ষ ২০ ভলিউম (বায়/সেল)',
  },
  tabVsaTracker: {
    en: 'VSA & Syndicate Tracker',
    bn: 'ভিএসএ ও সিন্ডিকেট ট্র্যাকার',
  },
  tabScanner: {
    en: 'All-Company Scanner',
    bn: 'সকল কোম্পানি স্ক্যানার',
  },
  tabBullishScanner: {
    en: 'Bullish Stock Scanner',
    bn: 'বুলিশ স্টক স্ক্যানার',
  },
  tabTechnical: {
    en: 'Technical Analysis',
    bn: 'টেকনিক্যাল অ্যানালাইসিস',
  },
  tabFundamental: {
    en: 'Fundamental Quality',
    bn: 'ফান্ডামেন্টাল কোয়ালিটি',
  },
  tabBullishSignals: {
    en: 'Bull-Trap & Signals',
    bn: 'বুল-ট্র্যাপ ও সিগন্যাল',
  },
  tabSwing: {
    en: 'Swing Trading (7–10D)',
    bn: 'সুইং ট্রেডিং (৭–১০ দিন)',
  },
  tabIntraday: {
    en: 'Intraday First-Hour',
    bn: 'ইন্ট্রাডে প্রথম ঘণ্টা',
  },
  tabBacktest: {
    en: 'Historical Backtesting',
    bn: 'ঐতিহাসিক ব্যাকটেস্টিং',
  },
  tabAutomation: {
    en: 'Automation & Notifications',
    bn: 'স্বয়ংক্রিয় নোটিফিকেশন',
  },
  tabPredictiveAnalyzer: {
    en: 'DSE AI Breakout & Predictive Swing Analyzer',
    bn: 'ডিএসই এআই ব্রেকআউট ও প্রেডিক্টিভ সুইং অ্যানালাইজার',
  },
  tabOlhcPredictor: {
    en: 'Next-Day OLHC (AI Price Idea)',
    bn: 'পরের দিনের ওএলএইচসি (এআই প্রাইস আইডিয়া)',
  },

  // Market Statistics Grid (Attachment 1 Format)
  marketStatistics: {
    en: 'Market Statistics',
    bn: 'মার্কেট পরিসংখ্যান',
  },
  dsexIndex: {
    en: 'DSEX Index',
    bn: 'ডিএসইএক্স সূচক',
  },
  ds30Index: {
    en: 'DS30 Index',
    bn: 'ডিএস৩০ সূচক',
  },
  dsesIndex: {
    en: 'DSES Shariah Index',
    bn: 'ডিএসইএস শরীয়াহ সূচক',
  },
  turnover: {
    en: 'Turnover',
    bn: 'মোট লেনদেন (টার্নওভার)',
  },
  volume: {
    en: 'Volume',
    bn: 'শেয়ার ভলিউম',
  },
  trades: {
    en: 'Trades',
    bn: 'লেনদেনের সংখ্যা',
  },
  marketCap: {
    en: 'Market Capital',
    bn: 'মার্কেট ক্যাপিটাল',
  },
  marketBreadth: {
    en: 'Market Breadth',
    bn: 'মার্কেট ব্রেডথ (উত্থান/পতন)',
  },
  breadthLegend: {
    en: 'adv / dec / unc · CP',
    bn: 'বৃদ্ধি / হ্রাস / অপরিবর্তিত · সিপি',
  },
  shares: {
    en: 'shares',
    bn: 'শেয়ার',
  },
  executions: {
    en: 'executions',
    bn: 'টি এক্সিকিউশন',
  },

  // Candlestick Terminal View (Attachment 2 Format)
  timeframe: {
    en: 'Timeframe',
    bn: 'টাইমফ্রেম',
  },
  candles: {
    en: 'Candles',
    bn: 'ক্যান্ডেলস্টিক',
  },
  indicators: {
    en: 'Indicators',
    bn: 'ইন্ডিকেটর',
  },
  twoWeekHighLow: {
    en: '2 Week High/Low',
    bn: '২ সপ্তাহের সর্বোচ্চ/সর্বনিম্ন',
  },
  twoWeekTenDays: {
    en: '2 Week High/Low (10 Trading Days)',
    bn: '২ সপ্তাহের সর্বোচ্চ/সর্বনিম্ন (১০ দিন)',
  },
  twoWeekHigh: {
    en: '2-Week High',
    bn: '২-সপ্তাহের সর্বোচ্চ',
  },
  twoWeekLow: {
    en: '2-Week Low',
    bn: '২-সপ্তাহের সর্বনিম্ন',
  },
  twoWeekMid: {
    en: 'Rolling Midpoint Pivot',
    bn: 'রোলিং মধ্যবিন্দু পিভট',
  },
  distance: {
    en: 'Distance',
    bn: 'দূরত্ব / ব্যবধান',
  },
  breakoutStatus: {
    en: 'Breakout Status',
    bn: 'ব্রেকআউট অবস্থা',
  },
  skillVerify: {
    en: 'Verify Strategy',
    bn: 'দক্ষতা যাচাই',
  },
  saveChart: {
    en: 'Save',
    bn: 'সংরক্ষণ করুন',
  },
  currentShare: {
    en: 'Current Stock',
    bn: 'বর্তমান শেয়ার',
  },
  statistics: {
    en: 'Statistics',
    bn: 'পরিসংখ্যান',
  },
  openingPrice: {
    en: 'Open Price',
    bn: 'ওপেনিং প্রাইস',
  },
  highestPrice: {
    en: 'High',
    bn: 'সর্বোচ্চ',
  },
  lowestPrice: {
    en: 'Low',
    bn: 'সর্বনিম্ন',
  },
  prevClose: {
    en: 'Prev. Close',
    bn: 'আগের দিনের ক্লোজিং',
  },
  valueMn: {
    en: 'Value (Mn)',
    bn: 'মূল্য (মিলিয়ন)',
  },
  average: {
    en: 'Average',
    bn: 'গড়',
  },
  change: {
    en: 'Change',
    bn: 'পরিবর্তন',
  },
  marketDepth: {
    en: 'Market Depth',
    bn: 'মার্কেট ডেপথ',
  },
  buyers: {
    en: 'Buyers (Bid)',
    bn: 'ক্রেতা (বায়)',
  },
  sellers: {
    en: 'Sellers (Ask)',
    bn: 'বিক্রেতা (সেল)',
  },
  notApplicable: {
    en: 'Not Applicable (Benchmark)',
    bn: 'প্রযোজ্য নয় (সূচক)',
  },
  patternAnalysis: {
    en: 'Indicators & Pattern Analysis',
    bn: 'ইন্ডিকেটর ও প্যাটার্ন অ্যানালাইসিস',
  },

  // Payment Gateway Site
  paymentSiteTitle: {
    en: 'DSE Terminal Subscription & Payment Gateway',
    bn: 'ডিএসই টার্মিনাল সাবস্ক্রিপশন ও পেমেন্ট পোর্টাল',
  },
  paymentSiteSubtitle: {
    en: 'Pay securely using bKash Personal Send Money or Visa/Mastercard/Amex Debit/Credit Card.',
    bn: 'বিকাশ সেন্ড মানি অথবা ভিসা/মাস্টারকার্ড/অ্যামেক্স কার্ডের মাধ্যমে সহজে সাবস্ক্রিপশন নিন।',
  },
  ownerExemptNotice: {
    en: 'Owner Account Notice: shahanul.islam@gmail.com is exempt from subscription payments and has permanent VIP access.',
    bn: 'টার্মিনাল মালিক বিজ্ঞপ্তি: shahanul.islam@gmail.com এর জন্য কোনো পেমেন্ট প্রযোজ্য নয়; চিরস্থায়ী ভিআইপি এক্সেস সক্রিয়।',
  },
  payWithBkash: {
    en: 'Pay with bKash (Send Money)',
    bn: 'বিকাশ সেন্ড মানি পেমেন্ট',
  },
  payWithBankCard: {
    en: 'Pay with Bank Card (Debit / Credit)',
    bn: 'ব্যাংক কার্ড পেমেন্ট (ডেবিট/ক্রেডিট)',
  },
  officialBkashNumber: {
    en: 'Official bKash Personal Number',
    bn: 'অফিসিয়াল বিকাশ ব্যক্তিগত নম্বর',
  },
  copyNumber: {
    en: 'Copy Number',
    bn: 'নম্বর কপি করুন',
  },
  copied: {
    en: 'Copied!',
    bn: 'কপি হয়েছে!',
  },
  senderWalletNumber: {
    en: 'Your bKash Account Number',
    bn: 'আপনার বিকাশ অ্যাকাউন্ট নম্বর',
  },
  transactionIdTrx: {
    en: 'bKash Transaction ID (TrxID)',
    bn: 'বিকাশ ট্রানজ্যাকশন আইডি (TrxID)',
  },
  submitPaymentVerification: {
    en: 'Submit for Verification',
    bn: 'যাচাইয়ের জন্য জমা দিন',
  },
  cardHolderName: {
    en: 'Cardholder Full Name',
    bn: 'কার্ডধারীর পূর্ণ নাম',
  },
  cardNumber: {
    en: '16-Digit Card Number',
    bn: '১৬-সংখ্যার কার্ড নম্বর',
  },
  cardExpiry: {
    en: 'Expiry (MM/YY)',
    bn: 'মেয়াদ (MM/YY)',
  },
  cvv: {
    en: 'CVV / CVC',
    bn: 'সিভিভি (CVV)',
  },
  issuingBank: {
    en: 'Issuing Bank',
    bn: 'ইস্যুকারী ব্যাংক',
  },
  payNow: {
    en: 'Pay Securely Now',
    bn: 'নিরাপদে এখনই পে করুন',
  },

  // Subscription Approval Panel
  approvalDeskTitle: {
    en: 'Subscription Payment Verification & Approval Desk',
    bn: 'সাবস্ক্রিপশন পেমেন্ট যাচাই ও অনুমোদন ডেস্ক',
  },
  approvalDeskSubtitle: {
    en: 'Terminal Administrator portal for verifying bKash and Card transactions and granting subscriber access.',
    bn: 'বিকাশ ও কার্ড ট্রানজ্যাকশন যাচাইপূর্বক গ্রাহকদের সাবস্ক্রিপশন সক্রিয় করার অ্যাডমিন পোর্টাল।',
  },
  pendingVerifications: {
    en: 'Pending Verifications',
    bn: 'অপেক্ষমাণ যাচাইকরণ',
  },
  activeSubscribers: {
    en: 'Active Subscribers',
    bn: 'সক্রিয় গ্রাহক',
  },
  totalApprovedRevenue: {
    en: 'Total Approved Revenue',
    bn: 'মোট অনুমোদিত আয়',
  },
  approveSubscription: {
    en: 'Approve',
    bn: 'অনুমোদন দিন',
  },
  declineSubscription: {
    en: 'Decline',
    bn: 'বাতিল করুন',
  },
  directManualGrant: {
    en: 'Direct Manual Subscription Grant (By Email ID)',
    bn: 'ইমেইল ঠিকানায় সরাসরি সাবস্ক্রিপশন প্রদান',
  },
  grantSubscriptionAccess: {
    en: 'Grant Subscription Access',
    bn: 'সাবস্ক্রিপশন এক্সেস প্রদান করুন',
  },

  // Subscription Lock View / Paywall
  subscriberOnlyFacility: {
    en: 'Exclusive Subscriber Facility',
    bn: 'অনুমোদিত গ্রাহকদের জন্য সংরক্ষিত',
  },
  unlockFeature: {
    en: 'Unlock Advanced Terminal Feature',
    bn: 'উন্নত টার্মিনাল সুবিধা আনলক করুন',
  },
  paywallExplanation: {
    en: 'Without ID and active subscription, you can view only the Market Overview. Subscribe via bKash or Bank Card to unlock all technical indicators, scanners, long-term models, and order books.',
    bn: 'আইডি ও সক্রিয় সাবস্ক্রিপশন ছাড়া শুধুমাত্র বাজার ওভারভিউ দেখা যাবে। সকল টেকনিক্যাল ইন্ডিকেটর, স্ক্যানার ও দীর্ঘমেয়াদী মডেল আনলক করতে বিকাশ বা কার্ডের মাধ্যমে সাবস্ক্রাইব করুন।',
  },
  goToPaymentPortal: {
    en: 'Go to Payment Portal (bKash & Card)',
    bn: 'পেমেন্ট পোর্টালে যান (বিকাশ ও কার্ড)',
  },

  // Common UI Actions
  search: {
    en: 'Search',
    bn: 'অনুসন্ধান',
  },
  filter: {
    en: 'Filter',
    bn: 'ফিল্টার',
  },
  all: {
    en: 'All',
    bn: 'সকল',
  },
  settings: {
    en: 'Settings',
    bn: 'সেটিংস',
  },
  selectLanguage: {
    en: 'Language / ভাষা',
    bn: 'ভাষা / Language',
  },
  englishOption: {
    en: 'English (US)',
    bn: 'English (ইংরেজি)',
  },
  banglaOption: {
    en: 'বাংলা (Bangla)',
    bn: 'বাংলা (Bengali)',
  },
  close: {
    en: 'Close',
    bn: 'বন্ধ করুন',
  },
  apply: {
    en: 'Apply',
    bn: 'প্রয়োগ করুন',
  },
  reset: {
    en: 'Reset',
    bn: 'রিসেট',
  },
  success: {
    en: 'Success',
    bn: 'সফল',
  },
  status: {
    en: 'Status',
    bn: 'অবস্থা',
  },
  date: {
    en: 'Date',
    bn: 'তারিখ',
  },
};

export function getTranslation(key: string, lang: Language, fallback?: string): string {
  if (TRANSLATIONS[key] && TRANSLATIONS[key][lang]) {
    return TRANSLATIONS[key][lang];
  }
  return fallback || key;
}
