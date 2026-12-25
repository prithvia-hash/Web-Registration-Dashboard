import React from 'react';
import { MonthlyBarInBarPoint } from '../../types/overview';

type BarColorTheme = 'expected' | 'handover';

interface ThemeTokens {
  outerText: string;
  innerText: string;
  outerSwatch: string;
  innerSwatch: string;
  outerBar: string;
  outerBarHover: string;
  innerBar: string;
  innerBarHover: string;
  innerLabel: string;
}

const BAR_THEMES: Record<BarColorTheme, ThemeTokens> = {
  expected: {
    outerText: 'text-indigo-700 dark:text-indigo-300',
    innerText: 'text-teal-700 dark:text-teal-300',
    outerSwatch:
      'bg-indigo-100 border-[1.5px] border-indigo-400 dark:bg-indigo-500/20 dark:border-indigo-400',
    innerSwatch: 'bg-teal-600 dark:bg-teal-400',
    outerBar:
      'bg-indigo-100/90 border-[1.5px] border-indigo-400 dark:bg-indigo-500/20 dark:border-indigo-400/80',
    outerBarHover:
      'bg-indigo-200/85 border-[1.5px] border-indigo-600 dark:bg-indigo-500/35 dark:border-indigo-300',
    innerBar: 'bg-teal-600 dark:bg-teal-400',
    innerBarHover: 'bg-teal-700 dark:bg-teal-300',
    innerLabel: 'keep-white text-white dark:text-slate-950',
  },
  handover: {
    outerText: 'text-blue-700 dark:text-sky-300',
    innerText: 'text-emerald-700 dark:text-emerald-300',
    outerSwatch:
      'bg-blue-100/75 border-[1.5px] border-blue-500/80 dark:bg-sky-500/18 dark:border-sky-400',
    innerSwatch: 'bg-emerald-600 dark:bg-emerald-400',
    outerBar:
      'bg-blue-100/75 border-[1.5px] border-blue-500/75 dark:bg-sky-500/18 dark:border-sky-400/75',
    outerBarHover:
      'bg-blue-200/80 border-[1.5px] border-blue-700 dark:bg-sky-500/30 dark:border-sky-300',
    innerBar: 'bg-emerald-600 dark:bg-emerald-400',
    innerBarHover: 'bg-emerald-700 dark:bg-emerald-300',
    innerLabel: 'keep-white text-white dark:text-slate-950',
  },
};

interface BarInBarChartProps {
  title: string;
  subtitle: string;
  outerLabel: string;
  innerLabel: string;
  outerTotal: number;
  innerTotal: number;
  data: MonthlyBarInBarPoint[];
  colorTheme?: BarColorTheme;
  onSelectMonth?: (
    monthKey: string,
    monthLabel: string,
    series: 'outer' | 'inner'
  ) => void;
}

export const BarInBarChart: React.FC<BarInBarChartProps> = ({
  title,
  subtitle,
  outerLabel,
  innerLabel,
  outerTotal,
  innerTotal,
  data,
  colorTheme = 'expected',
  onSelectMonth,
}) => {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);
  const palette = BAR_THEMES[colorTheme];

  const rawMax = Math.max(
    10,
    ...data.map((d) => Math.max(d.outerValue, d.innerValue))
  );
  // Nice rounded y-axis ceiling
  const step = rawMax <= 50 ? 10 : rawMax <= 100 ? 10 : rawMax <= 250 ? 25 : 50;
  const maxVal = Math.ceil(rawMax / step) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= maxVal; t += step * (maxVal / step > 6 ? 2 : 1)) {
    ticks.push(t);
  }
  if (ticks[ticks.length - 1] !== maxVal) {
    ticks.push(maxVal);
  }

  return (
    <section className="h-full bg-[#0D1524] border border-[#1E2B42] rounded-xl p-5 flex flex-col gap-3.5">
      <div className="flex flex-wrap items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-white tracking-tight">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
            {subtitle} (
            <span className={`${palette.outerText} font-bold font-mono-tabular`}>
              {outerTotal.toLocaleString()}
            </span>
            ) vs{' '}
            <span className={`${palette.innerText} font-bold font-mono-tabular`}>
              {innerTotal.toLocaleString()}
            </span>
          </p>
        </div>
      </div>

      {/* Legend */}
      <div className="shrink-0 flex flex-wrap items-center justify-end gap-4 text-xs font-medium text-slate-300">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span
            className={`w-3 h-3 rounded-sm ${palette.innerSwatch}`}
            aria-hidden="true"
          />
          {innerLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span
            className={`w-3 h-3 rounded-sm ${palette.outerSwatch}`}
            aria-hidden="true"
          />
          {outerLabel}
        </span>
      </div>

      {/* Responsive Bar-in-Bar Chart filling available height */}
      <div className="relative pt-4 pb-0.5 overflow-x-auto flex-1 flex flex-col min-h-[260px]">
        <div className="min-w-[540px] relative flex-1 flex">
          {/* Y-Axis Labels */}
          <div className="w-9 shrink-0 flex flex-col justify-between pb-7 pr-2 text-right font-mono-tabular text-[11px] font-semibold text-slate-400 select-none">
            {[...ticks].reverse().map((t) => (
              <span key={t} className="leading-none">
                {t}
              </span>
            ))}
          </div>

          {/* Plot Area */}
          <div className="flex-1 relative flex flex-col">
            <div className="flex-1 relative">
              {/* Horizontal Grid Lines */}
              {[...ticks].reverse().map((t) => {
                const topPct = ((maxVal - t) / maxVal) * 100;
                return (
                  <div
                    key={t}
                    className="absolute inset-x-0 border-t border-[#1A253A]/80"
                    style={{ top: `${topPct}%` }}
                  />
                );
              })}

              {/* Bars */}
              <div className="absolute inset-0 grid grid-cols-12 gap-1.5 px-1 items-end">
                {data.map((point, idx) => {
                  const outerPct = Math.max(0, (point.outerValue / maxVal) * 100);
                  const innerPct = Math.max(0, (point.innerValue / maxVal) * 100);
                  const isHovered = hoveredIdx === idx;
                  const topLabelVal = Math.max(point.outerValue, point.innerValue);
                  const topLabelPct = Math.max(outerPct, innerPct);

                  return (
                    <div
                      key={point.monthKey}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className={`relative h-full flex items-end justify-center group ${
                        onSelectMonth && (point.outerValue > 0 || point.innerValue > 0)
                          ? 'cursor-pointer'
                          : 'cursor-default'
                      }`}
                    >
                      {/* Tooltip */}
                      {isHovered && (
                        <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-20 w-44 rounded-lg bg-[#080D17] border border-[#2A3D61] px-2.5 py-2 text-[11px] shadow-xl pointer-events-none">
                          <div className="font-bold text-white mb-1">
                            {point.monthLabel}
                          </div>
                          <div className={`flex items-center justify-between gap-2 ${palette.innerText} font-semibold tabular-nums`}>
                            <span className="truncate">{innerLabel.split(' (')[0]}</span>
                            <span className="font-mono-tabular font-bold">
                              {point.innerValue}
                            </span>
                          </div>
                          <div className={`flex items-center justify-between gap-2 ${palette.outerText} font-semibold tabular-nums mt-0.5`}>
                            <span className="truncate">{outerLabel.split(' (')[0]}</span>
                            <span className="font-mono-tabular font-bold">
                              {point.outerValue}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Top Value Label */}
                      {topLabelVal > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectMonth?.(point.monthKey, point.monthLabel, 'outer')
                          }
                          disabled={!onSelectMonth || point.outerValue === 0}
                          className={`absolute left-1/2 -translate-x-1/2 text-[11px] font-mono-tabular font-bold ${palette.outerText} hover:underline whitespace-nowrap cursor-pointer disabled:cursor-default disabled:no-underline`}
                          style={{ bottom: `calc(${topLabelPct}% + 5px)` }}
                          title={`View ${outerLabel.split(' (')[0]} for ${point.monthLabel}`}
                        >
                          {point.outerValue > 0 ? point.outerValue : ''}
                        </button>
                      )}

                      {/* Outer Capsule Bar */}
                      {point.outerValue > 0 && (
                        <button
                          type="button"
                          aria-label={`${outerLabel.split(' (')[0]} ${point.monthLabel}: ${point.outerValue}`}
                          onClick={() =>
                            onSelectMonth?.(point.monthKey, point.monthLabel, 'outer')
                          }
                          className={`w-[82%] max-w-[40px] rounded-full transition-colors ${
                            onSelectMonth ? 'cursor-pointer' : 'cursor-default'
                          } ${isHovered ? palette.outerBarHover : palette.outerBar}`}
                          style={{ height: `${Math.max(outerPct, 2)}%` }}
                        />
                      )}

                      {/* Inner Solid Capsule Bar */}
                      {point.innerValue > 0 && (
                        <button
                          type="button"
                          aria-label={`${innerLabel.split(' (')[0]} ${point.monthLabel}: ${point.innerValue}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectMonth?.(point.monthKey, point.monthLabel, 'inner');
                          }}
                          className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-[52%] max-w-[24px] rounded-full flex items-center justify-center transition-colors ${
                            onSelectMonth ? 'cursor-pointer' : 'cursor-default'
                          } ${isHovered ? palette.innerBarHover : palette.innerBar}`}
                          style={{ height: `${Math.max(innerPct, 2.5)}%` }}
                        >
                          {innerPct >= 7 && (
                            <span
                              className={`text-[10px] font-mono-tabular font-bold leading-none ${palette.innerLabel}`}
                            >
                              {point.innerValue}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* X-Axis Labels */}
            <div className="h-7 grid grid-cols-12 gap-1.5 px-1 items-end">
              {data.map((point) => {
                const hasData = point.outerValue > 0 || point.innerValue > 0;
                return (
                  <button
                    key={point.monthKey}
                    type="button"
                    disabled={!onSelectMonth || !hasData}
                    onClick={() =>
                      onSelectMonth?.(
                        point.monthKey,
                        point.monthLabel,
                        point.outerValue >= point.innerValue ? 'outer' : 'inner'
                      )
                    }
                    className="text-center text-[11px] font-mono-tabular font-semibold text-slate-400 hover:text-white hover:underline whitespace-nowrap cursor-pointer disabled:cursor-default disabled:hover:text-slate-400 disabled:no-underline"
                  >
                    {point.monthLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
