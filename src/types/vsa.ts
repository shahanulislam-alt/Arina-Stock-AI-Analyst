import { DseCategory, DseSector } from './dse.js';

export type BuyerClassification = 'INSTITUTIONAL' | 'GAMBLER_SYNDICATE' | 'NEUTRAL';
export type VsaRiskRating = 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';

export interface VsaStockAnalysis {
  ticker: string;
  companyName: string;
  sector: DseSector;
  category: DseCategory;
  currentPrice: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  avgVolume20: number;
  volume_factor: number; // VF = Current Volume / 20-Day SMA Volume
  paidUpCapitalMn: number;
  freeFloatPct: number;
  pe: number;
  eps: number;
  nav: number;
  obvSlope: 'Rising' | 'Falling' | 'Neutral';
  blockMarketTurnoverMn: number;
  institutionalHoldingPct: number;
  institutionalHoldingTrend: 'RISING' | 'STABLE' | 'DECLINING';
  buyer_classification: BuyerClassification;
  confidence_score: number; // 0-100
  vsa_signal: string;
  risk_rating: VsaRiskRating;
  key_reasons: string[];
  actionable_alert: string;
}

export interface VsaSummaryMetrics {
  totalAnalyzed: number;
  institutionalCount: number;
  syndicateCount: number;
  neutralCount: number;
  extremeRiskCount: number;
  avgVolumeFactor: number;
  topVolumeSpike: VsaStockAnalysis | null;
  topInstitutionalPicks: VsaStockAnalysis[];
  topSyndicateAlerts: VsaStockAnalysis[];
}
