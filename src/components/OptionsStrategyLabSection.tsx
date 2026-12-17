import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  LineChart,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MarketArticle,
  NewspaperBulkDeal,
} from '../types/market';
import {
  MarketView,
  OptionStrategyResult,
  PredictionOption,
  RiskTier,
  StrategyDirectionType,
  UnderlyingInstrument,
} from '../types/options';
import {
  EXPIRY_DATES,
  OPTIONS_INSTRUMENTS,
  generateOptionStrategies,
  roundToStrikeStep,
} from '../utils/blackScholes';
import { formatInr } from '../utils/formatters';
import { OptionsVoiceChatbot, UiPatchPayload } from './OptionsVoiceChatbot';
import { PayoffChart } from './PayoffChart';

interface OptionsStrategyLabSectionProps {
  bulkDeals: NewspaperBulkDeal[];
  articles: MarketArticle[];
}

const PREDICTION_TO_VIEW: Record<PredictionOption, MarketView> = {
  Above: 'bullish',
  Below: 'bearish',
  'Big Move': 'big_move',
  Between: 'range_bound',
};

const VIEW_TO_PREDICTION: Record<MarketView, PredictionOption> = {
  bullish: 'Above',
  bearish: 'Below',
  big_move: 'Big Move',
  range_bound: 'Between',
};

const RISK_BADGE_STYLES: Record<RiskTier, string> = {
  Defensive: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Moderate: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Aggressive: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

export function OptionsStrategyLabSection({
  bulkDeals,
  articles,
}: OptionsStrategyLabSectionProps) {
  const [selectedSymbol, setSelectedSymbol] = useState<string>('NIFTY');
  const [stockMenuOpen, setStockMenuOpen] = useState(false);
  const [stockFilter, setStockFilter] = useState('');
  const [showCatalystStrip, setShowCatalystStrip] = useState(false);

  const [predictionOpen, setPredictionOpen] = useState(false);
  const [hasSelectedPrediction, setHasSelectedPrediction] = useState(true);
  const [view, setView] = useState<MarketView>('range_bound');

  const instrument: UnderlyingInstrument = useMemo(
    () =>
      OPTIONS_INSTRUMENTS.find((i) => i.symbol === selectedSymbol) ??
      OPTIONS_INSTRUMENTS[0],
    [selectedSymbol]
  );

  const [targetPrice, setTargetPrice] = useState<number>(25666);
  const [lowerLimit, setLowerLimit] = useState<number>(25400);
  const [upperLimit, setUpperLimit] = useState<number>(25950);
  const [expiryIdx, setExpiryIdx] = useState<number>(0);

  // Filters & Black-Scholes parameters
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [ivPct, setIvPct] = useState<number>(instrument.defaultIvPct);
  const [riskFreeRatePct, setRiskFreeRatePct] = useState<number>(6.8);
  const [lots, setLots] = useState<number>(1);
  const [tierFilter, setTierFilter] = useState<'All' | RiskTier>('All');
  const [directionFilter, setDirectionFilter] = useState<'All' | StrategyDirectionType>('All');

  // Committed builder state triggered on initial load or "Go" button
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>('iron-condor');
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);
  const [ragStatus, setRagStatus] = useState<{ online: boolean; vectorCount: number }>({
    online: false,
    vectorCount: 0,
  });

  // Fetch ChromaDB health once
  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.ok) {
          setRagStatus({ online: true, vectorCount: data.vectorCount ?? 0 });
        }
      })
      .catch(() => {
        // Keep offline badge
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const syncBoundsForInstrument = useCallback(
    (inst: UnderlyingInstrument, nextView: MarketView) => {
      const step = inst.strikeStep;
      setIvPct(inst.defaultIvPct);
      if (nextView === 'bullish') {
        setTargetPrice(roundToStrikeStep(inst.spot * 1.02, step));
      } else if (nextView === 'bearish') {
        setTargetPrice(roundToStrikeStep(inst.spot * 0.98, step));
      } else {
        setTargetPrice(Math.round(inst.spot));
        setLowerLimit(roundToStrikeStep(inst.spot * 0.988, step));
        setUpperLimit(roundToStrikeStep(inst.spot * 1.012, step));
      }
    },
    []
  );

  const handleSelectInstrument = (sym: string) => {
    const nextInst =
      OPTIONS_INSTRUMENTS.find((i) => i.symbol === sym) ?? OPTIONS_INSTRUMENTS[0];
    setSelectedSymbol(nextInst.symbol);
    setStockMenuOpen(false);
    setStockFilter('');
    syncBoundsForInstrument(nextInst, view);
  };

  const handleSelectPrediction = (pred: PredictionOption) => {
    const nextView = PREDICTION_TO_VIEW[pred];
    setView(nextView);
    setHasSelectedPrediction(true);
    setPredictionOpen(false);
    syncBoundsForInstrument(instrument, nextView);
  };

  const expiry = EXPIRY_DATES[expiryIdx] ?? EXPIRY_DATES[0];

  const allStrategies: OptionStrategyResult[] = useMemo(
    () =>
      generateOptionStrategies({
        instrument,
        view,
        targetPrice,
        lowerLimit,
        upperLimit,
        daysToExpiry: expiry.days,
        expiryLabel: expiry.label,
        ivPct,
        riskFreeRatePct,
        lots,
      }),
    [instrument, view, targetPrice, lowerLimit, upperLimit, expiry, ivPct, riskFreeRatePct, lots]
  );

  const filteredStrategies = useMemo(() => {
    return allStrategies.filter((s) => {
      if (tierFilter !== 'All' && s.riskTier !== tierFilter) return false;
      if (directionFilter !== 'All' && s.directionType !== directionFilter) return false;
      return true;
    });
  }, [allStrategies, tierFilter, directionFilter]);

  const activeStrategy = useMemo(() => {
    return (
      filteredStrategies.find((s) => s.id === selectedStrategyId) ??
      filteredStrategies[0] ??
      allStrategies[0]
    );
  }, [filteredStrategies, allStrategies, selectedStrategyId]);

  const handleApplyUiPatch = useCallback(
    (patch: UiPatchPayload) => {
      let currentInst = instrument;
      if (patch.symbol) {
        const found = OPTIONS_INSTRUMENTS.find(
          (i) => i.symbol.toUpperCase() === patch.symbol?.toUpperCase()
        );
        if (found) {
          currentInst = found;
          setSelectedSymbol(found.symbol);
          setIvPct(found.defaultIvPct);
        }
      }
      if (patch.view) {
        setView(patch.view);
        setHasSelectedPrediction(true);
        if (!patch.targetPrice && !patch.lowerLimit && !patch.upperLimit) {
          syncBoundsForInstrument(currentInst, patch.view);
        }
      }
      if (typeof patch.targetPrice === 'number' && patch.targetPrice > 0) {
        setTargetPrice(Math.round(patch.targetPrice));
      }
      if (typeof patch.lowerLimit === 'number' && patch.lowerLimit > 0) {
        setLowerLimit(Math.round(patch.lowerLimit));
      }
      if (typeof patch.upperLimit === 'number' && patch.upperLimit > 0) {
        setUpperLimit(Math.round(patch.upperLimit));
      }
    },
    [instrument, syncBoundsForInstrument]
  );

  const marketContextText = useMemo(() => {
    const instLines = OPTIONS_INSTRUMENTS.map(
      (i) =>
        `${i.symbol} (${i.name}): ₹${i.spot} (${i.changePct >= 0 ? '+' : ''}${i.changePct}%), IV ${i.defaultIvPct}%, Lot ${i.lotSize}. Catalyst: ${i.catalystNote}`
    ).join('\n');
    const dealLines = bulkDeals
      .slice(0, 6)
      .map(
        (d) =>
          `${d.ticker} ${d.side} Bulk Deal by ${d.clientName} @ ₹${d.avgPriceInr} (₹${d.valueCr} Cr): ${d.headline}`
      )
      .join('\n');
    const articleLines = articles
      .slice(0, 4)
      .map((a) => `${a.title}: ${a.summary}`)
      .join('\n');
    return `LIVE INSTRUMENTS:\n${instLines}\n\nRECENT BULK DEALS:\n${dealLines}\n\nMARKET BRIEFS:\n${articleLines}`;
  }, [bulkDeals, articles]);

  const filteredStockList = useMemo(() => {
    const q = stockFilter.trim().toLowerCase();
    if (!q) return OPTIONS_INSTRUMENTS;
    return OPTIONS_INSTRUMENTS.filter(
      (i) =>
        i.symbol.toLowerCase().includes(q) ||
        i.name.toLowerCase().includes(q) ||
        i.sector.toLowerCase().includes(q)
    );
  }, [stockFilter]);

  const showRangeInputs = view === 'range_bound' || view === 'big_move';

  return (
    <section aria-label="Options Strategy Lab and Voice Strategist" className="space-y-6">
      {/* Section Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#0F172A] to-slate-900 border border-slate-800 p-5 sm:p-6 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Black-Scholes Pricing · ChromaDB Book RAG · Voice AI</span>
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Indian F&amp;O Options Strategy Lab &amp; Voice Strategist
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">
              Build directional &amp; non-directional strategies (Spreads, Butterflies, Iron Condors, Straddles) priced with Black-Scholes in <strong className="text-white">INR (₹)</strong>, or speak directly with the RAG-grounded voice assistant trained on Natenberg &amp; Moonmoon Biswas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="px-3 py-2 rounded-xl bg-[#080D1A] border border-slate-800 text-xs font-mono">
              <span className="text-slate-400">NIFTY 50: </span>
              <span className="text-white font-bold">₹25,666.70</span>{' '}
              <span className="text-rose-400 font-semibold">-0.90%</span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#080D1A] border border-slate-800 text-xs font-mono">
              <span className="text-slate-400">Model: </span>
              <span className="text-emerald-400 font-semibold">Black-Scholes</span>
            </div>
          </div>
        </div>
      </div>

      {/* Screenshot-Style Horizontal Strategy Builder Bar */}
      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4 sm:p-5 shadow-lg space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {/* 1. Stock Name */}
          <div className="lg:col-span-3 relative">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
              Stock Name
            </label>
            <div className="flex items-center bg-[#080D1A] border border-slate-700 rounded-xl px-3 py-2 gap-2 focus-within:ring-2 focus-within:ring-sky-500/70">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <button
                type="button"
                onClick={() => {
                  setStockMenuOpen((o) => !o);
                  setPredictionOpen(false);
                }}
                className="flex-1 text-left flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white truncate"
              >
                <span>{instrument.symbol}</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {instrument.spot.toFixed(2)}
                </span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    instrument.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {instrument.changePct >= 0 ? '+' : ''}
                  {instrument.changePct.toFixed(2)}%
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowCatalystStrip((v) => !v)}
                title="Toggle underlying catalyst & volatility summary"
                className={`p-1 rounded-md border transition-colors shrink-0 ${
                  showCatalystStrip
                    ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                    : 'bg-slate-900 border-sky-500/50 text-sky-400 hover:bg-sky-500/10'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
              </button>
            </div>

            {stockMenuOpen && (
              <div className="absolute left-0 right-0 mt-1.5 z-30 rounded-xl bg-[#0F172A] border border-slate-700 shadow-2xl p-2 space-y-1.5">
                <input
                  type="text"
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value)}
                  placeholder="Filter NIFTY, RELIANCE, TITAN..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#080D1A] border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-800/70">
                  {filteredStockList.map((item) => (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => handleSelectInstrument(item.symbol)}
                      className={`w-full px-2.5 py-2 text-left rounded-lg flex items-center justify-between text-xs hover:bg-slate-800 transition-colors ${
                        item.symbol === instrument.symbol ? 'bg-sky-500/15 text-sky-300' : 'text-slate-200'
                      }`}
                    >
                      <div>
                        <div className="font-semibold">{item.symbol}</div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[140px]">
                          {item.name}
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div>₹{item.spot.toLocaleString('en-IN')}</div>
                        <div
                          className={`text-[10px] ${
                            item.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {item.changePct >= 0 ? '+' : ''}
                          {item.changePct.toFixed(2)}%
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2. Prediction (Select / Above / Between / Below / Big Move) */}
          <div className="lg:col-span-2 relative">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
              Prediction
            </label>
            <button
              type="button"
              onClick={() => {
                setPredictionOpen((o) => !o);
                setStockMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#080D1A] border text-xs sm:text-sm font-medium transition-colors ${
                predictionOpen
                  ? 'border-sky-500 ring-2 ring-sky-500/40 text-white'
                  : 'border-slate-700 text-slate-100 hover:border-slate-600'
              }`}
            >
              <span>
                {hasSelectedPrediction ? VIEW_TO_PREDICTION[view] : 'Select'}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${
                  predictionOpen ? 'rotate-180 text-sky-400' : ''
                }`}
              />
            </button>

            {predictionOpen && (
              <div className="absolute left-0 right-0 mt-1.5 z-30 rounded-xl bg-[#0F172A] border border-slate-700 shadow-2xl overflow-hidden divide-y divide-slate-800">
                {(
                  [
                    { pred: 'Above' as PredictionOption, desc: 'Bullish' },
                    { pred: 'Between' as PredictionOption, desc: 'Neutral & Range Bound' },
                    { pred: 'Below' as PredictionOption, desc: 'Bearish' },
                    { pred: 'Big Move' as PredictionOption, desc: 'Big Move Either Way' },
                  ]
                ).map((opt) => {
                  const active = VIEW_TO_PREDICTION[view] === opt.pred;
                  return (
                    <button
                      key={opt.pred}
                      type="button"
                      onClick={() => handleSelectPrediction(opt.pred)}
                      className={`w-full px-3 py-2.5 text-left text-xs flex items-center justify-between hover:bg-slate-800 transition-colors ${
                        active ? 'bg-sky-500/15 text-sky-300 font-semibold' : 'text-slate-200'
                      }`}
                    >
                      <span>{opt.pred}</span>
                      <span className="text-[10px] text-slate-400">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Target Price OR Lower/Upper Limits */}
          {!showRangeInputs ? (
            <div className="lg:col-span-3">
              <label
                htmlFor="options-target-price"
                className="block text-[11px] font-semibold text-slate-400 mb-1.5"
              >
                {instrument.symbol} Target
              </label>
              <input
                id="options-target-price"
                type="number"
                step={instrument.strikeStep}
                value={targetPrice}
                onChange={(e) => setTargetPrice(Number(e.target.value) || instrument.spot)}
                className="w-full px-3 py-2 rounded-xl bg-[#080D1A] border border-slate-700 text-xs sm:text-sm font-mono font-semibold text-white focus:outline-none focus:ring-2 focus:ring-sky-500/60 tabular-nums"
              />
            </div>
          ) : (
            <div className="lg:col-span-3 grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="options-lower-limit"
                  className="block text-[11px] font-semibold text-slate-400 mb-1.5"
                >
                  Lower Limit
                </label>
                <input
                  id="options-lower-limit"
                  type="number"
                  step={instrument.strikeStep}
                  value={lowerLimit}
                  onChange={(e) => setLowerLimit(Number(e.target.value) || instrument.spot * 0.98)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#080D1A] border border-slate-700 text-xs sm:text-sm font-mono font-semibold text-white focus:outline-none focus:ring-2 focus:ring-sky-500/60 tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="options-upper-limit"
                  className="block text-[11px] font-semibold text-slate-400 mb-1.5"
                >
                  Upper Limit
                </label>
                <input
                  id="options-upper-limit"
                  type="number"
                  step={instrument.strikeStep}
                  value={upperLimit}
                  onChange={(e) => setUpperLimit(Number(e.target.value) || instrument.spot * 1.02)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#080D1A] border border-slate-700 text-xs sm:text-sm font-mono font-semibold text-white focus:outline-none focus:ring-2 focus:ring-sky-500/60 tabular-nums"
                />
              </div>
            </div>
          )}

          {/* 4. Target Date */}
          <div className="lg:col-span-2">
            <label
              htmlFor="options-target-date"
              className="block text-[11px] font-semibold text-slate-400 mb-1.5"
            >
              Target Date
            </label>
            <select
              id="options-target-date"
              value={expiryIdx}
              onChange={(e) => setExpiryIdx(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#080D1A] border border-slate-700 text-xs sm:text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-sky-500/60"
            >
              {EXPIRY_DATES.map((d, idx) => (
                <option key={d.label} value={idx}>
                  {d.label} ({d.days}d)
                </option>
              ))}
            </select>
          </div>

          {/* 5. Filters + Go */}
          <div className="lg:col-span-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFiltersOpen((f) => !f)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors ${
                filtersOpen
                  ? 'bg-sky-500/15 border-sky-500 text-sky-300'
                  : 'bg-[#080D1A] border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedStrategyId(allStrategies[0]?.id ?? '');
              }}
              className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#080D1A] text-xs sm:text-sm font-bold shadow-sm transition-colors"
            >
              Go
            </button>
          </div>
        </div>

        {/* Optional Underlying Catalyst Strip */}
        {showCatalystStrip && (
          <div className="rounded-xl bg-[#080D1A] border border-sky-500/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <div className="font-semibold text-sky-300">
                {instrument.name} ({instrument.sector}) · Lot Size: {instrument.lotSize}
              </div>
              <p className="text-slate-300">{instrument.catalystNote}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setPendingChatPrompt(
                  `Why is ${instrument.symbol} (${instrument.name}) moving in price right now and what option strategy suits it?`
                )
              }
              className="px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 hover:bg-sky-500/25 font-semibold whitespace-nowrap shrink-0"
            >
              Ask Voice AI Why →
            </button>
          </div>
        )}

        {/* Filters & Black-Scholes Calibration Drawer */}
        {filtersOpen && (
          <div className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Risk Level</label>
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value as 'All' | RiskTier)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#080D1A] border border-slate-700 text-white"
              >
                <option value="All">All (Defensive / Moderate / Aggressive)</option>
                <option value="Defensive">Defensive Only</option>
                <option value="Moderate">Moderate Only</option>
                <option value="Aggressive">Aggressive Only</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Strategy Style</label>
              <select
                value={directionFilter}
                onChange={(e) =>
                  setDirectionFilter(e.target.value as 'All' | StrategyDirectionType)
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#080D1A] border border-slate-700 text-white"
              >
                <option value="All">All (Directional &amp; Non-Directional)</option>
                <option value="Directional">Directional Only</option>
                <option value="Non-Directional">Non-Directional Only</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Implied Volatility (IV %): <span className="text-white font-mono">{ivPct}%</span>
              </label>
              <input
                type="range"
                min={8}
                max={45}
                step={0.5}
                value={ivPct}
                onChange={(e) => setIvPct(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Risk-Free Rate (r %)
              </label>
              <input
                type="number"
                step={0.1}
                min={3}
                max={12}
                value={riskFreeRatePct}
                onChange={(e) => setRiskFreeRatePct(Number(e.target.value) || 6.8)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#080D1A] border border-slate-700 text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Lots (1 Lot = {instrument.lotSize} qty)
              </label>
              <input
                type="number"
                min={1}
                max={25}
                value={lots}
                onChange={(e) => setLots(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#080D1A] border border-slate-700 text-white font-mono"
              />
            </div>
          </div>
        )}
      </div>

      {/* Main Split View: 3 Risk-Tier Strategies + Black-Scholes Breakdown (Left) & Voice Chatbot (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Strategies & Payoff */}
        <div className="lg:col-span-7 space-y-5">
          {/* 3 Risk-Tier Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {filteredStrategies.map((strat) => {
              const isSelected = activeStrategy?.id === strat.id;
              return (
                <div
                  key={strat.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedStrategyId(strat.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedStrategyId(strat.id);
                    }
                  }}
                  className={`rounded-2xl p-4 border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#0F172A] border-emerald-500/70 ring-1 ring-emerald-500/40 shadow-lg'
                      : 'bg-[#0F172A]/80 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                          RISK_BADGE_STYLES[strat.riskTier]
                        }`}
                      >
                        {strat.riskTier}
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {strat.directionType}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-sm font-bold text-white leading-snug">
                        {strat.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        {strat.summary}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="grid grid-cols-2 gap-2 font-mono">
                      <div>
                        <div className="text-[10px] text-slate-500">Max Profit</div>
                        <div className="text-emerald-400 font-bold tabular-nums">
                          {strat.maxProfitInr === null
                            ? 'Unlimited'
                            : formatInr(strat.maxProfitInr)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Max Loss</div>
                        <div className="text-rose-400 font-bold tabular-nums">
                          {strat.maxLossInr === null
                            ? 'Uncapped'
                            : formatInr(strat.maxLossInr)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Win Prob</div>
                        <div className="text-white font-semibold tabular-nums">
                          {strat.probabilityOfProfitPct}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">
                          {strat.isCredit ? 'Net Credit' : 'Net Debit'}
                        </div>
                        <div
                          className={`font-semibold tabular-nums ${
                            strat.isCredit ? 'text-emerald-300' : 'text-sky-300'
                          }`}
                        >
                          {formatInr(Math.abs(strat.netCashflowTotal))}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedStrategyId(strat.id);
                        setPendingChatPrompt(
                          `Explain the ${strat.name} (${strat.riskTier}, ${strat.directionType}) strategy in detail with a step-by-step book example converted into INR (₹) for ${instrument.symbol}.`
                        );
                      }}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-slate-800/90 hover:bg-emerald-500 hover:text-[#080D1A] text-[11px] font-semibold text-emerald-300 transition-colors text-center"
                    >
                      Explain Book Example in ₹ →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Strategy Deep-Dive: Payoff + Black-Scholes Option Legs */}
          {activeStrategy && (
            <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-5 shadow-lg">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3.5 border-b border-slate-800">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                        RISK_BADGE_STYLES[activeStrategy.riskTier]
                      }`}
                    >
                      {activeStrategy.riskTier} Risk
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {activeStrategy.categoryTag}
                    </span>
                    <span className="text-[10px] font-mono text-sky-400">
                      {activeStrategy.bookReference}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">
                    {activeStrategy.name} — {instrument.symbol} ({expiry.fullLabel})
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {activeStrategy.rationale}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="px-3 py-1.5 rounded-xl bg-[#080D1A] border border-slate-800 text-right">
                    <div className="text-[10px] font-mono text-slate-400">Est. Margin</div>
                    <div className="text-xs font-mono font-bold text-white tabular-nums">
                      {formatInr(activeStrategy.estMarginInr)}
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-[#080D1A] border border-slate-800 text-right">
                    <div className="text-[10px] font-mono text-slate-400">Breakeven(s)</div>
                    <div className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                      {activeStrategy.breakevens.length > 0
                        ? activeStrategy.breakevens
                            .map((b) => `₹${b.toLocaleString('en-IN')}`)
                            .join(' · ')
                        : 'N/A'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Payoff Chart */}
              <PayoffChart
                points={activeStrategy.payoffCurve}
                spotPrice={instrument.spot}
                targetPrice={targetPrice}
                lowerLimit={lowerLimit}
                upperLimit={upperLimit}
                showRangeLimits={showRangeInputs}
                strategyName={activeStrategy.name}
              />

              {/* Black-Scholes Priced Legs Table */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <LineChart className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Black-Scholes Option Pricing &amp; Greeks (INR)</span>
                  </h4>
                  <div className="text-[11px] font-mono text-slate-400">
                    S = ₹{instrument.spot.toLocaleString('en-IN')} · IV = {ivPct}% · r = {riskFreeRatePct}% · T = {expiry.days}d
                  </div>
                </div>

                <div className="border border-slate-800 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900 text-slate-400 font-mono text-[11px] uppercase">
                      <tr>
                        <th className="py-2 px-3">Side</th>
                        <th className="py-2 px-3">Strike</th>
                        <th className="py-2 px-3">Type</th>
                        <th className="py-2 px-3 text-right">Qty</th>
                        <th className="py-2 px-3 text-right">BS Price (₹)</th>
                        <th className="py-2 px-3 text-right">Delta</th>
                        <th className="py-2 px-3 text-right">Theta/d</th>
                        <th className="py-2 px-3 text-right">Vega</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 font-mono">
                      {activeStrategy.legs.map((leg) => (
                        <tr key={leg.id} className="hover:bg-slate-800/35">
                          <td className="py-2 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                leg.side === 'BUY'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-rose-500/15 text-rose-300'
                              }`}
                            >
                              {leg.side === 'BUY' ? (
                                <ArrowUpRight className="w-3 h-3" />
                              ) : (
                                <ArrowDownRight className="w-3 h-3" />
                              )}
                              {leg.side}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-white font-semibold tabular-nums">
                            ₹{leg.strike.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2 px-3 text-slate-300">{leg.optionType}</td>
                          <td className="py-2 px-3 text-right text-slate-300 tabular-nums">
                            {leg.lots * leg.lotSize}
                          </td>
                          <td className="py-2 px-3 text-right text-emerald-300 font-semibold tabular-nums">
                            ₹{leg.bsPrice.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right text-slate-200 tabular-nums">
                            {leg.delta.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right text-slate-200 tabular-nums">
                            {leg.thetaDaily >= 0 ? '+' : ''}
                            {leg.thetaDaily.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right text-slate-200 tabular-nums">
                            {leg.vegaPerPct >= 0 ? '+' : ''}
                            {leg.vegaPerPct.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Net Portfolio Greeks Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  <div className="rounded-xl bg-[#080D1A] border border-slate-800 px-3 py-2">
                    <div className="text-[10px] font-mono text-slate-400">Net Delta</div>
                    <div className="text-xs font-mono font-bold text-white tabular-nums">
                      {activeStrategy.netGreeks.delta}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#080D1A] border border-slate-800 px-3 py-2">
                    <div className="text-[10px] font-mono text-slate-400">Net Gamma</div>
                    <div className="text-xs font-mono font-bold text-white tabular-nums">
                      {activeStrategy.netGreeks.gamma}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#080D1A] border border-slate-800 px-3 py-2">
                    <div className="text-[10px] font-mono text-slate-400">Daily Theta (₹/day)</div>
                    <div
                      className={`text-xs font-mono font-bold tabular-nums ${
                        activeStrategy.netGreeks.thetaDaily >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {activeStrategy.netGreeks.thetaDaily >= 0 ? '+' : ''}
                      {formatInr(activeStrategy.netGreeks.thetaDaily)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#080D1A] border border-slate-800 px-3 py-2">
                    <div className="text-[10px] font-mono text-slate-400">Vega (₹ per 1% IV)</div>
                    <div className="text-xs font-mono font-bold text-sky-300 tabular-nums">
                      {activeStrategy.netGreeks.vegaPerPct >= 0 ? '+' : ''}
                      {formatInr(activeStrategy.netGreeks.vegaPerPct)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Footnote */}
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                  <span>All dollar book theories automatically calibrated to NSE strikes &amp; INR lot sizes.</span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                  <Activity className="w-3.5 h-3.5 text-sky-400" />
                  <span>R:R {activeStrategy.riskRewardLabel}</span>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right 5 cols: Voice-Based Chatbot */}
        <div className="lg:col-span-5">
          <OptionsVoiceChatbot
            instrument={instrument}
            view={view}
            targetPrice={targetPrice}
            lowerLimit={lowerLimit}
            upperLimit={upperLimit}
            expiryLabel={expiry.label}
            daysToExpiry={expiry.days}
            ivPct={ivPct}
            strategies={allStrategies}
            marketContextText={marketContextText}
            ragStatus={ragStatus}
            pendingPrompt={pendingChatPrompt}
            onClearPendingPrompt={() => setPendingChatPrompt(null)}
            onApplyUiPatch={handleApplyUiPatch}
          />
        </div>
      </div>
    </section>
  );
}
