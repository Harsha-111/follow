import { ArrowRight, X } from 'lucide-react';
import { TrackedEntity } from '../types/market';
import { formatCr, formatDateShort } from '../utils/formatters';
import { AvatarPortrait } from './AvatarPortrait';

interface ProfileXRayPanelProps {
  entity: TrackedEntity;
  onClose: () => void;
  onSimulate: (entityId: string) => void;
  onOpenFullProfile: (entityId: string) => void;
}

const BAR_COLORS = [
  'bg-emerald-500',
  'bg-sky-500',
  'bg-indigo-500',
  'bg-amber-500',
];

export function ProfileXRayPanel({
  entity,
  onClose,
  onSimulate,
  onOpenFullProfile,
}: ProfileXRayPanelProps) {
  return (
    <section
      aria-label="Portfolio X-Ray"
      className="rounded-2xl bg-[#0F172A] border border-emerald-500/40 p-5 sm:p-6 shadow-lg space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-start gap-3.5 min-w-0">
          <AvatarPortrait
            name={entity.name}
            monogram={entity.monogram}
            photoUrl={entity.photoUrl}
            kind={entity.kind}
            size="md"
          />
          <div className="min-w-0">
            <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-bold block">
              Portfolio X-Ray · Disclosed {formatDateShort(entity.lastUpdated)}
            </span>
            <h3 className="font-display text-lg sm:text-xl font-bold text-white truncate">
              {entity.name} — Core Holdings &amp; Sector Allocation
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {entity.amcOrFirm} · {entity.styleTags.join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSimulate(entity.id)}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080D1A] text-xs font-bold transition-colors whitespace-nowrap"
          >
            Simulate ₹ Allocation →
          </button>
          <button
            type="button"
            onClick={() => onOpenFullProfile(entity.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-700 bg-[#080D1A] text-xs font-semibold text-slate-200 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap"
          >
            <span>Full Ledger</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Portfolio X-Ray"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row justify-between gap-6">
        <div className="flex-1 bg-[#080D1A]/75 rounded-xl p-4 border border-slate-800 divide-y divide-slate-800/80">
          {entity.topHoldings.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 text-xs gap-3"
            >
              <div className="min-w-0">
                <span className="font-semibold text-white">{h.company}</span>
                <span className="ml-2 font-mono text-[11px] text-slate-400">
                  {h.ticker}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  {h.sector}
                </span>
                <span className="font-mono text-slate-300 tabular-nums hidden md:inline">
                  {formatCr(h.valueCr)}
                </span>
                <span className="font-mono font-bold text-emerald-400 tabular-nums w-14 text-right">
                  {h.weightPct.toFixed(1)}%
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:w-80 shrink-0 space-y-3 bg-[#080D1A]/75 rounded-xl p-4 border border-slate-800">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono">
            Sector Exposure
          </h4>
          <div className="space-y-3">
            {entity.sectorBreakdown.map((sec, idx) => (
              <div key={sec.sector} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-300">{sec.sector}</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {sec.pct}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${BAR_COLORS[idx % BAR_COLORS.length]} rounded-full`}
                    style={{ width: `${Math.min(100, sec.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
