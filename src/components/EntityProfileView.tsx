import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Calculator,
  Check,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  FollowedAllocation,
  MarketTransaction,
  TrackedEntity,
} from '../types/market';
import {
  formatCompactNumber,
  formatCr,
  formatDateShort,
  formatInr,
} from '../utils/formatters';
import { ActionSignal } from './ActionBadge';
import { AvatarPortrait } from './AvatarPortrait';

interface EntityProfileViewProps {
  entity: TrackedEntity;
  transactions: MarketTransaction[];
  followedRecord?: FollowedAllocation;
  onBack: () => void;
  onSaveFollowConfig: (
    entityId: string,
    allocationInr: number,
    autoSync: boolean
  ) => void;
  onUnfollow: (entityId: string) => void;
  onSelectTransaction: (tx: MarketTransaction) => void;
}

export function EntityProfileView({
  entity,
  transactions,
  followedRecord,
  onBack,
  onSaveFollowConfig,
  onUnfollow,
  onSelectTransaction,
}: EntityProfileViewProps) {
  const [capitalInr, setCapitalInr] = useState<number>(
    followedRecord?.allocationInr ?? 100000
  );
  const [autoSync, setAutoSync] = useState<boolean>(
    followedRecord?.autoSyncOnFiling ?? true
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const entityTransactions = useMemo(() => {
    return transactions
      .filter((t) => t.entityId === entity.id)
      .sort((a, b) => b.filingDate.localeCompare(a.filingDate));
  }, [transactions, entity.id]);

  const mirrorPositions = useMemo(() => {
    const totalTopWeight = entity.topHoldings.reduce(
      (sum, h) => sum + h.weightPct,
      0
    );
    return entity.topHoldings.map((holding) => {
      const normalizedPct =
        totalTopWeight > 0 ? (holding.weightPct / totalTopWeight) * 100 : 0;
      const targetRupees = (capitalInr * normalizedPct) / 100;
      const qty =
        holding.currentPriceInr > 0
          ? Math.floor(targetRupees / holding.currentPriceInr)
          : 0;
      const deployedRupees = qty * holding.currentPriceInr;
      return {
        holding,
        normalizedPct,
        targetRupees,
        qty,
        deployedRupees,
      };
    });
  }, [entity.topHoldings, capitalInr]);

  const totalSimulatedDeployed = useMemo(() => {
    return mirrorPositions.reduce((sum, p) => sum + p.deployedRupees, 0);
  }, [mirrorPositions]);

  const handleSaveStrategy = () => {
    onSaveFollowConfig(entity.id, capitalInr, autoSync);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Back to Overview</span>
      </button>

      {/* Profile Header */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="flex items-start gap-4">
            <AvatarPortrait
              name={entity.name}
              monogram={entity.monogram}
              photoUrl={entity.photoUrl}
              kind={entity.kind}
              size="lg"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>{entity.amcOrFirm}</span>
                <span aria-hidden="true">·</span>
                <span>{entity.category}</span>
                <span aria-hidden="true">·</span>
                <span>{entity.disclosureCadence}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-300 tabular-nums">
                  Disclosed {formatDateShort(entity.lastUpdated)}
                </span>
              </div>
              <h1 className="font-display text-2xl font-bold text-white">
                {entity.name}
              </h1>
              <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
                {entity.strategyThesis}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {followedRecord ? (
              <button
                type="button"
                onClick={() => onUnfollow(entity.id)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-300 bg-emerald-950/70 border border-emerald-700 hover:bg-emerald-950 rounded-lg transition-colors whitespace-nowrap"
              >
                <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                <span>Following Strategy</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveStrategy}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-slate-100 hover:bg-white rounded-lg transition-colors whitespace-nowrap"
              >
                <Bookmark className="w-4 h-4" aria-hidden="true" />
                <span>Follow Strategy</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-slate-800/80 text-xs">
          <div>
            <span className="text-slate-400 block">
              {entity.kind === 'mutual_fund'
                ? 'Fund AUM'
                : entity.kind === 'politician'
                  ? 'Declared Equity / Movable'
                  : 'Tracked Public Equity'}
            </span>
            <span className="font-mono text-lg font-semibold text-white tabular-nums mt-0.5 block">
              {formatCr(entity.aumOrNetWorthCr)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Disclosed Positions</span>
            <span className="font-mono text-lg font-semibold text-white tabular-nums mt-0.5 block">
              {entity.disclosedHoldingsCount}
            </span>
          </div>
          {entity.oneYearReturnPct !== undefined &&
          entity.threeYearCagrPct !== undefined ? (
            <>
              <div>
                <span className="text-slate-400 block">1Y Est. Return</span>
                <span className="font-mono text-lg font-semibold text-emerald-400 tabular-nums mt-0.5 block">
                  +{entity.oneYearReturnPct.toFixed(1)}%
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Date of Disclosure</span>
                <span className="font-mono text-sm font-semibold text-slate-200 tabular-nums mt-1.5 block">
                  {formatDateShort(entity.lastUpdated)}
                </span>
              </div>
            </>
          ) : (
            <>
              <div>
                <span className="text-slate-400 block">Primary Source</span>
                <span className="text-sm font-semibold text-slate-100 mt-1 block">
                  {entity.sourceAttribution}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Date of Disclosure</span>
                <span className="font-mono text-sm font-semibold text-slate-100 tabular-nums mt-1 block">
                  {formatDateShort(entity.lastUpdated)}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Strategy Mirror Simulator */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>Automated Mirror Strategy Simulator</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Preview how your Indian rupee capital maps to NSE/AMFI positions. Ready for 1-click broker execution in Phase 2.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[50000, 100000, 250000, 500000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setCapitalInr(preset)}
                className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap ${
                  capitalInr === preset
                    ? 'bg-slate-100 text-slate-950 border-slate-100 font-semibold'
                    : 'bg-[#090D16] text-slate-300 border-slate-700 hover:border-slate-500'
                }`}
              >
                {formatInr(preset)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-4">
            <div>
              <label
                htmlFor="custom-capital-inr"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Custom Mirror Capital (INR)
              </label>
              <input
                id="custom-capital-inr"
                type="number"
                min={10000}
                step={5000}
                value={capitalInr}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val) && val >= 0) {
                    setCapitalInr(val);
                  }
                }}
                className="w-full px-3.5 py-2 font-mono text-sm bg-[#090D16] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-slate-400"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 bg-[#090D16] border border-slate-800 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="mt-0.5 rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
              />
              <span className="text-xs text-slate-300 leading-relaxed">
                <strong className="font-semibold text-white block">
                  Rebalance on New Filing
                </strong>
                Prepare mirror order alerts whenever {entity.shortName} has a new disclosure update.
              </span>
            </label>

            <div className="p-3.5 border border-slate-800 bg-[#0D1320] rounded-lg space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Target Budget</span>
                <span className="font-mono font-medium text-slate-100 tabular-nums">
                  {formatInr(capitalInr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Est. Deployed (Whole Units)</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  {formatInr(totalSimulatedDeployed)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Unallocated Cash Buffer</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {formatInr(Math.max(0, capitalInr - totalSimulatedDeployed))}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveStrategy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-slate-100 hover:bg-white rounded-lg transition-colors"
            >
              {savedNotice ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  <span>Saved to My Followed</span>
                </>
              ) : (
                <span>
                  {followedRecord
                    ? 'Update Strategy Allocation'
                    : 'Save & Follow This Strategy'}
                </span>
              )}
            </button>
          </div>

          <div className="lg:col-span-8 border border-slate-800 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0D1320] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="py-2.5 pl-4 pr-2">Instrument</th>
                    <th className="py-2.5 px-2 text-right">Target Wt</th>
                    <th className="py-2.5 px-2 text-right">Ref Price</th>
                    <th className="py-2.5 px-2 text-right">Est. Qty</th>
                    <th className="py-2.5 pl-2 pr-4 text-right">Order Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs">
                  {mirrorPositions.map((row) => (
                    <tr key={row.holding.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 pl-4 pr-2">
                        <span className="font-medium text-slate-100 block">
                          {row.holding.company}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {row.holding.exchange}: {row.holding.ticker}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">
                        {row.normalizedPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">
                        {formatInr(row.holding.currentPriceInr)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-white tabular-nums">
                        {formatCompactNumber(row.qty)}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right font-mono font-medium text-emerald-400 tabular-nums">
                        {formatInr(row.deployedRupees)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Holdings & Recent Transactions Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-white">
            Core Disclosed Holdings
          </h2>
          <div className="border border-slate-800 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0D1320] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="py-2.5 pl-4 pr-2">Company</th>
                    <th className="py-2.5 px-2 text-right">Portfolio Wt</th>
                    {(entity.kind === 'celebrity' || entity.kind === 'politician') && (
                      <th className="py-2.5 px-2 text-right">Co. Stake</th>
                    )}
                    <th className="py-2.5 pl-2 pr-4 text-right">Est. Holding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs">
                  {entity.topHoldings.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 pl-4 pr-2">
                        <span className="font-medium text-slate-100 block">
                          {h.company}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {h.exchange}: {h.ticker} · {h.sector}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-100 tabular-nums">
                        {h.weightPct.toFixed(2)}%
                      </td>
                      {(entity.kind === 'celebrity' || entity.kind === 'politician') && (
                        <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">
                          {h.stakePct !== undefined ? `${h.stakePct.toFixed(2)}%` : '—'}
                        </td>
                      )}
                      <td className="py-2.5 pl-2 pr-4 text-right font-mono font-medium text-slate-100 tabular-nums">
                        {formatCr(h.valueCr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-white">
            Recent Disclosed Transactions
          </h2>
          <div className="border border-slate-800 rounded-lg divide-y divide-slate-800/80 bg-[#0D1320]/60">
            {entityTransactions.length === 0 ? (
              <p className="p-6 text-xs text-slate-400 text-center">
                No recent transaction deltas recorded since the latest disclosure date.
              </p>
            ) : (
              entityTransactions.map((tx) => {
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
                      <div className="flex items-center gap-2">
                        <ActionSignal action={tx.action} />
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {formatDateShort(tx.filingDate)}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-100 truncate">
                        {tx.company}
                      </p>
                      <p className="text-xs text-slate-400">{tx.filingSource}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          isBuy ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {formatCr(tx.estValueCr)}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {tx.prevWeightOrStakePct.toFixed(2)}% →{' '}
                        {tx.newWeightOrStakePct.toFixed(2)}%
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
