export type MarketView = 'bullish' | 'bearish' | 'big_move' | 'range_bound';

export type PredictionOption = 'Above' | 'Below' | 'Big Move' | 'Between';

export type RiskTier = 'Defensive' | 'Moderate' | 'Aggressive';

export type StrategyDirectionType = 'Directional' | 'Non-Directional';

export interface UnderlyingInstrument {
  symbol: string;
  name: string;
  spot: number;
  changePct: number;
  lotSize: number;
  strikeStep: number;
  defaultIvPct: number;
  category: 'Index' | 'F&O Stock';
  sector: string;
  catalystNote: string;
}

export interface OptionLeg {
  id: string;
  side: 'BUY' | 'SELL';
  optionType: 'CE' | 'PE';
  strike: number;
  lots: number;
  lotSize: number;
  /** Theoretical Black-Scholes price per share in INR */
  bsPrice: number;
  /** Intrinsic value per share in INR */
  intrinsic: number;
  /** Time value per share in INR */
  timeValue: number;
  delta: number;
  gamma: number;
  thetaDaily: number;
  vegaPerPct: number;
  itmProb: number;
  expiryLabel: string;
}

export interface PayoffPoint {
  spot: number;
  expiryPnl: number;
  t0Pnl: number;
}

export interface OptionStrategyResult {
  id: string;
  name: string;
  riskTier: RiskTier;
  directionType: StrategyDirectionType;
  categoryTag: string;
  summary: string;
  rationale: string;
  bookReference: string;
  legs: OptionLeg[];
  /** Positive = Net Credit received per share; Negative = Net Debit paid per share */
  netCashflowPerShare: number;
  /** Total initial credit (+) or debit (-) for all lots in INR */
  netCashflowTotal: number;
  isCredit: boolean;
  maxProfitInr: number | null; // null = Unlimited
  maxLossInr: number | null; // null = Unlimited
  breakevens: number[];
  probabilityOfProfitPct: number;
  estMarginInr: number;
  riskRewardLabel: string;
  netGreeks: {
    delta: number;
    gamma: number;
    thetaDaily: number;
    vegaPerPct: number;
  };
  payoffCurve: PayoffPoint[];
}

export interface StrategyBuilderParams {
  instrument: UnderlyingInstrument;
  view: MarketView;
  targetPrice: number;
  lowerLimit: number;
  upperLimit: number;
  daysToExpiry: number;
  expiryLabel: string;
  ivPct: number;
  riskFreeRatePct: number;
  lots: number;
}

export interface RagCitation {
  bookTitle: string;
  author: string;
  page: number;
  excerpt: string;
  currencyNote: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  citations?: RagCitation[];
  suggestedStep?: 'view' | 'target' | 'limits' | 'strategies' | 'qa';
}
