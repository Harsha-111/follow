import { ArrowLeftRight, Bookmark, BookmarkCheck, Eye } from 'lucide-react';
import { MarketTransaction, TrackedEntity } from '../types/market';
import { formatCr, formatDateShort } from '../utils/formatters';
import { ActionSignal } from './ActionBadge';
import { AvatarPortrait } from './AvatarPortrait';

interface CelebrityInvestorsSectionProps {
  investors: TrackedEntity[];
  transactions: MarketTransaction[];
  followedIds: Set<string>;
  selectedInspectId: string | null;
  onToggleFollow: (entityId: string) => void;
  onInspect: (entityId: string) => void;
  onSimulate: (entityId: string) => void;
  onSelectTransaction: (tx: MarketTransaction) => void;
}

export function CelebrityInvestorsSection({
  investors,
  transactions,
  followedIds,
  selectedInspectId,
  onToggleFollow,
  onInspect,
  onSimulate,
  onSelectTransaction,
}: CelebrityInvestorsSectionProps) {
  return (
    <section className="space-y-5" id="celebrity-investors-section">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
            Section 1 · Super-Investor Shareholding Filings (&gt;1%)
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
            India&apos;s Top Celebrity Investors ({investors.length})
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Monitor quarterly NSE/BSE &gt;1% shareholding patterns, SAST insider disclosures, and bulk deals—inspect sector exposure or mirror any basket in one click.
          </p>
        </div>
      </div>

      {investors.length === 0 ? (
        <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
          No celebrity investors match your current search filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {investors.map((investor) => {
            const isFollowed = followedIds.has(investor.id);
            const isInspected = selectedInspectId === investor.id;
            const investorTxs = transactions
              .filter((t) => t.entityId === investor.id)
              .sort((a, b) => b.filingDate.localeCompare(a.filingDate));
            const latestTx = investorTxs[0];

            return (
              <div
                key={investor.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                  isInspected
                    ? 'bg-emerald-500/[0.04] border-emerald-500 ring-1 ring-emerald-500/30'
                    : 'bg-[#0F172A] border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <AvatarPortrait
                        name={investor.name}
                        monogram={investor.monogram}
                        photoUrl={investor.photoUrl}
                        kind="celebrity"
                        size="lg"
                      />
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-semibold">
                          Celebrity Investor
                        </span>
                        <h3 className="font-display text-lg font-bold text-white truncate mt-1">
                          {investor.name}
                        </h3>
                        <p className="text-xs text-slate-400 truncate">
                          {investor.amcOrFirm} · {investor.styleTags[0]}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFollow(investor.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                        isFollowed
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700 hover:bg-emerald-950'
                          : 'bg-[#080D1A] text-slate-300 border-slate-700 hover:border-slate-500 hover:text-white'
                      }`}
                    >
                      {isFollowed ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Save</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Stats Box */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-[#080D1A]/70 border border-slate-800/80 text-xs">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        Tracked Equity
                      </span>
                      <span className="font-mono font-bold text-white tabular-nums mt-0.5 block">
                        {formatCr(investor.aumOrNetWorthCr)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        Disclosed
                      </span>
                      <span className="font-mono font-bold text-white tabular-nums mt-0.5 block">
                        {investor.disclosedHoldingsCount} stocks
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        3Y Est. CAGR
                      </span>
                      <span className="font-mono font-bold text-emerald-400 tabular-nums mt-0.5 block">
                        {investor.threeYearCagrPct !== undefined
                          ? `+${investor.threeYearCagrPct.toFixed(1)}%`
                          : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        Date of Disclosure
                      </span>
                      <span className="font-mono font-semibold text-slate-200 tabular-nums mt-0.5 block">
                        {formatDateShort(investor.lastUpdated)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                    {investor.strategyThesis}
                  </p>

                  {/* Core Holdings Chips */}
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Core Holdings
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {investor.topHoldings.slice(0, 3).map((holding) => (
                        <span
                          key={holding.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-800/90 text-slate-200 border border-slate-700/60"
                        >
                          <span className="font-mono">{holding.ticker}</span>
                          <span className="text-emerald-400 font-mono tabular-nums">
                            {holding.weightPct.toFixed(1)}%
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3.5 border-t border-slate-800 flex flex-col gap-3">
                  {latestTx && (
                    <button
                      type="button"
                      onClick={() => onSelectTransaction(latestTx)}
                      className="flex items-center justify-between gap-2 text-left text-xs text-slate-400 hover:text-white min-w-0"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <ActionSignal action={latestTx.action} />
                        <span className="truncate font-medium text-slate-200">
                          {latestTx.ticker}
                        </span>
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums shrink-0">
                        Disclosed {formatDateShort(latestTx.filingDate)}
                      </span>
                    </button>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSimulate(investor.id)}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080D1A] text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mirror Strategy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspect(investor.id)}
                      className={`py-2 px-3.5 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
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
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
