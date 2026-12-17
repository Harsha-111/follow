import { Check, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TrackedEntity } from '../types/market';
import { formatCompactNumber, formatDateShort, formatInr } from '../utils/formatters';
import { AvatarPortrait } from './AvatarPortrait';

interface SimulatorModalProps {
  entity: TrackedEntity | null;
  initialAmount?: number;
  onClose: () => void;
  onSaveStrategy: (entityId: string, amountInr: number) => void;
}

const PRESET_AMOUNTS = [25000, 50000, 100000, 500000];

export function SimulatorModal({
  entity,
  initialAmount = 100000,
  onClose,
  onSaveStrategy,
}: SimulatorModalProps) {
  const [amountInr, setAmountInr] = useState<number>(initialAmount);

  const allocations = useMemo(() => {
    if (!entity) return [];
    const totalWeight = entity.topHoldings.reduce((s, h) => s + h.weightPct, 0);
    return entity.topHoldings.map((h) => {
      const normalizedPct = totalWeight > 0 ? (h.weightPct / totalWeight) * 100 : 0;
      const rupeeAlloc = (normalizedPct / 100) * amountInr;
      const estShares =
        h.currentPriceInr > 0 ? Math.floor(rupeeAlloc / h.currentPriceInr) : 0;
      return {
        holding: h,
        normalizedPct,
        rupeeAlloc,
        estShares,
      };
    });
  }, [entity, amountInr]);

  if (!entity) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080D1A]/80 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Mirror ${entity.name}`}
        className="bg-[#0F172A] border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/80">
          <div className="flex items-center gap-3 min-w-0">
            <AvatarPortrait
              name={entity.name}
              monogram={entity.monogram}
              photoUrl={entity.photoUrl}
              kind={entity.kind}
              size="sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display text-base sm:text-lg font-bold text-white truncate">
                  Mirror {entity.name}
                </h3>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-semibold">
                  {entity.category}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                {entity.amcOrFirm} · Disclosed {formatDateShort(entity.lastUpdated)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mirror Strategy simulator"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          <div className="bg-[#080D1A]/80 p-4 rounded-xl border border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label
                htmlFor="sim-modal-amount"
                className="text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Enter Capital to Allocate (INR)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInr(amt)}
                    className={`px-2.5 py-1 text-xs font-mono rounded-lg border transition-colors ${
                      amountInr === amt
                        ? 'bg-emerald-500 text-[#080D1A] border-emerald-400 font-bold'
                        : 'bg-[#0F172A] text-slate-300 border-slate-700 hover:border-emerald-500'
                    }`}
                  >
                    {formatInr(amt)}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-lg font-bold text-slate-400 font-mono">
                ₹
              </span>
              <input
                id="sim-modal-amount"
                type="number"
                min={1000}
                step={1000}
                value={amountInr}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (!Number.isNaN(v) && v >= 0) setAmountInr(v);
                }}
                className="w-full pl-9 pr-4 py-2.5 text-xl font-bold font-mono bg-[#0F172A] border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-white tabular-nums"
              />
            </div>

            <p className="text-[11px] text-slate-400">
              Proportional basket weights are normalized across {entity.shortName}&apos;s core disclosed holdings for simulated rupee allocation.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Simulated Basket Allocation
              </h4>
              <span className="text-xs font-mono text-emerald-400">
                {entity.topHoldings.length} Core Holdings
              </span>
            </div>

            <div className="border border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/90 text-slate-400 font-mono uppercase">
                  <tr>
                    <th className="py-2.5 px-3.5">Stock / Holding</th>
                    <th className="py-2.5 px-3.5">Sector</th>
                    <th className="py-2.5 px-3.5 text-right">Basket Wt.</th>
                    <th className="py-2.5 px-3.5 text-right">Est. Qty</th>
                    <th className="py-2.5 px-3.5 text-right">Allocation (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {allocations.map((row) => (
                    <tr key={row.holding.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold text-white">
                          {row.holding.company}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {row.holding.exchange}: {row.holding.ticker}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-400">
                        {row.holding.sector}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono text-slate-300 tabular-nums">
                        {row.normalizedPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono text-slate-200 tabular-nums">
                        {formatCompactNumber(row.estShares)}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono font-bold text-emerald-400 tabular-nums">
                        {formatInr(row.rupeeAlloc)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/60 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSaveStrategy(entity.id, amountInr)}
            className="w-full sm:w-auto flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080D1A] text-xs sm:text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Save Strategy for One-Click Execution (Phase 2)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
