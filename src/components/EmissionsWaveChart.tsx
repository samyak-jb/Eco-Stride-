import React, { useMemo } from 'react';
import { Leaf } from 'lucide-react';
import { ComputedCommuteOption } from '../types/commute';
import { formatCo2, formatCurrency, formatDuration } from '../lib/emissions';

interface EmissionsWaveChartProps {
  options: ComputedCommuteOption[];
  selectedOptionId: string | null;
  onSelectOption: (id: string) => void;
}

export function EmissionsWaveChart({
  options,
  selectedOptionId,
  onSelectOption,
}: EmissionsWaveChartProps) {
  const chartData = useMemo(() => {
    if (options.length === 0) return null;
    // Order from lowest CO2 to highest so the wave glides upward gracefully
    const sorted = [...options].sort((a, b) => a.co2Kg - b.co2Kg);
    const maxCo2 = Math.max(0.05, ...sorted.map((o) => o.co2Kg));

    const width = 760;
    const height = 104;
    const padX = 44;
    const padTop = 18;
    const padBottom = 30;
    const plotW = width - padX * 2;
    const plotH = height - padTop - padBottom;

    const pts = sorted.map((opt, idx) => {
      const x =
        sorted.length === 1
          ? width / 2
          : padX + (idx / (sorted.length - 1)) * plotW;
      const ratio = opt.co2Kg / maxCo2;
      const y = padTop + (1 - ratio) * plotH;
      return { opt, x, y };
    });

    // Smooth cubic bezier wave path
    let lineD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const cx = (prev.x + cur.x) / 2;
      lineD += ` C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${cur.y.toFixed(1)}, ${cur.x.toFixed(1)} ${cur.y.toFixed(1)}`;
    }

    const baseLineY = height - padBottom;
    const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${baseLineY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseLineY.toFixed(1)} Z`;

    return { width, height, baseLineY, pts, lineD, areaD };
  }, [options]);

  if (!chartData) return null;

  return (
    <div className="glass-card sheen-once enter-bottom px-4 py-3 sm:px-5 sm:py-3.5 text-white">
      <div className="flex items-center justify-between gap-2 pb-1.5">
        <div className="flex items-center gap-2 text-[12.5px] font-semibold text-white">
          <Leaf className="h-3.5 w-3.5 text-emerald-300" strokeWidth={2} />
          <span>CO₂ comparison by mode</span>
        </div>
        <span className="text-[11px] font-medium text-white/70 tabular-nums">
          All {chartData.pts.length} modes · lowest to highest
        </span>
      </div>

      {/* Full-width SVG Wave Curve */}
      <svg
        viewBox={`0 0 ${chartData.width} ${chartData.height}`}
        className="h-[84px] w-full overflow-visible"
        role="img"
        aria-label="CO2 emissions curve across all commute modes"
      >
        <defs>
          <linearGradient id="co2StrokeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6ee7b7" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#fca5a5" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="co2FillGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle baseline */}
        <line
          x1="20"
          y1={chartData.baseLineY}
          x2={chartData.width - 20}
          y2={chartData.baseLineY}
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1"
        />

        <path
          d={chartData.areaD}
          fill="url(#co2FillGrad)"
          className="chart-fill-wipe"
        />
        <path
          d={chartData.lineD}
          fill="none"
          stroke="url(#co2StrokeGrad)"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="chart-stroke-draw"
        />

        {chartData.pts.map(({ opt, x, y }) => {
          const isSelected = opt.id === selectedOptionId;
          return (
            <g
              key={opt.id}
              className="cursor-pointer"
              onClick={() => onSelectOption(opt.id)}
            >
              <line
                x1={x}
                y1={y}
                x2={x}
                y2={chartData.baseLineY}
                stroke={opt.color}
                strokeOpacity={isSelected ? 0.55 : 0.18}
                strokeWidth="1"
                strokeDasharray="2 3"
              />
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 6 : 4.2}
                fill={opt.color}
                stroke="#ffffff"
                strokeWidth={isSelected ? 2.2 : 1.4}
              />
              {isSelected && (
                <circle
                  cx={x}
                  cy={y}
                  r="10.5"
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.4"
                  strokeWidth="1.5"
                />
              )}
              <text
                x={x}
                y={chartData.baseLineY + 13}
                textAnchor="middle"
                fill={isSelected ? '#ffffff' : 'rgba(255,255,255,0.82)'}
                fontSize="10.5"
                fontWeight={isSelected ? '600' : '500'}
                fontFamily="Inter, sans-serif"
              >
                {opt.shortLabel}
              </text>
              <text
                x={x}
                y={chartData.baseLineY + 25}
                textAnchor="middle"
                fill={isSelected ? '#a7f3d0' : 'rgba(255,255,255,0.62)'}
                fontSize="9.5"
                fontFamily="Inter, sans-serif"
              >
                {formatCo2(opt.co2Kg)}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Complete Grid of ALL Modes */}
      <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-[repeat(auto-fit,minmax(106px,1fr))] gap-1.5">
        {chartData.pts.map(({ opt }) => {
          const isSelected = opt.id === selectedOptionId;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectOption(opt.id)}
              className={`rounded-xl px-2.5 py-1.5 text-left transition-colors border ${
                isSelected
                  ? 'border-white/55 bg-white/22 text-white'
                  : 'border-white/14 bg-white/8 text-white/85 hover:bg-white/16 hover:border-white/30'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="h-2 w-2 rounded-full shrink-0 ring-1 ring-white/50"
                  style={{ backgroundColor: opt.color }}
                  aria-hidden="true"
                />
                <span className="text-[11px] font-semibold truncate">
                  {opt.shortLabel}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] tabular-nums text-white/80">
                <span className="inline-flex items-center gap-0.5 text-emerald-200">
                  <Leaf className="h-2.5 w-2.5 text-emerald-300 shrink-0" strokeWidth={2} />
                  {formatCo2(opt.co2Kg)}
                </span>
                <span className="truncate">
                  {formatCurrency(opt.costRs)} · {formatDuration(opt.durationMin)}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
