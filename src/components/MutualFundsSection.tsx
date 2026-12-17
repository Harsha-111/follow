import {
  ArrowLeftRight,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Eye,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { MarketTransaction, TrackedEntity } from '../types/market';
import { formatCr, formatDateShort, formatInr } from '../utils/formatters';
import { ActionSignal } from './ActionBadge';

interface MutualFundsSectionProps {
  funds: TrackedEntity[];
  transactions: MarketTransaction[];
  followedIds: Set<string>;
  selectedInspectId: string | null;
  onToggleFollow: (fundId: string) => void;
  onSelectTransaction: (tx: MarketTransaction) => void;
  onInspect: (fundId: string) => void;
  onSimulate: (fundId: string) => void;
}

type AmcFilter =
  | 'all'
  | 'PPFAS'
  | 'WhiteOak'
  | 'HDFC'
  | 'Nippon'
  | 'Quant'
  | 'ICICI'
  | 'SBI'
  | 'Taurus';

export function MutualFundsSection({
  funds,
  transactions,
  followedIds,
  selectedInspectId,
  onToggleFollow,
  onSelectTransaction,
  onInspect,
  onSimulate,
}: MutualFundsSectionProps) {
  const [amcFilter, setAmcFilter] = useState<AmcFilter>('all');
  const [selectedFundId, setSelectedFundId] = useState<string>(
    funds[0]?.id ?? 'parag-parikh-flexi-cap'
  );
  const [txScope, setTxScope] = useState<'selected' | 'all_funds'>('all_funds');

  const visibleFunds = useMemo(() => {
    return funds.filter((fund) => {
      if (amcFilter === 'all') return true;
      return fund.amcOrFirm.toLowerCase().includes(amcFilter.toLowerCase());
    });
  }, [funds, amcFilter]);

  const activeFund = useMemo(() => {
    return (
      visibleFunds.find((f) => f.id === selectedFundId) ??
      visibleFunds[0] ??
      funds[0]
    );
  }, [visibleFunds, selectedFundId, funds]);

  const fundTransactions = useMemo(() => {
    const fundIdSet = new Set(visibleFunds.map((f) => f.id));
    return transactions
      .filter((tx) =>
        txScope === 'selected'
          ? tx.entityId === activeFund?.id
          : fundIdSet.has(tx.entityId)
      )
      .sort((a, b) => b.filingDate.localeCompare(a.filingDate));
  }, [transactions, txScope, activeFund, visibleFunds]);

  const fundMap = useMemo(() => {
    return Object.fromEntries(funds.map((f) => [f.id, f]));
  }, [funds]);

  const maxHoldingWeight = activeFund
    ? Math.max(...activeFund.topHoldings.map((h) => h.weightPct), 10)
    : 10;

  return (
    <section className="space-y-6" id="mutual-funds-section">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-sky-400 font-semibold">
            Section 2 · AMFI Monthly Scheme Disclosures
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white text-balance">
            Indian Mutual Fund Holdings &amp; Monthly Updates ({funds.length})
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Track monthly AMFI disclosures across Parag Parikh, Taurus, WhiteOak Capital, HDFC, Nippon India, Quant, ICICI Prudential, and SBI schemes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-slate-800 rounded-xl self-start">
          {(
            [
              { id: 'all', label: `All (${funds.length})` },
              { id: 'PPFAS', label: 'Parag Parikh' },
              { id: 'WhiteOak', label: 'WhiteOak' },
              { id: 'HDFC', label: 'HDFC' },
              { id: 'Nippon', label: 'Nippon' },
              { id: 'Quant', label: 'Quant' },
              { id: 'ICICI', label: 'ICICI' },
              { id: 'SBI', label: 'SBI' },
              { id: 'Taurus', label: 'Taurus' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAmcFilter(tab.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                amcFilter === tab.id
                  ? 'bg-emerald-500 text-[#080D1A] font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Fund Cards Grid */}
      {visibleFunds.length === 0 ? (
        <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
          No mutual funds match your current search or AMC filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleFunds.map((fund) => {
            const selected = activeFund?.id === fund.id;
            const isInspected = selectedInspectId === fund.id;
            const followed = followedIds.has(fund.id);
            return (
              <div
                key={fund.id}
                onClick={() => setSelectedFundId(fund.id)}
                className={`p-5 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between gap-4 ${
                  isInspected
                    ? 'bg-emerald-500/[0.04] border-emerald-500 ring-1 ring-emerald-500/30'
                    : selected
                      ? 'bg-[#131D33] border-slate-500'
                      : 'bg-[#0F172A] border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                        {fund.monogram}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-sky-500/10 text-sky-400 font-semibold">
                          {fund.category}
                        </span>
                        <h3 className="font-display text-sm sm:text-base font-bold text-white truncate mt-1">
                          {fund.name}
                        </h3>
                        <p className="text-[11px] text-slate-400 truncate">
                          {fund.amcOrFirm}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFollow(fund.id);
                      }}
                      aria-label={followed ? `Unsave ${fund.name}` : `Save ${fund.name}`}
                      className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                        followed
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700'
                          : 'bg-[#080D1A] text-slate-400 border-slate-700 hover:text-white'
                      }`}
                    >
                      {followed ? (
                        <BookmarkCheck className="w-4 h-4" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#080D1A]/70 border border-slate-800/80 text-xs">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        Scheme AUM
                      </span>
                      <span className="font-mono font-bold text-white tabular-nums">
                        {formatCr(fund.aumOrNetWorthCr)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        1Y Return
                      </span>
                      <span className="font-mono font-bold text-emerald-400 tabular-nums">
                        {fund.oneYearReturnPct !== undefined
                          ? `+${fund.oneYearReturnPct.toFixed(1)}%`
                          : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        Disclosed
                      </span>
                      <span className="font-mono font-medium text-slate-200 tabular-nums">
                        {formatDateShort(fund.lastUpdated)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                    {fund.strategyThesis}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {fund.topHoldings.slice(0, 3).map((h) => (
                      <span
                        key={h.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-800/90 text-slate-200"
                      >
                        <span>{h.ticker}</span>
                        <span className="text-emerald-400">{h.weightPct.toFixed(1)}%</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSimulate(fund.id);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080D1A] text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mirror Strategy</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFundId(fund.id);
                      onInspect(fund.id);
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center gap-1 ${
                      isInspected
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                        : 'border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isInspected ? 'Selected' : 'Inspect'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Fund Deep-Dive Workspace (Top Holdings + Recent Monthly AMFI Updates) */}
      {activeFund && (
        <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="text-sky-400 font-semibold">{activeFund.amcOrFirm}</span>
                <span aria-hidden="true">·</span>
                <span>{activeFund.category}</span>
                <span aria-hidden="true">·</span>
                <span>Managed by {activeFund.managerOrPrincipal}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  Date of Disclosure: {formatDateShort(activeFund.lastUpdated)}
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-white">
                {activeFund.name} — Holdings &amp; Monthly Updates
              </h3>
            </div>

            <button
              type="button"
              onClick={() => onSimulate(activeFund.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#080D1A] bg-emerald-500 hover:bg-emerald-400 rounded-xl transition-colors whitespace-nowrap self-start lg:self-auto"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mirror {activeFund.shortName}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-base font-semibold text-white">
                  Top Disclosed Holdings
                </h4>
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  Top {activeFund.topHoldings.length} of{' '}
                  {activeFund.disclosedHoldingsCount} positions
                </span>
              </div>

              <div className="border border-slate-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#080D1A]/80 border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                        <th className="py-2.5 pl-4 pr-2">#</th>
                        <th className="py-2.5 px-2">Holding</th>
                        <th className="py-2.5 px-2 text-right">Weight</th>
                        <th className="py-2.5 px-2 text-right">MoM Shift</th>
                        <th className="py-2.5 pl-2 pr-4 text-right">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 text-xs">
                      {activeFund.topHoldings.map((holding, idx) => {
                        const barWidth = Math.min(
                          100,
                          Math.round((holding.weightPct / maxHoldingWeight) * 100)
                        );
                        return (
                          <tr key={holding.id} className="hover:bg-slate-800/40">
                            <td className="py-2.5 pl-4 pr-2 font-mono text-slate-500 tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="font-medium text-slate-100">
                                {holding.company}
                              </div>
                              <div className="font-mono text-[11px] text-slate-400">
                                {holding.exchange}: {holding.ticker} · {holding.sector}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-right">
                              <div className="font-mono font-semibold text-slate-100 tabular-nums">
                                {holding.weightPct.toFixed(2)}%
                              </div>
                              <div className="w-20 ml-auto h-1 bg-slate-800 rounded-full mt-1 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-400 rounded-full"
                                  style={{ width: `${barWidth}%` }}
                                />
                              </div>
                            </td>
                            <td
                              className={`py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap ${
                                holding.momDeltaPct > 0
                                  ? 'text-emerald-400 font-semibold'
                                  : holding.momDeltaPct < 0
                                    ? 'text-red-400 font-semibold'
                                    : 'text-slate-500'
                              }`}
                            >
                              {holding.momDeltaPct > 0 ? '+' : ''}
                              {holding.momDeltaPct.toFixed(2)}%
                            </td>
                            <td className="py-2.5 pl-2 pr-4 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                              {formatCr(holding.valueCr)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="xl:col-span-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-base font-semibold text-white">
                  Recent Transaction Updates
                </h4>
                <div className="flex items-center p-0.5 bg-[#080D1A] border border-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setTxScope('selected')}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      txScope === 'selected'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    This Fund
                  </button>
                  <button
                    type="button"
                    onClick={() => setTxScope('all_funds')}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      txScope === 'all_funds'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    All Funds
                  </button>
                </div>
              </div>

              <div className="border border-slate-800 rounded-xl divide-y divide-slate-800/80 bg-[#080D1A]/60 max-h-[380px] overflow-y-auto">
                {fundTransactions.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No recent transaction deltas reported in this disclosure window.
                  </div>
                ) : (
                  fundTransactions.map((tx) => {
                    const txFund = fundMap[tx.entityId];
                    const delta = tx.newWeightOrStakePct - tx.prevWeightOrStakePct;
                    const isBuy = tx.action === 'FRESH BUY' || tx.action === 'ADD';
                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => onSelectTransaction(tx)}
                        className={`w-full p-3.5 text-left transition-colors flex items-start justify-between gap-3 ${
                          isBuy ? 'hover:bg-emerald-950/30' : 'hover:bg-red-950/30'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <ActionSignal action={tx.action} />
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {formatDateShort(tx.filingDate)}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-100 truncate">
                            {tx.company}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {txScope === 'all_funds' && txFund
                              ? `${txFund.shortName} · `
                              : ''}
                            {tx.ticker} · Avg {formatInr(tx.avgPriceInr)}
                          </p>
                        </div>

                        <div className="text-right shrink-0 space-y-1">
                          <p
                            className={`font-mono text-xs font-semibold tabular-nums ${
                              isBuy ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {formatCr(tx.estValueCr)}
                          </p>
                          <p
                            className={`font-mono text-[11px] tabular-nums ${
                              delta >= 0 ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {delta >= 0 ? '+' : ''}
                            {delta.toFixed(2)}% wt
                          </p>
                          <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500">
                            Details <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
