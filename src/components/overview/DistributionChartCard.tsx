import React from 'react';
import { formatCrores } from '../../services/googleSheetsOverview';
import { formatRupeesCompact } from './analyticsUtils';

export interface DistributionDatum {
  label: string;
  count: number;
  balance: number;
  saleDeed?: number;
}

interface DistributionChartCardProps {
  title: string;
  subtitle: string;
  data: DistributionDatum[];
  showSaleDeed?: boolean;
  onSelectLabel?: (label: string) => void;
  activeLabel?: string;
}

const PALETTE = [
  '#3B82F6', // blue
  '#10B981', // emerald
  '#F59E0B', // amber
  '#0EA5E9', // sky
  '#8B5CF6', // violet
  '#F43F5E', // rose
  '#64748B', // slate
];

export const DistributionChartCard: React.FC<DistributionChartCardProps> = ({
  title,
  subtitle,
  data,
  showSaleDeed = false,
  onSelectLabel,
  activeLabel,
}) => {
  const [hoveredLabel, setHoveredLabel] = React.useState<string | null>(null);
  const totalCount = React.useMemo(
    () => data.reduce((acc, d) => acc + d.count, 0),
    [data]
  );

  // Build SVG donut arcs
  const radius = 56;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;

  const segments = React.useMemo(() => {
    let cumulativeFraction = 0;
    return data.map((d, idx) => {
      const fraction = totalCount > 0 ? d.count / totalCount : 0;
      const dashLength = Math.max(0, fraction * circumference);
      const offset = -cumulativeFraction * circumference;
      cumulativeFraction += fraction;
      return {
        ...d,
        color: PALETTE[idx % PALETTE.length],
        fraction,
        pct: totalCount > 0 ? (d.count / totalCount) * 100 : 0,
        dashLength,
        offset,
      };
    });
  }, [data, totalCount, circumference]);

  const focused =
    segments.find((s) => s.label === hoveredLabel) ??
    segments.find((s) => s.label === activeLabel) ??
    null;

  return (
    <section className="bg-[#0D1524] border border-[#1E2B42] rounded-xl p-5 flex flex-col">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
      </div>

      {data.length === 0 || totalCount === 0 ? (
        <div className="flex-1 flex items-center justify-center py-10 text-xs text-slate-500">
          No records match the current filters.
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 flex-1">
          {/* Interactive Donut Ring Chart */}
          <div className="relative w-[156px] h-[156px] shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 156 156"
              className="w-[156px] h-[156px] -rotate-90"
              role="img"
              aria-label={title}
            >
              <circle
                cx="78"
                cy="78"
                r={radius}
                fill="none"
                stroke="#1E2B42"
                strokeWidth={strokeWidth}
                opacity="0.35"
              />
              {segments.map((seg) => {
                const isDimmed =
                  (hoveredLabel !== null && hoveredLabel !== seg.label) ||
                  (hoveredLabel === null &&
                    activeLabel !== undefined &&
                    activeLabel !== 'ALL' &&
                    activeLabel !== seg.label);
                return (
                  <circle
                    key={seg.label}
                    cx="78"
                    cy="78"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={hoveredLabel === seg.label ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={`${Math.max(seg.dashLength - (data.length > 1 ? 1.5 : 0), 0)} ${circumference}`}
                    strokeDashoffset={seg.offset}
                    strokeLinecap="butt"
                    opacity={isDimmed ? 0.35 : 1}
                    className="transition-all duration-150 cursor-pointer"
                    onMouseEnter={() => setHoveredLabel(seg.label)}
                    onMouseLeave={() => setHoveredLabel(null)}
                    onClick={() => onSelectLabel?.(seg.label)}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <div className="text-xl font-semibold text-white font-mono-tabular leading-tight">
                {focused ? focused.count.toLocaleString() : totalCount.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-400 leading-tight mt-0.5 max-w-[82px] truncate">
                {focused ? `${focused.pct.toFixed(1).replace(/\.0$/, '')}%` : 'Total Units'}
              </div>
              {focused && (
                <div className="text-[10px] font-mono-tabular text-amber-300 leading-tight mt-0.5">
                  {formatCrores(focused.balance)}
                </div>
              )}
            </div>
          </div>

          {/* Horizontal Bar Breakdown Legend */}
          <div className="flex-1 w-full space-y-2.5 min-w-0">
            {segments.map((seg) => {
              const isHighlighted =
                hoveredLabel === seg.label || activeLabel === seg.label;
              return (
                <button
                  key={seg.label}
                  type="button"
                  onMouseEnter={() => setHoveredLabel(seg.label)}
                  onMouseLeave={() => setHoveredLabel(null)}
                  onClick={() => onSelectLabel?.(seg.label)}
                  className={`w-full text-left rounded-lg px-2 py-1.5 transition-colors cursor-pointer ${
                    isHighlighted ? 'bg-[#17243C]' : 'hover:bg-[#131E33]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: seg.color }}
                        aria-hidden="true"
                      />
                      <span className="text-slate-200 font-medium truncate" title={seg.label}>
                        {seg.label}
                      </span>
                    </div>
                    <div className="font-mono-tabular whitespace-nowrap text-right shrink-0">
                      <span className="text-white font-semibold">{seg.count}</span>
                      <span className="text-slate-400 ml-1 text-[11px]">
                        ({seg.pct.toFixed(1).replace(/\.0$/, '')}%)
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded bg-[#080D17] overflow-hidden">
                    <div
                      className="h-full rounded transition-all duration-300"
                      style={{
                        width: `${Math.max(seg.pct, 1)}%`,
                        backgroundColor: seg.color,
                      }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] font-mono-tabular text-slate-400">
                    <span>
                      {showSaleDeed && seg.saleDeed !== undefined
                        ? `SD: ${formatRupeesCompact(seg.saleDeed)}`
                        : 'Pending Balance'}
                    </span>
                    <span className="text-amber-300 font-medium">
                      {formatCrores(seg.balance)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
