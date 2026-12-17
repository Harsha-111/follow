export type EntityKind = 'celebrity' | 'mutual_fund' | 'politician';

export type TransactionAction = 'FRESH BUY' | 'ADD' | 'TRIM' | 'EXIT';

export type NavSection =
  | 'all'
  | 'investors'
  | 'funds'
  | 'politicians'
  | 'bulk_deals'
  | 'options_lab';

export interface SectorAllocation {
  sector: string;
  pct: number;
}

export interface HoldingItem {
  id: string;
  company: string;
  ticker: string;
  exchange: 'NSE' | 'BSE' | 'AMFI' | 'NASDAQ';
  sector: string;
  weightPct: number;
  momDeltaPct: number;
  stakePct?: number;
  valueCr: number;
  currentPriceInr: number;
  note?: string;
}

export interface MarketTransaction {
  id: string;
  entityId: string;
  company: string;
  ticker: string;
  exchange: 'NSE' | 'BSE' | 'AMFI' | 'NASDAQ';
  sector: string;
  action: TransactionAction;
  prevWeightOrStakePct: number;
  newWeightOrStakePct: number;
  isStakePct: boolean;
  estValueCr: number;
  avgPriceInr: number;
  estShares: number;
  filingDate: string;
  filingSource: string;
  rationaleNote: string;
}

export interface TrackedEntity {
  id: string;
  name: string;
  shortName: string;
  monogram: string;
  photoUrl?: string;
  accentColor: string;
  kind: EntityKind;
  amcOrFirm: string;
  category: string;
  managerOrPrincipal: string;
  aumOrNetWorthCr: number;
  disclosedHoldingsCount: number;
  disclosureCadence: string;
  sourceAttribution: string;
  lastUpdated: string;
  strategyThesis: string;
  styleTags: string[];
  oneYearReturnPct?: number;
  threeYearCagrPct?: number;
  sectorBreakdown: SectorAllocation[];
  topHoldings: HoldingItem[];
}

export interface NewspaperBulkDeal {
  id: string;
  date: string;
  exchange: 'NSE' | 'BSE';
  dealType: 'Bulk Deal' | 'Block Deal';
  company: string;
  ticker: string;
  clientName: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  avgPriceInr: number;
  valueCr: number;
  equityPct: number;
  newspaperSource: 'The Economic Times' | 'Mint' | 'Business Standard' | 'Moneycontrol';
  headline: string;
  linkedArticleId: string;
}

export interface MarketArticle {
  id: string;
  publication: 'The Economic Times' | 'Mint' | 'Business Standard' | 'Moneycontrol';
  publishedDate: string;
  category: string;
  title: string;
  summary: string;
  fullBrief: string[];
  relatedTickers: string[];
  relatedBulkDealIds: string[];
  readMinutes: number;
}

export interface FollowedAllocation {
  entityId: string;
  allocationInr: number;
  autoSyncOnFiling: boolean;
  followedAt: string;
}
