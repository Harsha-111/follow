import { ArrowDownRight, ArrowUpRight, Minus, Plus } from 'lucide-react';
import { TransactionAction } from '../types/market';

interface ActionSignalProps {
  action: TransactionAction;
}

export function ActionSignal({ action }: ActionSignalProps) {
  switch (action) {
    case 'FRESH BUY':
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tracking-tight text-emerald-300 bg-emerald-950/90 border border-emerald-700/80 px-2 py-0.5 rounded whitespace-nowrap">
          <Plus className="w-3 h-3 shrink-0 text-emerald-400" aria-hidden="true" />
          FRESH BUY
        </span>
      );
    case 'ADD':
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tracking-tight text-emerald-400 bg-emerald-950/50 border border-emerald-800/70 px-2 py-0.5 rounded whitespace-nowrap">
          <ArrowUpRight className="w-3 h-3 shrink-0 text-emerald-400" aria-hidden="true" />
          ADD (BUY)
        </span>
      );
    case 'TRIM':
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tracking-tight text-red-400 bg-red-950/50 border border-red-800/70 px-2 py-0.5 rounded whitespace-nowrap">
          <ArrowDownRight className="w-3 h-3 shrink-0 text-red-400" aria-hidden="true" />
          TRIM (SELL)
        </span>
      );
    case 'EXIT':
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tracking-tight text-red-300 bg-red-950/90 border border-red-700/80 px-2 py-0.5 rounded whitespace-nowrap">
          <Minus className="w-3 h-3 shrink-0 text-red-400" aria-hidden="true" />
          EXIT (SELL)
        </span>
      );
  }
}

export function DealSideSignal({ side }: { side: 'BUY' | 'SELL' }) {
  if (side === 'BUY') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-300 bg-emerald-950/80 border border-emerald-800/80 px-2 py-0.5 rounded whitespace-nowrap">
        <ArrowUpRight className="w-3 h-3 shrink-0 text-emerald-400" aria-hidden="true" />
        BUY
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-red-300 bg-red-950/80 border border-red-800/80 px-2 py-0.5 rounded whitespace-nowrap">
      <ArrowDownRight className="w-3 h-3 shrink-0 text-red-400" aria-hidden="true" />
      SELL
    </span>
  );
}
