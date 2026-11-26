/**
 * AI Provider Types for DSE Smart Analyst AI
 * Supports GPT-6.1 Sol (High-Reasoning Architecture), Gemini 3.8 Flash, and Dual-AI Consensus Comparison
 */

export type AiProvider = 'gemini' | 'chatgpt' | 'dual_consensus';

export type ReasoningEffortLevel = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export type FalseBreakoutClassification =
  | 'CONFIRMED_BREAKOUT'
  | 'EARLY_SETUP'
  | 'POTENTIAL_FALSE_BREAKOUT'
  | 'BULL_TRAP_RISK'
  | 'AVOID'
  | 'NO_TRADE';

export interface StructuredAiThesis {
  rating: 'STRONG_BUY' | 'ACCUMULATE' | 'HOLD_WATCHLIST' | 'TRIM_PROFIT' | 'AVOID';
  confidencePct: number;
  // Specific trading price levels for gaining profit
  preferredBuyPrice: number;
  entryZoneMin: number;
  entryZoneMax: number;
  targetPrice1: number; // Conservative Target (+5% to +8%)
  targetPrice2: number; // Base-Case Target (+10% to +15%)
  targetPrice3?: number; // Optimistic Extension (+18% to +25%+)
  stopLossPrice: number;
  invalidationPrice: number;
  expectedProfitPct: number;
  expectedLossPct: number;
  riskRewardRatio: string;
  expectedHoldingDays: string;
  estimatedTradingSessions: number;
  targetProbabilityPct: number;
  // False Breakout & Bull-Trap Assessment
  falseBreakoutStatus: FalseBreakoutClassification;
  falseBreakoutRiskScore: number; // 0-100 (0-20 Low, 21-40 Moderate, 41-60 Elevated, 61-100 High Risk)
  falseBreakoutWarningSignals: string[];
  // Qualitative & Quantitative Syntheses
  summary: string;
  keyCatalysts: string[];
  downsideRisks: string[];
  executionTactics: string[];
  dseCircuitNotice: string;
}

export interface AiReasoningTelemetry {
  model: string;
  reasoningEffort: ReasoningEffortLevel;
  apiProtocol: 'responses_api' | 'chat_completions' | 'deterministic_emulation';
  executionLatencyMs: number;
  reasoningTokens?: number;
  totalTokens?: number;
  isFallback: boolean;
  fallbackReason?: string;
}

export interface ChatGptStockAnalysisResponse {
  success: boolean;
  provider: 'chatgpt';
  model: string;
  tradingCode: string;
  companyName: string;
  analysisText: string;
  structuredThesis: StructuredAiThesis;
  isLiveApi: boolean;
  timestamp: string;
  telemetry?: AiReasoningTelemetry;
}

export interface DualAiComparison {
  tradingCode: string;
  companyName: string;
  consensusRating: 'STRONG_BUY' | 'ACCUMULATE' | 'HOLD_WATCHLIST' | 'AVOID' | 'DIVERGENT';
  consensusScore: number; // 0-100%
  agreementLevel: 'HIGH_CONSENSUS' | 'MODERATE_ALIGNMENT' | 'DIVERGENT';
  blendedTargetPrice: number;
  blendedStopLoss: number;
  blendedExpectedReturnPct: number;
  targetProbabilityPct: number;
  falseBreakoutConsensus: FalseBreakoutClassification;
  gemini: {
    model: string;
    rating: string;
    targetPrice: number;
    stopLoss: number;
    summary: string;
    isLive: boolean;
  };
  chatgpt: {
    model: string;
    rating: string;
    targetPrice: number;
    stopLoss: number;
    summary: string;
    isLive: boolean;
    reasoningEffort?: string;
  };
  consensusVerdict: string;
  divergenceNotes: string[];
}
