import { ArrowLeftRight, Bookmark, BookmarkCheck, Eye, FileText } from 'lucide-react';
import { TrackedEntity } from '../types/market';
import { formatCr, formatDateShort } from '../utils/formatters';
import { AvatarPortrait } from './AvatarPortrait';

interface PoliticiansSectionProps {
  politicians: TrackedEntity[];
  followedIds: Set<string>;
  selectedInspectId: string | null;
  onToggleFollow: (entityId: string) => void;
  onInspect: (entityId: string) => void;
  onSimulate: (entityId: string) => void;
}

export function PoliticiansSection({
  politicians,
  followedIds,
  selectedInspectId,
  onToggleFollow,
  onInspect,
  onSimulate,
}: PoliticiansSectionProps) {
  return (
    <section className="space-y-5" id="politicians-section">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-indigo-400 font-semibold">
            Section 3 · ECI Affidavits &amp; Sovereign Filings
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white text-balance">
            Politicians &amp; Public Office Equity Disclosures ({politicians.length})
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
            Neutral, filing-based view of listed stocks and fund allocations declared in Election Commission of India (ECI) affidavits, ADR/MyNeta records, and NSE/BSE sovereign promoter filings for the President of India.
          </p>
        </div>

        <div className="text-xs text-slate-400 flex items-center gap-1.5 shrink-0">
          <FileText className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          <span>Attributed to public ECI &amp; NSE disclosures</span>
        </div>
      </div>

      {politicians.length === 0 ? (
        <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
          No public office disclosures match your current search filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {politicians.map((person) => {
            const isFollowed = followedIds.has(person.id);
            const isInspected = selectedInspectId === person.id;
            const isSovereign = person.id === 'president-of-india';

            return (
              <div
                key={person.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                  isInspected
                    ? 'bg-emerald-500/[0.04] border-emerald-500 ring-1 ring-emerald-500/30'
                    : 'bg-[#0F172A] border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarPortrait
                        name={person.name}
                        monogram={person.monogram}
                        photoUrl={person.photoUrl}
                        kind="politician"
                        size="md"
                      />
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 font-semibold">
                          {person.category}
                        </span>
                        <h3 className="font-display text-base font-bold text-white truncate mt-1">
                          {person.name}
                        </h3>
                        <p className="text-[11px] text-slate-400 truncate">
                          {person.amcOrFirm}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFollow(person.id)}
                      aria-label={isFollowed ? `Unsave ${person.name}` : `Save ${person.name}`}
                      className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                        isFollowed
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700'
                          : 'bg-[#080D1A] text-slate-400 border-slate-700 hover:text-white'
                      }`}
                    >
                      {isFollowed ? (
                        <BookmarkCheck className="w-4 h-4" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#080D1A]/70 border border-slate-800/80 text-xs">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        {isSovereign ? 'PSU Value' : 'Declared'}
                      </span>
                      <span className="font-mono font-bold text-white tabular-nums">
                        {formatCr(person.aumOrNetWorthCr)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        Positions
                      </span>
                      <span className="font-mono font-bold text-white tabular-nums">
                        {person.disclosedHoldingsCount}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        Disclosed
                      </span>
                      <span className="font-mono font-medium text-slate-200 tabular-nums">
                        {formatDateShort(person.lastUpdated)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                    {person.strategyThesis}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {person.topHoldings.slice(0, 3).map((holding) => (
                      <span
                        key={holding.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-800/90 text-slate-200"
                      >
                        <span>{holding.ticker}</span>
                        <span className="text-emerald-400">
                          {holding.weightPct.toFixed(1)}%
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 space-y-2.5">
                  <p className="text-[11px] text-slate-500 truncate">
                    Source: {person.sourceAttribution}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSimulate(person.id)}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080D1A] text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mirror Strategy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspect(person.id)}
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
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
