import { ArrowUpDown, Search, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  EntityKind,
  MarketTransaction,
  TrackedEntity,
  TransactionAction,
} from '../types/market';
import {
  formatCompactNumber,
  formatCr,
  formatDateShort,
  formatInr,
} from '../utils/formatters';
import { ActionSignal } from './ActionBadge';
import { AvatarPortrait } from './AvatarPortrait';

interface TransactionsFeedProps {
  transactions: MarketTransaction[];
  entities: TrackedEntity[];
  entityMap: Record<string, TrackedEntity>;
  watchlistTickers: Set<string>;
  externalSearchQuery?: string;
  selectedInspectId?: string | null;
  onSelectTransaction: (tx: MarketTransaction) => void;
  onToggleWatchTicker: (ticker: string) => void;
  onOpenProfile: (entityId: string) => void;
  onSimulateEntity: (entityId: string) => void;
}

type SortOption = 'date_desc' | 'date_asc' | 'quantity_desc' | 'value_desc';

export function TransactionsFeed({
  transactions,
  entities,
  entityMap,
  watchlistTickers,
  externalSearchQuery = '',
  selectedInspectId = null,
  onSelectTransaction,
  onToggleWatchTicker,
  onOpenProfile,
  onSimulateEntity,
}: TransactionsFeedProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | EntityKind>('all');
  const [sideFilter, setSideFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [actionFilter, setActionFilter] = useState<'ALL' | TransactionAction>('ALL');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('date_desc');

  const combinedSearch = (localSearch || externalSearchQuery).trim().toLowerCase();
  const effectiveEntityFilter =
    entityFilter !== 'all' ? entityFilter : selectedInspectId ?? 'all';

  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((tx) => {
        const entity = entityMap[tx.entityId];
        if (!entity) return false;
        if (kindFilter !== 'all' && entity.kind !== kindFilter) return false;

        const isBuy = tx.action === 'FRESH BUY' || tx.action === 'ADD';
        if (sideFilter === 'BUY' && !isBuy) return false;
        if (sideFilter === 'SELL' && isBuy) return false;

        if (actionFilter !== 'ALL' && tx.action !== actionFilter) return false;
        if (
          effectiveEntityFilter !== 'all' &&
          tx.entityId !== effectiveEntityFilter
        ) {
          return false;
        }

        if (combinedSearch) {
          const matchesCompany = tx.company.toLowerCase().includes(combinedSearch);
          const matchesTicker = tx.ticker.toLowerCase().includes(combinedSearch);
          const matchesEntity = entity.name.toLowerCase().includes(combinedSearch);
          const matchesSector = tx.sector.toLowerCase().includes(combinedSearch);
          if (
            !matchesCompany &&
            !matchesTicker &&
            !matchesEntity &&
            !matchesSector
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date_asc') return a.filingDate.localeCompare(b.filingDate);
        if (sortBy === 'quantity_desc') return b.estShares - a.estShares;
        if (sortBy === 'value_desc') return b.estValueCr - a.estValueCr;
        return b.filingDate.localeCompare(a.filingDate);
      });
  }, [
    transactions,
    entityMap,
    combinedSearch,
    kindFilter,
    sideFilter,
    actionFilter,
    effectiveEntityFilter,
    sortBy,
  ]);

  const metrics = useMemo(() => {
    const buyValueCr = filteredTransactions
      .filter((t) => t.action === 'FRESH BUY' || t.action === 'ADD')
      .reduce((acc, t) => acc + t.estValueCr, 0);
    const sellValueCr = filteredTransactions
      .filter((t) => t.action === 'TRIM' || t.action === 'EXIT')
      .reduce((acc, t) => acc + t.estValueCr, 0);
    return {
      buyValueCr,
      sellValueCr,
    };
  }, [filteredTransactions]);

  const hasActiveFilters =
    localSearch.trim() !== '' ||
    kindFilter !== 'all' ||
    sideFilter !== 'ALL' ||
    actionFilter !== 'ALL' ||
    entityFilter !== 'all';

  const resetFilters = () => {
    setLocalSearch('');
    setKindFilter('all');
    setSideFilter('ALL');
    setActionFilter('ALL');
    setEntityFilter('all');
  };

  return (
    <section className="space-y-4" id="recent-transactions-section">
      {/* Header & Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#0F172A] p-5 rounded-2xl border border-slate-800">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-white">
            Recent Filing Moves &amp; Portfolio Transactions ({filteredTransactions.length})
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Latest buys (green) and sells (red) with Date of Disclosure, quantity, and instant Copy / Watch actions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-emerald-950/50 border border-emerald-800/70 text-xs font-mono">
            <span className="text-emerald-300">Buys: </span>
            <span className="font-bold text-emerald-400 tabular-nums">
              {formatCr(metrics.buyValueCr)}
            </span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-red-950/50 border border-red-800/70 text-xs font-mono">
            <span className="text-red-300">Sells: </span>
            <span className="font-bold text-red-400 tabular-nums">
              {formatCr(metrics.sellValueCr)}
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Sort Bar */}
      <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filter filings by stock, NSE ticker, sector, or investor..."
              aria-label="Filter transactions"
              className="w-full pl-9 pr-8 py-2 text-sm bg-[#080D1A] border border-slate-800 rounded-xl text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => setLocalSearch('')}
                aria-label="Clear filter search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-1 bg-[#080D1A] border border-slate-800 rounded-xl overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'celebrity', label: 'Celebrities' },
                  { id: 'mutual_fund', label: 'Funds' },
                  { id: 'politician', label: 'Politicians' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setKindFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    kindFilter === tab.id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              aria-label="Filter by investor or fund"
              className="px-3 py-2 text-xs font-medium bg-[#080D1A] border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-emerald-500/60 max-w-[210px]"
            >
              <option value="all">All 26 Profiles</option>
              {entities.map((entity) => (
                <option key={entity.id} value={entity.id}>
                  {entity.name}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#080D1A] border border-slate-800 rounded-xl">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort filings"
                className="text-xs font-medium bg-transparent text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="date_desc" className="bg-[#080D1A]">
                  Sort: Date (Newest)
                </option>
                <option value="date_asc" className="bg-[#080D1A]">
                  Sort: Date (Oldest)
                </option>
                <option value="quantity_desc" className="bg-[#080D1A]">
                  Sort: Quantity (High → Low)
                </option>
                <option value="value_desc" className="bg-[#080D1A]">
                  Sort: Value ₹ Cr (High → Low)
                </option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-0.5 bg-[#080D1A] border border-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setSideFilter('ALL')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  sideFilter === 'ALL'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All Trades
              </button>
              <button
                type="button"
                onClick={() => {
                  setSideFilter('BUY');
                  if (actionFilter === 'TRIM' || actionFilter === 'EXIT') {
                    setActionFilter('ALL');
                  }
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  sideFilter === 'BUY'
                    ? 'bg-emerald-600 text-white'
                    : 'text-emerald-400 hover:bg-emerald-950/60'
                }`}
              >
                Buys Only
              </button>
              <button
                type="button"
                onClick={() => {
                  setSideFilter('SELL');
                  if (actionFilter === 'FRESH BUY' || actionFilter === 'ADD') {
                    setActionFilter('ALL');
                  }
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  sideFilter === 'SELL'
                    ? 'bg-red-600 text-white'
                    : 'text-red-400 hover:bg-red-950/60'
                }`}
              >
                Sells Only
              </button>
            </div>

            <span className="text-slate-700 hidden sm:inline" aria-hidden="true">
              |
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'All Actions', tone: 'neutral' },
                  { id: 'FRESH BUY', label: 'Fresh Buy', tone: 'buy' },
                  { id: 'ADD', label: 'Add', tone: 'buy' },
                  { id: 'TRIM', label: 'Trim', tone: 'sell' },
                  { id: 'EXIT', label: 'Exit', tone: 'sell' },
                ] as const
              ).map((act) => {
                const isActive = actionFilter === act.id;
                const activeClass =
                  act.tone === 'buy'
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : act.tone === 'sell'
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-slate-100 text-slate-950 border-slate-100';

                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setActionFilter(act.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? activeClass
                        : 'bg-[#080D1A] text-slate-400 border-slate-800 hover:text-slate-100 hover:border-slate-600'
                    }`}
                  >
                    {act.label}
                  </button>
                );
              })}
            </div>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 underline underline-offset-2"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-[#0F172A] border border-slate-800 rounded-2xl overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-100">
              No disclosed transactions match your current filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 text-xs font-bold text-[#080D1A] bg-emerald-500 rounded-xl hover:bg-emerald-400"
            >
              Show All Filings
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080D1A]/70 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  <th className="py-3 pl-5 pr-3 whitespace-nowrap">Date of Disclosure</th>
                  <th className="py-3 px-3 whitespace-nowrap">Investor / Fund</th>
                  <th className="py-3 px-3 whitespace-nowrap">Stock &amp; Ticker</th>
                  <th className="py-3 px-3 whitespace-nowrap">Action</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Quantity</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Stake / Wt Shift</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Est. Value</th>
                  <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {filteredTransactions.map((tx) => {
                  const entity = entityMap[tx.entityId];
                  const isWatched = watchlistTickers.has(tx.ticker);
                  const delta = tx.newWeightOrStakePct - tx.prevWeightOrStakePct;
                  const isBuy = tx.action === 'FRESH BUY' || tx.action === 'ADD';

                  return (
                    <tr
                      key={tx.id}
                      onClick={() => onSelectTransaction(tx)}
                      className={`cursor-pointer transition-colors ${
                        isBuy ? 'hover:bg-emerald-950/25' : 'hover:bg-red-950/25'
                      }`}
                    >
                      <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                        <span className="font-mono text-slate-200 tabular-nums block">
                          {formatDateShort(tx.filingDate)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {tx.filingSource}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5 min-w-[170px]">
                          <AvatarPortrait
                            name={entity?.name ?? ''}
                            monogram={entity?.monogram ?? ''}
                            photoUrl={entity?.photoUrl}
                            kind={entity?.kind ?? 'celebrity'}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenProfile(tx.entityId);
                              }}
                              className="font-semibold text-white hover:text-emerald-400 text-left block truncate max-w-[165px]"
                            >
                              {entity?.name}
                            </button>
                            <span className="text-[11px] text-slate-400 truncate block">
                              {entity?.amcOrFirm}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-semibold text-white truncate max-w-[190px]">
                          {tx.company}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {tx.exchange}: {tx.ticker} · {tx.sector}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <ActionSignal action={tx.action} />
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                        {formatCompactNumber(tx.estShares)}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="text-slate-300">
                          {tx.prevWeightOrStakePct.toFixed(2)}% →{' '}
                          {tx.newWeightOrStakePct.toFixed(2)}%
                        </div>
                        <div
                          className={
                            isBuy
                              ? 'text-emerald-400 font-semibold'
                              : 'text-red-400 font-semibold'
                          }
                        >
                          {delta >= 0 ? '+' : ''}
                          {delta.toFixed(2)}% {tx.isStakePct ? 'stake' : 'wt'}
                        </div>
                      </td>

                      <td
                        className={`py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          isBuy ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        <div>{formatCr(tx.estValueCr)}</div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          @{formatInr(tx.avgPriceInr)}
                        </div>
                      </td>

                      <td
                        className="py-3 pl-3 pr-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleWatchTicker(tx.ticker)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                              isWatched
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            <Star className="w-3 h-3" aria-hidden="true" />
                            <span>{isWatched ? 'Watching' : 'Watch'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onSimulateEntity(tx.entityId)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-[#080D1A] text-xs font-semibold transition-colors"
                          >
                            Copy
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
