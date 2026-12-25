import React from 'react';
import { HorizontalTypeBarRow } from '../../types/overview';

interface HorizontalStackedChartProps {
  data: HorizontalTypeBarRow[];
  onSelectType?: (
    type: HorizontalTypeBarRow['type'],
    timeframe: TimeframeFilter
  ) => void;
}

const SEGMENTS: {
  key: keyof Pick<
    HorizontalTypeBarRow,
    'thisWeek' | 'nextWeek' | 'nextWeekToMonthEnd' | 'nextMonth'
  >;
  label: string;
  barClass: string;
  labelClass: string;
  swatchClass: string;
}[] = [
  {
    key: 'thisWeek',
    label: 'This Week',
    barClass: 'bg-emerald-600 dark:bg-emerald-400',
    labelClass: 'keep-white text-white dark:text-slate-950',
    swatchClass: 'bg-emerald-600 dark:bg-emerald-400',
  },
  {
    key: 'nextWeek',
    label: 'Next Week',
    barClass: 'bg-sky-600 dark:bg-sky-400',
    labelClass: 'keep-white text-white dark:text-slate-950',
    swatchClass: 'bg-sky-600 dark:bg-sky-400',
  },
  {
    key: 'nextWeekToMonthEnd',
    label: 'Next Week to Month End',
    barClass: 'bg-amber-500 dark:bg-amber-400',
    labelClass: 'text-slate-950',
    swatchClass: 'bg-amber-500 dark:bg-amber-400',
  },
  {
    key: 'nextMonth',
    label: 'Next Month',
    barClass: 'bg-indigo-600 dark:bg-indigo-400',
    labelClass: 'keep-white text-white dark:text-slate-950',
    swatchClass: 'bg-indigo-600 dark:bg-indigo-400',
  },
];

export type TimeframeFilter =
  | 'all'
  | 'thisWeek'
  | 'nextWeek'
  | 'nextWeekToMonthEnd'
  | 'nextMonth';

const TIMEFRAME_OPTIONS: { value: TimeframeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'thisWeek', label: 'This Week' },
  { value: 'nextWeek', label: 'Next Week' },
  { value: 'nextWeekToMonthEnd', label: 'Next Week to Month End' },
  { value: 'nextMonth', label: 'Next Month' },
];

export const HorizontalStackedChart: React.FC<HorizontalStackedChartProps> = ({
  data,
  onSelectType,
}) => {
  const [timeframe, setTimeframe] = React.useState<TimeframeFilter>('all');
  const [hoveredType, setHoveredType] = React.useState<string | null>(null);

  const activeSegments = React.useMemo(
    () =>
      timeframe === 'all'
        ? SEGMENTS
        : SEGMENTS.filter((seg) => seg.key === timeframe),
    [timeframe]
  );

  const displayRows = React.useMemo(
    () =>
      data.map((row) => ({
        row,
        displayTotal: timeframe === 'all' ? row.total : row[timeframe],
      })),
    [data, timeframe]
  );

  const rawMax = Math.max(0, ...displayRows.map((d) => d.displayTotal));
  const step =
    rawMax <= 5
      ? 1
      : rawMax <= 10
        ? 2
        : rawMax <= 25
          ? 5
          : rawMax <= 50
            ? 10
            : rawMax <= 100
              ? 20
              : rawMax <= 250
                ? 50
                : 100;
  const axisMax = Math.max(step, Math.ceil(rawMax / step) * step);
  const xTicks = React.useMemo(() => {
    const ticks: number[] = [];
    for (let t = 0; t <= axisMax; t += step) {
      ticks.push(t);
    }
    return ticks;
  }, [axisMax, step]);

  const selectedLabel =
    TIMEFRAME_OPTIONS.find((opt) => opt.value === timeframe)?.label ?? 'All';

  const hoveredRow = hoveredType
    ? displayRows.find((d) => d.row.type === hoveredType)
    : undefined;

  return (
    <section className="h-full bg-[#0D1524] border border-[#1E2B42] rounded-xl p-5 flex flex-col gap-3.5">
      <div className="space-y-3 shrink-0">
        <div className="space-y-0.5 min-w-0">
          <h3 className="text-base font-semibold text-white tracking-tight">
            Expected by Registration Type
          </h3>
          <p className="text-xs text-slate-400">
            {`Builder, Landlord, AGPA, and Mortgage · ${selectedLabel}`}
          </p>
        </div>

        {/* Timeframe selector */}
        <div
          role="tablist"
          aria-label="Filter registration type chart by timeframe"
          className="flex flex-wrap items-center gap-1 pb-1.5 border-b border-[#1A253A]"
        >
          {TIMEFRAME_OPTIONS.map((opt) => {
            const isActive = timeframe === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setTimeframe(opt.value)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#131F34]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontal Bar Graph with Y-axis (Types) and X-axis (Count) */}
      <div className="flex-1 flex flex-col justify-center min-h-[230px] pt-1">
        <div className="flex flex-col flex-1 min-h-[190px]">
          {/* Plot Rows: each Y-axis label shares its exact flex row with its bar */}
          <div className="flex-1 flex flex-col relative">
            {/* Shared vertical gridlines & left Y-axis spine (aligned to bar plot area only) */}
            <div className="absolute inset-y-0 left-[74px] right-7 border-l border-b border-slate-500/70 pointer-events-none">
              {xTicks.map((t) => {
                if (t === 0) return null;
                const leftPct = (t / axisMax) * 100;
                return (
                  <div
                    key={`grid-${t}`}
                    className="absolute inset-y-0 border-l border-dashed border-[#1E2B42]/90"
                    style={{ left: `${leftPct}%` }}
                  />
                );
              })}
            </div>

            <div className="relative z-10 flex-1 flex flex-col justify-evenly py-1">
              {displayRows.map(({ row, displayTotal }) => {
                const isHovered = hoveredType === row.type;
                const isClickable = Boolean(onSelectType);
                const totalWidthPct = (displayTotal / axisMax) * 100;
                return (
                  <div key={row.type} className="flex items-center h-9">
                    {/* Y-Axis Category Label */}
                    <button
                      type="button"
                      onClick={() => onSelectType?.(row.type, timeframe)}
                      onMouseEnter={() => setHoveredType(row.type)}
                      onMouseLeave={() => setHoveredType(null)}
                      className={`w-[74px] shrink-0 h-full flex items-center justify-end pr-2.5 text-right text-[12px] font-semibold transition-colors ${
                        hoveredType === row.type ? 'text-white' : 'text-slate-300'
                      } ${onSelectType ? 'cursor-pointer hover:underline' : 'cursor-default'}`}
                      title={`View ${row.type} units for ${selectedLabel}`}
                    >
                      {row.type}
                    </button>

                    {/* Horizontal Bar Slot */}
                    <div className="flex-1 min-w-0 pr-7 h-full flex items-center">
                      <button
                        type="button"
                        onClick={() => onSelectType?.(row.type, timeframe)}
                        onMouseEnter={() => setHoveredType(row.type)}
                        onMouseLeave={() => setHoveredType(null)}
                        className={`group w-full h-7 flex items-center focus:outline-none focus:ring-2 focus:ring-amber-400 rounded-r-md ${
                          isClickable ? 'cursor-pointer' : 'cursor-default'
                        }`}
                        title={`View ${row.type} units for ${selectedLabel} (${displayTotal})`}
                      >
                        {displayTotal > 0 ? (
                          <>
                            <div
                              className="h-full flex items-center rounded-r-md overflow-hidden transition-all duration-150"
                              style={{ width: `${Math.max(totalWidthPct, 2)}%` }}
                            >
                              {activeSegments.map((seg) => {
                                const val = row[seg.key];
                                if (val <= 0) return null;
                                const segSharePct = (val / displayTotal) * 100;
                                const absWidthPct = (val / axisMax) * 100;
                                return (
                                  <div
                                    key={seg.key}
                                    className={`${seg.barClass} h-full flex items-center justify-center min-w-0 transition-opacity duration-150 ${
                                      isHovered ? 'opacity-100' : 'opacity-90'
                                    }`}
                                    style={{ width: `${segSharePct}%` }}
                                  >
                                    {absWidthPct >= 10 && (
                                      <span
                                        className={`text-[10.5px] font-mono-tabular font-bold leading-none ${seg.labelClass}`}
                                      >
                                        {val}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                            <span
                              className={`ml-1.5 text-[11.5px] font-mono-tabular font-bold leading-none shrink-0 ${
                                isHovered ? 'text-amber-300' : 'text-white'
                              }`}
                            >
                              {displayTotal.toLocaleString()}
                            </span>
                          </>
                        ) : (
                          <span className="ml-2 text-[11px] font-mono-tabular font-medium text-slate-500">
                            0
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* X-Axis Row: left spacer matches Y-axis label column */}
          <div className="flex shrink-0">
            <div className="w-[74px] shrink-0" aria-hidden="true" />
            <div className="flex-1 min-w-0 pr-7">
              <div className="relative h-6">
                {xTicks.map((t) => {
                  const leftPct = (t / axisMax) * 100;
                  return (
                    <div
                      key={`tick-${t}`}
                      className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
                      style={{ left: `${leftPct}%` }}
                    >
                      <span className="w-px h-1.5 bg-slate-500/70" aria-hidden="true" />
                      <span className="mt-0.5 text-[10.5px] font-mono-tabular font-semibold text-slate-400 leading-none">
                        {t}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* X-Axis Title */}
              <div className="text-center text-[11px] font-semibold text-slate-400 pt-0.5">
                Count
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hover Breakdown Strip (fixed height prevents bars from shifting and flickering on hover) */}
      <div className="h-[56px] shrink-0 flex flex-col justify-center overflow-hidden text-[11px] leading-tight font-medium text-slate-300 tabular-nums">
        {hoveredRow && hoveredRow.displayTotal > 0 ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white truncate">
                {hoveredRow.row.type} Breakdown
              </span>
              <span className="font-mono-tabular font-bold text-amber-300 shrink-0">
                {hoveredRow.displayTotal.toLocaleString()} total
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px]">
              {activeSegments.map((seg) => (
                <span key={seg.key} className="inline-flex items-center gap-1 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-xs shrink-0 ${seg.swatchClass}`}
                    aria-hidden="true"
                  />
                  <span className="text-slate-400 truncate">{seg.label}</span>
                  <span className="font-mono-tabular font-bold text-white shrink-0">
                    {hoveredRow.row[seg.key]}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ) : (
          <span className="text-[11px] text-slate-500">
            Hover a bar for breakdown · click to inspect units
          </span>
        )}
      </div>

      {/* Legend */}
      <div className="shrink-0 pt-2.5 border-t border-[#162033] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold text-slate-400">
        {activeSegments.map((seg) => (
          <span key={seg.key} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className={`w-2.5 h-2.5 rounded-xs ${seg.swatchClass}`}
              aria-hidden="true"
            />
            {seg.label}
          </span>
        ))}
      </div>
    </section>
  );
};
