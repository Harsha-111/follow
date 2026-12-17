import { useMemo, useState } from 'react';
import { PayoffPoint } from '../types/options';
import { formatInr } from '../utils/formatters';

interface PayoffChartProps {
  points: PayoffPoint[];
  spotPrice: number;
  targetPrice?: number;
  lowerLimit?: number;
  upperLimit?: number;
  showRangeLimits?: boolean;
  strategyName: string;
}

export function PayoffChart({
  points,
  spotPrice,
  targetPrice,
  lowerLimit,
  upperLimit,
  showRangeLimits = false,
  strategyName,
}: PayoffChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 640;
  const height = 240;
  const padL = 58;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const geometry = useMemo(() => {
    if (points.length === 0) return null;
    const minSpot = points[0].spot;
    const maxSpot = points[points.length - 1].spot;
    const allPnls = points.flatMap((p) => [p.expiryPnl, p.t0Pnl, 0]);
    const rawMin = Math.min(...allPnls);
    const rawMax = Math.max(...allPnls);
    const padY = Math.max((rawMax - rawMin) * 0.14, 500);
    const minY = rawMin - padY;
    const maxY = rawMax + padY;

    const xOf = (s: number) =>
      padL + ((s - minSpot) / Math.max(maxSpot - minSpot, 1)) * innerW;
    const yOf = (p: number) =>
      padT + ((maxY - p) / Math.max(maxY - minY, 1)) * innerH;

    const zeroY = yOf(0);

    const expiryPath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.spot).toFixed(1)} ${yOf(pt.expiryPnl).toFixed(1)}`)
      .join(' ');

    const t0Path = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.spot).toFixed(1)} ${yOf(pt.t0Pnl).toFixed(1)}`)
      .join(' ');

    const areaPath =
      `${expiryPath} L ${xOf(maxSpot).toFixed(1)} ${zeroY.toFixed(1)} L ${xOf(minSpot).toFixed(1)} ${zeroY.toFixed(1)} Z`;

    const yTicks = [maxY, (maxY + 0) / 2, 0, (minY + 0) / 2, minY].map((val) => ({
      val: Math.round(val),
      y: yOf(val),
    }));

    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const s = minSpot + t * (maxSpot - minSpot);
      return { spot: Math.round(s), x: xOf(s) };
    });

    return {
      minSpot,
      maxSpot,
      minY,
      maxY,
      zeroY,
      xOf,
      yOf,
      expiryPath,
      t0Path,
      areaPath,
      yTicks,
      xTicks,
    };
  }, [points, innerW, innerH]);

  if (!geometry) return null;

  const activePt = hoverIdx !== null ? points[hoverIdx] : null;
  const clipId = `payoff-clip-${strategyName.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-4 text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-400 inline-block" />
            <span>Expiry Payoff</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t border-dashed border-sky-400 inline-block" />
            <span>Black-Scholes Mid-Term</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
            <span>Spot ₹{spotPrice.toLocaleString('en-IN')}</span>
          </span>
        </div>

        {activePt ? (
          <div className="font-mono text-[11px] bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 flex items-center gap-3">
            <span>@ ₹{activePt.spot.toLocaleString('en-IN')}</span>
            <span
              className={
                activePt.expiryPnl >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'
              }
            >
              Expiry: {activePt.expiryPnl >= 0 ? '+' : ''}
              {formatInr(activePt.expiryPnl)}
            </span>
            <span className="text-sky-400">
              BS Mid: {activePt.t0Pnl >= 0 ? '+' : ''}
              {formatInr(activePt.t0Pnl)}
            </span>
          </div>
        ) : (
          <span className="text-slate-500 font-mono">Hover chart for P&amp;L at any level</span>
        )}
      </div>

      <div className="relative w-full overflow-hidden rounded-xl bg-[#080D1A] border border-slate-800/90 p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          onMouseLeave={() => setHoverIdx(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * width;
            const frac = (relX - padL) / innerW;
            const idx = Math.max(
              0,
              Math.min(points.length - 1, Math.round(frac * (points.length - 1)))
            );
            setHoverIdx(idx);
          }}
        >
          <defs>
            <clipPath id={`${clipId}-profit`}>
              <rect
                x={padL}
                y={padT}
                width={innerW}
                height={Math.max(0, geometry.zeroY - padT)}
              />
            </clipPath>
            <clipPath id={`${clipId}-loss`}>
              <rect
                x={padL}
                y={geometry.zeroY}
                width={innerW}
                height={Math.max(0, padT + innerH - geometry.zeroY)}
              />
            </clipPath>
          </defs>

          {/* Grid & Y labels */}
          {geometry.yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padL}
                x2={padL + innerW}
                y1={tick.y}
                y2={tick.y}
                stroke={tick.val === 0 ? '#475569' : '#1E293B'}
                strokeDasharray={tick.val === 0 ? '4 4' : '2 3'}
                strokeWidth={tick.val === 0 ? 1.2 : 1}
              />
              <text
                x={padL - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {tick.val === 0
                  ? '₹0'
                  : `${tick.val > 0 ? '+' : '-'}₹${Math.abs(tick.val) >= 1000 ? `${(Math.abs(tick.val) / 1000).toFixed(1)}k` : Math.abs(tick.val)}`}
              </text>
            </g>
          ))}

          {/* X labels */}
          {geometry.xTicks.map((tick, idx) => (
            <text
              key={idx}
              x={tick.x}
              y={height - 10}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-mono"
            >
              {tick.spot.toLocaleString('en-IN')}
            </text>
          ))}

          {/* Shaded profit / loss areas */}
          <path
            d={geometry.areaPath}
            clipPath={`url(#${clipId}-profit)`}
            fill="rgba(16, 185, 129, 0.16)"
          />
          <path
            d={geometry.areaPath}
            clipPath={`url(#${clipId}-loss)`}
            fill="rgba(244, 63, 94, 0.14)"
          />

          {/* Current Spot Vertical Marker */}
          {spotPrice >= geometry.minSpot && spotPrice <= geometry.maxSpot && (
            <line
              x1={geometry.xOf(spotPrice)}
              x2={geometry.xOf(spotPrice)}
              y1={padT}
              y2={padT + innerH}
              stroke="#F59E0B"
              strokeWidth={1.2}
              strokeDasharray="3 3"
              opacity={0.85}
            />
          )}

          {/* Target or Range Limits */}
          {!showRangeLimits &&
            targetPrice &&
            targetPrice >= geometry.minSpot &&
            targetPrice <= geometry.maxSpot && (
              <line
                x1={geometry.xOf(targetPrice)}
                x2={geometry.xOf(targetPrice)}
                y1={padT}
                y2={padT + innerH}
                stroke="#34D399"
                strokeWidth={1.2}
                strokeDasharray="2 2"
                opacity={0.75}
              />
            )}

          {showRangeLimits && lowerLimit && upperLimit && (
            <>
              {lowerLimit >= geometry.minSpot && lowerLimit <= geometry.maxSpot && (
                <line
                  x1={geometry.xOf(lowerLimit)}
                  x2={geometry.xOf(lowerLimit)}
                  y1={padT}
                  y2={padT + innerH}
                  stroke="#38BDF8"
                  strokeWidth={1.2}
                  strokeDasharray="2 2"
                />
              )}
              {upperLimit >= geometry.minSpot && upperLimit <= geometry.maxSpot && (
                <line
                  x1={geometry.xOf(upperLimit)}
                  x2={geometry.xOf(upperLimit)}
                  y1={padT}
                  y2={padT + innerH}
                  stroke="#38BDF8"
                  strokeWidth={1.2}
                  strokeDasharray="2 2"
                />
              )}
            </>
          )}

          {/* BS Mid-Term curve */}
          <path
            d={geometry.t0Path}
            fill="none"
            stroke="#38BDF8"
            strokeWidth={1.6}
            strokeDasharray="5 4"
            opacity={0.9}
          />

          {/* Expiry Payoff curve */}
          <path
            d={geometry.expiryPath}
            fill="none"
            stroke="#10B981"
            strokeWidth={2.4}
            strokeLinejoin="round"
          />

          {/* Hover Crosshair */}
          {activePt && (
            <g>
              <line
                x1={geometry.xOf(activePt.spot)}
                x2={geometry.xOf(activePt.spot)}
                y1={padT}
                y2={padT + innerH}
                stroke="#94A3B8"
                strokeWidth={1}
                strokeDasharray="2 2"
              />
              <circle
                cx={geometry.xOf(activePt.spot)}
                cy={geometry.yOf(activePt.expiryPnl)}
                r={4.5}
                fill={activePt.expiryPnl >= 0 ? '#10B981' : '#F43F5E'}
                stroke="#0F172A"
                strokeWidth={1.5}
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
