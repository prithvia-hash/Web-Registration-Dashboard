import React from 'react';
import { ParsedUnitRow } from '../../types/overview';
import { formatCrores } from '../../services/googleSheetsOverview';

interface RegisteredComboChartProps {
  rows: ParsedUnitRow[];
  selectedFY: string;
  onSelectMonth?: (
    monthKey: string,
    monthLabel: string,
    filter: 'all' | 'ready' | 'notReady'
  ) => void;
}

interface CumulativeMonthPoint {
  monthKey: string;
  monthLabel: string;
  // Monthly incremental counts
  monthReadyCount: number;
  monthNotReadyCount: number;
  monthTotalCount: number;
  // Cumulative running totals up to this month
  readyCount: number;
  notReadyCount: number;
  totalCount: number;
  readyBalance: number;
  notReadyBalance: number;
  totalBalance: number;
  isFuture: boolean;
}

type LineKey = 'total' | 'ready' | 'notReady';

const LINE_META: Record<
  LineKey,
  {
    label: string;
    stroke: string;
    swatchClass: string;
    textClass: string;
    dotClass: string;
    dashed?: boolean;
    getter: (p: CumulativeMonthPoint) => number;
  }
> = {
  total: {
    label: 'Cumulative Total Balance',
    stroke: '#FBBF24',
    swatchClass: 'bg-amber-600 dark:bg-amber-400',
    textClass: 'text-amber-300',
    dotClass: 'bg-amber-600 dark:bg-amber-400',
    getter: (p) => p.totalBalance,
  },
  ready: {
    label: 'Cumulative Ready Balance',
    stroke: '#38BDF8',
    swatchClass: 'bg-sky-600 dark:bg-sky-400',
    textClass: 'text-sky-300',
    dotClass: 'bg-sky-600 dark:bg-sky-400',
    dashed: true,
    getter: (p) => p.readyBalance,
  },
  notReady: {
    label: 'Cumulative Not Ready Balance',
    stroke: '#FB7185',
    swatchClass: 'bg-rose-600 dark:bg-rose-400',
    textClass: 'text-rose-300',
    dotClass: 'bg-rose-600 dark:bg-rose-400',
    getter: (p) => p.notReadyBalance,
  },
};

const LINE_ORDER: LineKey[] = ['total', 'ready', 'notReady'];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function toMonthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return monthKey;
  return `${SHORT_MONTHS[m - 1]} '${String(y).slice(-2)}`;
}

function parseFyStartYear(fyLabel: string): number | null {
  const match = fyLabel.match(/April\s+(\d{4})/i);
  if (!match) return null;
  const year = Number(match[1]);
  return Number.isFinite(year) ? year : null;
}

function buildFyMonthKeys(startYear: number): string[] {
  const keys: string[] = [];
  for (let i = 0; i < 12; i += 1) {
    const monthIndex = (3 + i) % 12;
    const year = monthIndex >= 3 ? startYear : startYear + 1;
    keys.push(`${year}-${String(monthIndex + 1).padStart(2, '0')}`);
  }
  return keys;
}

function getRegDate(r: ParsedUnitRow): Date | null {
  const d = r.actualRegDate ?? r.colAVDate ?? r.colSDate;
  if (!d) return null;
  const parsed = d instanceof Date ? d : new Date(String(d));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export const RegisteredComboChart: React.FC<RegisteredComboChartProps> = ({
  rows,
  selectedFY,
  onSelectMonth,
}) => {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);
  const [hoveredLine, setHoveredLine] = React.useState<LineKey | null>(null);
  const plotRef = React.useRef<HTMLDivElement | null>(null);
  const [plotSize, setPlotSize] = React.useState<{ width: number; height: number }>({
    width: 600,
    height: 220,
  });

  const points = React.useMemo<CumulativeMonthPoint[]>(() => {
    const byMonth = new Map<
      string,
      {
        readyCount: number;
        notReadyCount: number;
        readyBalance: number;
        notReadyBalance: number;
      }
    >();

    for (const r of rows) {
      const dt = getRegDate(r);
      if (!dt) continue;
      const key = toMonthKey(dt);
      const entry = byMonth.get(key) ?? {
        readyCount: 0,
        notReadyCount: 0,
        readyBalance: 0,
        notReadyBalance: 0,
      };
      const bal = r.balanceAmount || 0;
      if (r.isUnitReady) {
        entry.readyCount += 1;
        entry.readyBalance += bal;
      } else {
        entry.notReadyCount += 1;
        entry.notReadyBalance += bal;
      }
      byMonth.set(key, entry);
    }

    const fyStartYear = selectedFY === 'ALL' ? null : parseFyStartYear(selectedFY);
    const currentMonthKey = toMonthKey(new Date());
    const monthKeys =
      fyStartYear !== null
        ? buildFyMonthKeys(fyStartYear)
        : Array.from(byMonth.keys())
            .filter((k) => k <= currentMonthKey)
            .sort((a, b) => a.localeCompare(b));

    let runReadyCount = 0;
    let runNotReadyCount = 0;
    let runReadyBalance = 0;
    let runNotReadyBalance = 0;

    // Seed any units whose actual reg date precedes the selected FY start month
    // so the cumulative curve reconciles with Registered Units Breakup total.
    if (monthKeys.length > 0 && fyStartYear !== null) {
      const firstKey = monthKeys[0];
      for (const [key, val] of byMonth.entries()) {
        if (key < firstKey) {
          runReadyCount += val.readyCount;
          runNotReadyCount += val.notReadyCount;
          runReadyBalance += val.readyBalance;
          runNotReadyBalance += val.notReadyBalance;
        }
      }
    }

    const result: CumulativeMonthPoint[] = [];
    for (const key of monthKeys) {
      const isFuture = key > currentMonthKey;
      if (isFuture) {
        result.push({
          monthKey: key,
          monthLabel: formatMonthLabel(key),
          monthReadyCount: 0,
          monthNotReadyCount: 0,
          monthTotalCount: 0,
          readyCount: 0,
          notReadyCount: 0,
          totalCount: 0,
          readyBalance: 0,
          notReadyBalance: 0,
          totalBalance: 0,
          isFuture: true,
        });
        continue;
      }

      const cur = byMonth.get(key) ?? {
        readyCount: 0,
        notReadyCount: 0,
        readyBalance: 0,
        notReadyBalance: 0,
      };
      runReadyCount += cur.readyCount;
      runNotReadyCount += cur.notReadyCount;
      runReadyBalance += cur.readyBalance;
      runNotReadyBalance += cur.notReadyBalance;

      result.push({
        monthKey: key,
        monthLabel: formatMonthLabel(key),
        monthReadyCount: cur.readyCount,
        monthNotReadyCount: cur.notReadyCount,
        monthTotalCount: cur.readyCount + cur.notReadyCount,
        readyCount: runReadyCount,
        notReadyCount: runNotReadyCount,
        totalCount: runReadyCount + runNotReadyCount,
        readyBalance: runReadyBalance,
        notReadyBalance: runNotReadyBalance,
        totalBalance: runReadyBalance + runNotReadyBalance,
        isFuture: false,
      });
    }
    return result;
  }, [rows, selectedFY]);

  React.useEffect(() => {
    const el = plotRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setPlotSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [points.length]);

  const activeDataPoints = points.filter((p) => !p.isFuture);
  const rawMaxCount = Math.max(1, ...activeDataPoints.map((p) => p.totalCount));
  const countHeadroom = Math.max(rawMaxCount + 2, Math.ceil(rawMaxCount * 1.15));
  const countStep =
    countHeadroom <= 40 ? 10 : countHeadroom <= 100 ? 20 : countHeadroom <= 250 ? 50 : 100;
  const maxCount = Math.max(countStep, Math.ceil(countHeadroom / countStep) * countStep);
  const maxBalance = Math.max(
    1,
    ...activeDataPoints.map((p) => Math.max(p.totalBalance, p.readyBalance, p.notReadyBalance))
  );

  const svgW = plotSize.width;
  const svgH = plotSize.height;
  const colW = points.length > 0 ? svgW / points.length : svgW;
  const minChartWidth = Math.max(540, points.length * 46);

  const getPointXY = (i: number, value: number) => {
    const x = i * colW + colW / 2;
    const usableH = Math.max(10, svgH - 22);
    const y = svgH - (value / maxBalance) * usableH - 10;
    return { x, y };
  };

  const buildPolyline = (getter: (p: CumulativeMonthPoint) => number): string =>
    points
      .map((p, i) => {
        if (p.isFuture) return null;
        const { x, y } = getPointXY(i, getter(p));
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .filter((s): s is string => s !== null)
      .join(' ');

  const handlePlotMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (points.length === 0 || !plotRef.current) return;
    const rect = plotRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const idx = Math.max(
      0,
      Math.min(points.length - 1, Math.floor((relX / rect.width) * points.length))
    );
    if (points[idx].isFuture) {
      setHoveredIdx(null);
      setHoveredLine(null);
      return;
    }
    setHoveredIdx(idx);

    let closestKey: LineKey | null = null;
    let closestDist = 18;
    for (const key of LINE_ORDER) {
      const { y } = getPointXY(idx, LINE_META[key].getter(points[idx]));
      const dist = Math.abs(relY - y);
      if (dist <= closestDist) {
        closestDist = dist;
        closestKey = key;
      }
    }
    setHoveredLine(closestKey);
  };

  const handlePlotMouseLeave = () => {
    setHoveredIdx(null);
    setHoveredLine(null);
  };

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const activeDot =
    activePoint && hoveredIdx !== null && hoveredLine
      ? getPointXY(hoveredIdx, LINE_META[hoveredLine].getter(activePoint))
      : null;

  const formatExactInr = (value: number): string =>
    `₹${Math.round(value).toLocaleString('en-IN')}`;

  return (
    <section className="h-full bg-[#0D1524] border border-[#1E2B42] rounded-xl p-5 flex flex-col gap-3.5">
      <div className="space-y-0.5 shrink-0">
        <h3 className="text-base font-semibold text-white tracking-tight">
          Registered Readiness &amp; Balance Trend
        </h3>
        <p className="text-xs text-slate-400">
          Cumulative monthly counts and balances · Hover any month or balance line for exact totals
        </p>
      </div>

      {/* Legend */}
      <div className="shrink-0 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold text-slate-300">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span
            className="w-3 h-3 rounded-xs bg-emerald-600 dark:bg-emerald-400"
            aria-hidden="true"
          />
          Unit Ready
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span
            className="w-3 h-3 rounded-xs bg-slate-400 dark:bg-slate-600"
            aria-hidden="true"
          />
          Unit Not Ready
        </span>
        {LINE_ORDER.map((key) => {
          const meta = LINE_META[key];
          return (
            <span
              key={key}
              className="inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span
                className={`w-4 h-[3px] rounded-full inline-block ${meta.swatchClass}`}
                aria-hidden="true"
              />
              {meta.label}
            </span>
          );
        })}
      </div>

      {points.length === 0 ? (
        <div className="flex-1 min-h-[260px] flex items-center justify-center text-xs text-slate-400">
          No registered unit trend data for the selected financial year.
        </div>
      ) : (
        <div className="overflow-x-auto flex-1 flex flex-col min-h-[260px] pt-2">
          <div
            className="flex-1 flex flex-col"
            style={{ minWidth: `${minChartWidth}px` }}
          >
            <div className="relative flex-1 flex">
              {/* Left axis: Cumulative Counts */}
              <div className="w-9 shrink-0 flex flex-col justify-between pb-1 pr-2 text-right font-mono-tabular text-[11px] font-semibold text-slate-400">
                <span>{maxCount}</span>
                <span>{Math.round(maxCount * 0.75)}</span>
                <span>{Math.round(maxCount / 2)}</span>
                <span>{Math.round(maxCount * 0.25)}</span>
                <span>0</span>
              </div>

              {/* Chart Area */}
              <div
                ref={plotRef}
                onMouseMove={handlePlotMouseMove}
                onMouseLeave={handlePlotMouseLeave}
                className="flex-1 relative border-b border-[#1E2B42]"
              >
                {/* Grid lines */}
                <div className="absolute inset-x-0 top-0 border-t border-[#1A253A]/70 pointer-events-none" />
                <div className="absolute inset-x-0 top-1/4 border-t border-[#1A253A]/50 border-dashed pointer-events-none" />
                <div className="absolute inset-x-0 top-1/2 border-t border-[#1A253A]/70 pointer-events-none" />
                <div className="absolute inset-x-0 top-3/4 border-t border-[#1A253A]/50 border-dashed pointer-events-none" />

                {/* Cumulative Stacked Bars */}
                <div
                  className="absolute inset-0 grid items-end px-1"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(1, points.length)}, minmax(0, 1fr))`,
                  }}
                >
                  {points.map((p, idx) => {
                    if (p.isFuture) {
                      return <div key={p.monthKey} className="relative h-full" />;
                    }
                    const totalH = (p.totalCount / maxCount) * 100;
                    const readyShare =
                      p.totalCount > 0 ? (p.readyCount / p.totalCount) * 100 : 0;
                    const notReadyShare = 100 - readyShare;
                    const readyAbsH = (p.readyCount / maxCount) * 100;
                    const notReadyAbsH = (p.notReadyCount / maxCount) * 100;
                    const isHovered = hoveredIdx === idx;
                    return (
                      <div
                        key={p.monthKey}
                        className="relative h-full flex items-end justify-center px-0.5"
                      >
                        <div
                          className={`w-[66%] max-w-[42px] rounded-t-lg overflow-hidden flex flex-col justify-end transition-opacity ${
                            hoveredLine
                              ? isHovered
                                ? 'opacity-55'
                                : 'opacity-30'
                              : isHovered
                                ? 'opacity-100'
                                : 'opacity-90'
                          }`}
                          style={{ height: `${Math.max(totalH, 0)}%` }}
                        >
                          <button
                            type="button"
                            aria-label={`${p.monthLabel} Cumulative Not Ready: ${p.notReadyCount}`}
                            disabled={!onSelectMonth || p.notReadyCount === 0}
                            onClick={() =>
                              onSelectMonth?.(p.monthKey, p.monthLabel, 'notReady')
                            }
                            className={`w-full flex items-center justify-center bg-slate-400 hover:bg-slate-500 dark:bg-slate-600 dark:hover:bg-slate-500 transition-colors ${
                              onSelectMonth && p.notReadyCount > 0
                                ? 'cursor-pointer'
                                : 'cursor-default'
                            }`}
                            style={{ height: `${notReadyShare}%` }}
                          >
                            {p.notReadyCount > 0 && notReadyAbsH >= 8 && (
                              <span className="text-[9.5px] font-mono-tabular font-bold leading-none text-slate-900 dark:text-slate-100 pointer-events-none">
                                {p.notReadyCount}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={`${p.monthLabel} Cumulative Unit Ready: ${p.readyCount}`}
                            disabled={!onSelectMonth || p.readyCount === 0}
                            onClick={() =>
                              onSelectMonth?.(p.monthKey, p.monthLabel, 'ready')
                            }
                            className={`w-full flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 transition-colors ${
                              onSelectMonth && p.readyCount > 0
                                ? 'cursor-pointer'
                                : 'cursor-default'
                            }`}
                            style={{ height: `${readyShare}%` }}
                          >
                            {p.readyCount > 0 && readyAbsH >= 8 && (
                              <span className="text-[9.5px] font-mono-tabular font-bold leading-none keep-white text-white dark:text-slate-950 pointer-events-none">
                                {p.readyCount}
                              </span>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Overlaid Cumulative Balance Lines SVG */}
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  aria-hidden="true"
                >
                  {LINE_ORDER.map((key) => {
                    const meta = LINE_META[key];
                    const isFocused = hoveredLine === key;
                    const dimmed = hoveredLine !== null && !isFocused;
                    return (
                      <polyline
                        key={key}
                        fill="none"
                        stroke={meta.stroke}
                        strokeWidth={
                          key === 'total'
                            ? isFocused
                              ? 3.8
                              : 2.8
                            : isFocused
                              ? 3.4
                              : 2.4
                        }
                        strokeOpacity={dimmed ? 0.3 : 1}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        strokeDasharray={meta.dashed ? '5 4' : undefined}
                        points={buildPolyline(meta.getter)}
                      />
                    );
                  })}

                  {LINE_ORDER.map((key) => {
                    const meta = LINE_META[key];
                    return (
                      <polyline
                        key={`hit-${key}`}
                        fill="none"
                        stroke="transparent"
                        strokeWidth="16"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        style={{ pointerEvents: 'stroke', cursor: 'crosshair' }}
                        points={buildPolyline(meta.getter)}
                        onMouseEnter={() => setHoveredLine(key)}
                        onMouseMove={(e) => {
                          if (!plotRef.current || points.length === 0) return;
                          const rect = plotRef.current.getBoundingClientRect();
                          const relX = e.clientX - rect.left;
                          const idx = Math.max(
                            0,
                            Math.min(
                              points.length - 1,
                              Math.floor((relX / rect.width) * points.length)
                            )
                          );
                          if (points[idx].isFuture) {
                            setHoveredIdx(null);
                            setHoveredLine(null);
                            return;
                          }
                          setHoveredIdx(idx);
                          setHoveredLine(key);
                        }}
                      />
                    );
                  })}
                </svg>

                {/* Top Total Data Labels (rendered above SVG lines so strokes never cross numbers) */}
                <div
                  className="absolute inset-0 grid items-end px-1 pointer-events-none z-10"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(1, points.length)}, minmax(0, 1fr))`,
                  }}
                >
                  {points.map((p) => {
                    if (p.isFuture || p.totalCount === 0) {
                      return <div key={`lbl-${p.monthKey}`} className="relative h-full" />;
                    }
                    const totalH = (p.totalCount / maxCount) * 100;
                    return (
                      <div key={`lbl-${p.monthKey}`} className="relative h-full">
                        <span
                          className="absolute left-1/2 -translate-x-1/2 px-1 py-[1px] rounded bg-white/90 dark:bg-[#0D1524]/85 text-[10.5px] font-mono-tabular font-bold text-white leading-none whitespace-nowrap"
                          style={{ bottom: `calc(${totalH}% + 3px)` }}
                        >
                          {p.totalCount}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Hover markers */}
                {activePoint &&
                  hoveredIdx !== null &&
                  LINE_ORDER.map((key) => {
                    const meta = LINE_META[key];
                    const { x, y } = getPointXY(hoveredIdx, meta.getter(activePoint));
                    const isFocused = hoveredLine === key;
                    return (
                      <span
                        key={`dot-${key}`}
                        aria-hidden="true"
                        className={`absolute rounded-full pointer-events-none -translate-x-1/2 -translate-y-1/2 border-2 border-white dark:border-[#0D1524] shadow-sm transition-transform ${
                          meta.dotClass
                        } ${isFocused ? 'w-3.5 h-3.5 scale-110 z-20' : 'w-2.5 h-2.5 z-10'}`}
                        style={{
                          left: `${(x / svgW) * 100}%`,
                          top: `${(y / svgH) * 100}%`,
                        }}
                      />
                    );
                  })}

                {/* Floating Tooltip */}
                {activePoint && hoveredIdx !== null && (
                  <div
                    className="absolute z-30 w-64 rounded-lg bg-[#080D17] border border-[#2A3D61] px-3 py-2.5 text-[11px] shadow-xl pointer-events-none space-y-2"
                    style={{
                      left:
                        hoveredIdx >= points.length - 3
                          ? undefined
                          : `min(calc(${(((hoveredIdx + 0.5) / Math.max(1, points.length)) * 100).toFixed(1)}% + 14px), calc(100% - 260px))`,
                      right:
                        hoveredIdx >= points.length - 3
                          ? `calc(${(((points.length - 0.5 - hoveredIdx) / Math.max(1, points.length)) * 100).toFixed(1)}% + 14px)`
                          : undefined,
                      top: activeDot
                        ? `${Math.max(4, Math.min(svgH - 196, activeDot.y - 68))}px`
                        : '8px',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#1A253A]">
                      <span className="font-bold text-white text-xs">
                        {activePoint.monthLabel}
                      </span>
                      <span className="text-[10.5px] font-semibold text-slate-400 font-mono-tabular">
                        {activePoint.totalCount} cum. units
                        {activePoint.monthTotalCount > 0
                          ? ` (+${activePoint.monthTotalCount})`
                          : ''}
                      </span>
                    </div>

                    {hoveredLine && (
                      <div className="py-1.5 px-2 rounded-md bg-[#131F34] border border-[#243452]">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-400">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full ${LINE_META[hoveredLine].dotClass}`}
                            />
                            <span>{LINE_META[hoveredLine].label}</span>
                          </span>
                          <span className="font-mono-tabular">
                            {hoveredLine === 'total'
                              ? activePoint.totalCount
                              : hoveredLine === 'ready'
                                ? activePoint.readyCount
                                : activePoint.notReadyCount}{' '}
                            units
                          </span>
                        </div>
                        <div
                          className={`mt-0.5 text-sm font-bold font-mono-tabular ${LINE_META[hoveredLine].textClass}`}
                        >
                          {formatCrores(LINE_META[hoveredLine].getter(activePoint))}
                        </div>
                        <div className="text-[10px] font-mono-tabular text-slate-400">
                          {formatExactInr(LINE_META[hoveredLine].getter(activePoint))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 text-[9.5px] font-semibold uppercase tracking-wide text-slate-500 px-1">
                        <span>Cumulative</span>
                        <span className="text-right">Units</span>
                        <span className="text-right">Balance</span>
                      </div>

                      <div
                        className={`grid grid-cols-[1fr_auto_auto] gap-x-3 items-center px-1 py-0.5 rounded tabular-nums ${
                          hoveredLine === 'ready'
                            ? 'bg-[#131F34] text-sky-300 font-bold'
                            : 'text-emerald-300 font-semibold'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span
                            className="w-2 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-400 shrink-0"
                            aria-hidden="true"
                          />
                          Unit Ready
                        </span>
                        <span className="font-mono-tabular text-right">
                          {activePoint.readyCount}
                        </span>
                        <span className="font-mono-tabular text-right whitespace-nowrap">
                          {formatCrores(activePoint.readyBalance)}
                        </span>
                      </div>

                      <div
                        className={`grid grid-cols-[1fr_auto_auto] gap-x-3 items-center px-1 py-0.5 rounded tabular-nums ${
                          hoveredLine === 'notReady'
                            ? 'bg-[#131F34] text-rose-300 font-bold'
                            : 'text-slate-300 font-semibold'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span
                            className="w-2 h-2 rounded-xs bg-slate-400 dark:bg-slate-600 shrink-0"
                            aria-hidden="true"
                          />
                          Unit Not Ready
                        </span>
                        <span className="font-mono-tabular text-right">
                          {activePoint.notReadyCount}
                        </span>
                        <span className="font-mono-tabular text-right whitespace-nowrap">
                          {formatCrores(activePoint.notReadyBalance)}
                        </span>
                      </div>

                      <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 items-center px-1 pt-1.5 mt-0.5 border-t border-[#1A253A] tabular-nums text-amber-300 font-semibold">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span
                            className="w-2 h-2 rounded-full bg-amber-600 dark:bg-amber-400 shrink-0"
                            aria-hidden="true"
                          />
                          Total
                        </span>
                        <span className="font-mono-tabular text-right">
                          {activePoint.totalCount}
                        </span>
                        <span className="font-mono-tabular text-right whitespace-nowrap">
                          {formatCrores(activePoint.totalBalance)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right axis: Cumulative Balance in Cr */}
              <div className="w-14 shrink-0 flex flex-col justify-between pb-1 pl-2 text-left font-mono-tabular text-[11px] font-semibold text-slate-400">
                <span>{formatCrores(maxBalance).replace(' Cr', '')}</span>
                <span>{formatCrores(maxBalance * 0.75).replace(' Cr', '')}</span>
                <span>{formatCrores(maxBalance / 2).replace(' Cr', '')}</span>
                <span>{formatCrores(maxBalance * 0.25).replace(' Cr', '')}</span>
                <span>₹0</span>
              </div>
            </div>

            {/* X-axis Month Labels */}
            <div className="flex pt-2 shrink-0">
              <div className="w-9 shrink-0" />
              <div
                className="flex-1 grid px-1"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, points.length)}, minmax(0, 1fr))`,
                }}
              >
                {points.map((p) => (
                  <button
                    key={p.monthKey}
                    type="button"
                    disabled={!onSelectMonth || p.isFuture || p.totalCount === 0}
                    onClick={() => onSelectMonth?.(p.monthKey, p.monthLabel, 'all')}
                    className="text-center text-[10.5px] font-mono-tabular font-semibold text-slate-400 hover:text-white hover:underline whitespace-nowrap px-0.5 cursor-pointer disabled:cursor-default disabled:hover:text-slate-400 disabled:no-underline"
                    title={
                      p.isFuture
                        ? p.monthLabel
                        : `${p.monthLabel} — ${p.totalCount} cumulative units (+${p.monthTotalCount} this month)`
                    }
                  >
                    {p.monthLabel}
                  </button>
                ))}
              </div>
              <div className="w-14 shrink-0" />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
