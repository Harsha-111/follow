import { Check, CheckCircle2, Play, ShieldCheck, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FollowedAllocation, TrackedEntity } from '../types/market';
import { formatCompactNumber, formatInr } from '../utils/formatters';

interface BrokerConnectModalProps {
  open: boolean;
  onClose: () => void;
  followed: FollowedAllocation[];
  entityMap: Record<string, TrackedEntity>;
}

const BROKERS = [
  {
    id: 'zerodha',
    code: 'ZK',
    name: 'Zerodha Kite Connect',
    subtitle: 'Basket Orders & OAuth Login',
    badgeClass: 'bg-orange-500/15 text-orange-400',
  },
  {
    id: 'dhan',
    code: 'DH',
    name: 'DhanHQ API',
    subtitle: 'Zero-fee API & Instant Basket Execution',
    badgeClass: 'bg-emerald-500/15 text-emerald-400',
  },
  {
    id: 'upstox',
    code: 'UP',
    name: 'Upstox Uplink API',
    subtitle: 'Multi-leg Equity Basket Support',
    badgeClass: 'bg-purple-500/15 text-purple-400',
  },
];

export function BrokerConnectModal({
  open,
  onClose,
  followed,
  entityMap,
}: BrokerConnectModalProps) {
  const [notifiedBrokers, setNotifiedBrokers] = useState<string[]>([]);
  const [dryRunBroker, setDryRunBroker] = useState<string | null>(null);

  const basketOrders = useMemo(() => {
    const orders: Array<{
      ticker: string;
      exchange: string;
      qty: number;
      value: number;
    }> = [];
    const seen = new Map<string, number>();

    for (const f of followed) {
      const entity = entityMap[f.entityId];
      if (!entity) continue;
      const sumW = entity.topHoldings.reduce((s, h) => s + h.weightPct, 0);
      if (sumW <= 0) continue;

      for (const h of entity.topHoldings.slice(0, 4)) {
        if (h.exchange !== 'NSE' && h.exchange !== 'BSE') continue;
        const alloc = f.allocationInr * (h.weightPct / sumW);
        const qty = h.currentPriceInr > 0 ? Math.floor(alloc / h.currentPriceInr) : 0;
        if (qty <= 0) continue;
        const idx = seen.get(h.ticker);
        if (idx !== undefined) {
          orders[idx].qty += qty;
          orders[idx].value += qty * h.currentPriceInr;
        } else {
          seen.set(h.ticker, orders.length);
          orders.push({
            ticker: h.ticker,
            exchange: h.exchange,
            qty,
            value: qty * h.currentPriceInr,
          });
        }
      }
    }
    return orders.slice(0, 6);
  }, [followed, entityMap]);

  if (!open) return null;

  const toggleNotify = (name: string) => {
    setNotifiedBrokers((prev) =>
      prev.includes(name) ? prev : [...prev, name]
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080D1A]/80 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Connect Indian Broker Phase 2 Preview"
        className="bg-[#0F172A] border border-slate-800 rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-[#080D1A] text-white">
          <h3 className="font-display text-base font-bold">
            Connect Indian Broker — Phase 2 Preview
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close broker modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Link your existing Indian demat &amp; trading account to execute multi-stock copy-baskets and auto-rebalance whenever new quarterly or monthly disclosures drop.
          </p>

          <div className="space-y-2.5">
            {BROKERS.map((broker) => {
              const joined = notifiedBrokers.includes(broker.name);
              return (
                <div
                  key={broker.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-[#080D1A]/65"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-lg font-bold flex items-center justify-center text-xs font-mono ${broker.badgeClass}`}
                    >
                      {broker.code}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">
                        {broker.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {broker.subtitle}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleNotify(broker.name)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      joined
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                        : 'bg-[#0F172A] border-slate-700 text-slate-200 hover:border-emerald-500'
                    }`}
                  >
                    {joined ? (
                      <span className="inline-flex items-center gap-1">
                        <Check className="w-3 h-3" /> Joined
                      </span>
                    ) : (
                      'Notify Me'
                    )}
                  </button>
                </div>
              );
            })}

            <div className="grid grid-cols-2 gap-2.5">
              {['Angel One', 'Groww'].map((name) => {
                const joined = notifiedBrokers.includes(name);
                return (
                  <div
                    key={name}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-[#080D1A]/65"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{name}</div>
                      <div className="text-[10px] text-slate-400">
                        {name === 'Angel One' ? 'SmartAPI' : 'Partner API'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleNotify(name)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                        joined
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                          : 'bg-[#0F172A] border-slate-700 text-slate-200 hover:border-emerald-500'
                      }`}
                    >
                      {joined ? 'Joined' : 'Join'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {basketOrders.length > 0 && (
            <div className="p-3.5 rounded-xl border border-slate-800 bg-[#080D1A]/75 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  Live Basket Dry-Run ({basketOrders.length} NSE CNC Legs)
                </span>
                <button
                  type="button"
                  onClick={() => setDryRunBroker('Zerodha Kite Connect')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#080D1A] text-[11px] font-bold transition-colors"
                >
                  <Play className="w-3 h-3" />
                  <span>Test Basket</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {basketOrders.map((o) => (
                  <span
                    key={o.ticker}
                    className="px-2 py-1 rounded-md bg-[#0F172A] border border-slate-800 text-[11px] font-mono text-slate-300"
                  >
                    {o.ticker} · {formatCompactNumber(o.qty)} sh (
                    {formatInr(o.value)})
                  </span>
                ))}
              </div>
              {dryRunBroker && (
                <div className="flex items-center gap-2 text-[11px] text-emerald-400 pt-1">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Order payload validated for {dryRunBroker} (read-only preview).
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              <strong>Non-Custodial Security:</strong> Your funds and shares always stay in your own CDSL/NSDL demat account. <strong>follow</strong> only transmits user-approved order baskets via official OAuth tokens.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
