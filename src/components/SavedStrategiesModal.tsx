import { Trash2, X } from 'lucide-react';
import { useMemo } from 'react';
import { FollowedAllocation, TrackedEntity } from '../types/market';
import { formatCompactNumber, formatInr } from '../utils/formatters';

interface SavedStrategiesModalProps {
  open: boolean;
  onClose: () => void;
  followed: FollowedAllocation[];
  entityMap: Record<string, TrackedEntity>;
  watchlistTickers: string[];
  onUpdateAllocation: (entityId: string, allocationInr: number) => void;
  onToggleAutoSync: (entityId: string) => void;
  onUnfollow: (entityId: string) => void;
  onRemoveWatchTicker: (ticker: string) => void;
  onOpenBrokerModal: () => void;
}

export function SavedStrategiesModal({
  open,
  onClose,
  followed,
  entityMap,
  watchlistTickers,
  onUpdateAllocation,
  onToggleAutoSync,
  onUnfollow,
  onRemoveWatchTicker,
  onOpenBrokerModal,
}: SavedStrategiesModalProps) {
  const totalCapital = useMemo(
    () => followed.reduce((s, f) => s + f.allocationInr, 0),
    [followed]
  );

  const consolidatedTop = useMemo(() => {
    const map = new Map<
      string,
      { ticker: string; company: string; priceInr: number; rupees: number }
    >();
    for (const item of followed) {
      const entity = entityMap[item.entityId];
      if (!entity) continue;
      const sumW = entity.topHoldings.reduce((s, h) => s + h.weightPct, 0);
      if (sumW <= 0) continue;
      for (const h of entity.topHoldings) {
        const alloc = item.allocationInr * (h.weightPct / sumW);
        const existing = map.get(h.ticker);
        if (existing) {
          existing.rupees += alloc;
        } else {
          map.set(h.ticker, {
            ticker: h.ticker,
            company: h.company,
            priceInr: h.currentPriceInr,
            rupees: alloc,
          });
        }
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.rupees - a.rupees)
      .slice(0, 6);
  }, [followed, entityMap]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080D1A]/80 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Saved Copy-Strategies and Watchlist"
        className="bg-[#0F172A] border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Saved Copy-Strategies &amp; Watchlist
            </h3>
            <p className="text-xs text-slate-400">
              Total Simulated Capital:{' '}
              <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                {formatInr(totalCapital)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Saved Strategies"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
          {followed.length === 0 && watchlistTickers.length === 0 ? (
            <div className="text-center py-8 text-slate-400">
              <p className="font-semibold text-slate-200">
                No saved baskets or watched stocks yet.
              </p>
              <p className="mt-1">
                Click &quot;Mirror Strategy&quot; on any investor or fund, or &quot;Watch&quot; on any transaction.
              </p>
            </div>
          ) : (
            <>
              {followed.length > 0 && (
                <div className="space-y-2.5">
                  <div className="font-mono text-[11px] uppercase text-emerald-400 font-bold">
                    Simulated Copy-Baskets ({followed.length})
                  </div>

                  {followed.map((item) => {
                    const entity = entityMap[item.entityId];
                    if (!entity) return null;
                    return (
                      <div
                        key={item.entityId}
                        className="p-3.5 rounded-xl border border-slate-800 bg-[#080D1A]/75 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-bold text-white text-sm">
                            {entity.name}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {entity.topHoldings.length} core holdings · {entity.category}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <input
                            type="number"
                            min={10000}
                            step={10000}
                            aria-label={`Allocation for ${entity.name}`}
                            value={item.allocationInr}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (!Number.isNaN(v) && v >= 0) {
                                onUpdateAllocation(item.entityId, v);
                              }
                            }}
                            className="w-28 px-2.5 py-1.5 font-mono text-xs bg-[#0F172A] border border-slate-700 rounded-lg text-emerald-400 font-semibold focus:outline-none focus:border-emerald-500"
                          />

                          <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.autoSyncOnFiling}
                              onChange={() => onToggleAutoSync(item.entityId)}
                              className="rounded border-slate-600 bg-slate-900 text-emerald-500"
                            />
                            <span>Auto-sync</span>
                          </label>

                          <button
                            type="button"
                            onClick={() => onUnfollow(item.entityId)}
                            aria-label={`Remove ${entity.name}`}
                            className="p-1.5 text-slate-500 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {consolidatedTop.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="font-mono text-[11px] uppercase text-slate-400 font-bold">
                    Consolidated Top Stock Overlap
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {consolidatedTop.map((row) => (
                      <div
                        key={row.ticker}
                        className="p-2.5 rounded-lg bg-[#080D1A] border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-white">
                            {row.ticker}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {row.company}
                          </div>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <div className="text-emerald-400 font-semibold">
                            {formatInr(row.rupees)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            ~
                            {formatCompactNumber(
                              row.priceInr > 0 ? Math.floor(row.rupees / row.priceInr) : 0
                            )}{' '}
                            sh
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {watchlistTickers.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="font-mono text-[11px] uppercase text-amber-400 font-bold">
                    Watched Stocks ({watchlistTickers.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {watchlistTickers.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => onRemoveWatchTicker(t)}
                        title="Click to remove from watchlist"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 font-mono font-semibold hover:bg-amber-500/20 transition-colors"
                      >
                        <span>★ {t}</span>
                        <X className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-900/60 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBrokerModal();
            }}
            className="text-xs font-semibold text-emerald-400 hover:underline"
          >
            Preview Broker Dry-Run →
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080D1A] text-xs font-bold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
