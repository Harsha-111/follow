import { ArrowRight, Bookmark, BookmarkCheck, Calculator, X } from 'lucide-react';
import { useState } from 'react';
import { MarketTransaction, TrackedEntity } from '../types/market';
import {
  formatCompactNumber,
  formatCr,
  formatDateShort,
  formatInr,
} from '../utils/formatters';
import { ActionSignal } from './ActionBadge';

interface TransactionDrawerProps {
  transaction: MarketTransaction | null;
  entityMap: Record<string, TrackedEntity>;
  allEntities: TrackedEntity[];
  followedIds: Set<string>;
  onClose: () => void;
  onToggleFollow: (entityId: string) => void;
  onOpenEntityProfile: (entityId: string) => void;
}

export function TransactionDrawer({
  transaction,
  entityMap,
  allEntities,
  followedIds,
  onClose,
  onToggleFollow,
  onOpenEntityProfile,
}: TransactionDrawerProps) {
  const [simCapital, setSimCapital] = useState<number>(100000);

  if (!transaction) return null;

  const entity = entityMap[transaction.entityId];
  const isFollowed = followedIds.has(transaction.entityId);
  const deltaPct = transaction.newWeightOrStakePct - transaction.prevWeightOrStakePct;
  const isBuy = transaction.action === 'FRESH BUY' || transaction.action === 'ADD';

  const targetWeightPct =
    transaction.newWeightOrStakePct > 0
      ? transaction.isStakePct
        ? Math.min(Math.max(transaction.newWeightOrStakePct * 1.5, 4), 15)
        : transaction.newWeightOrStakePct
      : 0;

  const allocRupees = (simCapital * targetWeightPct) / 100;
  const estMirrorShares =
    transaction.avgPriceInr > 0 ? Math.floor(allocRupees / transaction.avgPriceInr) : 0;

  const coOwners = allEntities.filter(
    (other) =>
      other.id !== transaction.entityId &&
      other.topHoldings.some(
        (h) => h.ticker.toUpperCase() === transaction.ticker.toUpperCase()
      )
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className="relative w-full max-w-lg bg-[#0F172A] h-full border-l border-slate-800 flex flex-col z-10 overflow-hidden"
        aria-label="Transaction Details"
      >
        <div className="px-6 py-5 border-b border-slate-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>{entity?.name}</span>
              <span aria-hidden="true">·</span>
              <span>{transaction.filingSource}</span>
            </div>
            <h2 className="font-display text-xl font-bold text-white mt-1 truncate">
              {transaction.company}
            </h2>
            <p className="font-mono text-xs text-slate-400 mt-0.5">
              {transaction.exchange}: {transaction.ticker} · {transaction.sector}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-2 text-slate-400 hover:text-white rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex items-center justify-between py-3 border-b border-slate-800">
            <ActionSignal action={transaction.action} />
            <span className="font-mono text-xs text-slate-300 tabular-nums">
              Date of Disclosure: {formatDateShort(transaction.filingDate)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-[#090D16] border border-slate-800 rounded-lg">
              <p className="text-xs text-slate-400">Est. Transaction Value</p>
              <p
                className={`font-mono text-lg font-semibold tabular-nums mt-1 ${
                  isBuy ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatCr(transaction.estValueCr)}
              </p>
            </div>
            <div className="p-4 bg-[#090D16] border border-slate-800 rounded-lg">
              <p className="text-xs text-slate-400">Avg. Execution Price</p>
              <p className="font-mono text-lg font-semibold text-white tabular-nums mt-1">
                {formatInr(transaction.avgPriceInr)}
              </p>
            </div>
            <div className="p-4 bg-[#090D16] border border-slate-800 rounded-lg">
              <p className="text-xs text-slate-400">
                {transaction.isStakePct ? 'Company Stake Change' : 'Portfolio Weight Change'}
              </p>
              <p className="font-mono text-sm font-semibold text-slate-100 tabular-nums mt-1">
                {transaction.prevWeightOrStakePct.toFixed(2)}% →{' '}
                {transaction.newWeightOrStakePct.toFixed(2)}%{' '}
                <span
                  className={
                    isBuy ? 'text-emerald-400' : 'text-red-400'
                  }
                >
                  ({deltaPct >= 0 ? '+' : ''}
                  {deltaPct.toFixed(2)}%)
                </span>
              </p>
            </div>
            <div className="p-4 bg-[#090D16] border border-slate-800 rounded-lg">
              <p className="text-xs text-slate-400">Est. Units / Shares</p>
              <p className="font-mono text-sm font-semibold text-white tabular-nums mt-1">
                {formatCompactNumber(transaction.estShares)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-white">Filing Context</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {transaction.rationaleNote}
            </p>
          </div>

          {coOwners.length > 0 && (
            <div className="space-y-2 pt-4 border-t border-slate-800">
              <h3 className="text-xs font-semibold text-white">
                Also Held by Tracked Portfolios ({coOwners.length})
              </h3>
              <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg bg-[#090D16]">
                {coOwners.map((owner) => {
                  const matched = owner.topHoldings.find(
                    (h) => h.ticker.toUpperCase() === transaction.ticker.toUpperCase()
                  );
                  return (
                    <button
                      key={owner.id}
                      type="button"
                      onClick={() => {
                        onOpenEntityProfile(owner.id);
                        onClose();
                      }}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-slate-800/50 transition-colors"
                    >
                      <span className="text-xs font-medium text-slate-200">
                        {owner.name}
                      </span>
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {matched?.weightPct.toFixed(2)}% weight
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {transaction.action !== 'EXIT' && (
            <div className="p-4 bg-[#090D16] border border-slate-800 rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Calculator className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  Mirror Trade Estimator
                </span>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {targetWeightPct.toFixed(2)}% suggested weight
                </span>
              </div>
              <div className="flex items-center gap-2">
                {[50000, 100000, 250000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSimCapital(amt)}
                    className={`px-2.5 py-1.5 text-xs font-mono rounded-md border transition-colors whitespace-nowrap ${
                      simCapital === amt
                        ? 'bg-slate-100 text-slate-950 border-slate-100 font-semibold'
                        : 'bg-[#111827] text-slate-300 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {formatInr(amt)}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-slate-400">
                  Estimated allocation ({formatInr(allocRupees)})
                </span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  ~{formatCompactNumber(estMirrorShares)} shares
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="p-5 border-t border-slate-800 bg-[#0B101B] flex items-center gap-3">
          <button
            type="button"
            onClick={() => onToggleFollow(transaction.entityId)}
            className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              isFollowed
                ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700 hover:bg-emerald-950'
                : 'bg-slate-100 text-slate-950 border-slate-100 hover:bg-white'
            }`}
          >
            {isFollowed ? (
              <>
                <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                Following Strategy
              </>
            ) : (
              <>
                <Bookmark className="w-4 h-4" aria-hidden="true" />
                Follow {entity?.shortName}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenEntityProfile(transaction.entityId);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-200 bg-[#111827] border border-slate-700 hover:border-slate-500 rounded-lg transition-colors whitespace-nowrap"
          >
            <span>Full Portfolio</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </aside>
    </div>
  );
}
