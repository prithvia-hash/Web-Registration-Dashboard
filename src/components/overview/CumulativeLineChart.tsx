import React from 'react';

export interface DualCumulativePoint {
  label: string;
  primary: number | null;
  secondary: number | null;
}

export interface ExtraDottedLine {
  id: string;
  label: string;
  color: string;
  axis: 'left' | 'right';
  unitSuffix?: string;
  summaryText?: string;
  values: (number | null)[];
  formatValue?: (v: number) => string;
  defaultHidden?: boolean;
}

interface CumulativeLineChartProps {
  title: string;
  subtitle: string;
  primaryLabel: string;
  secondaryLabel: string;
  primaryColor?: string;
  secondaryColor?: string;
  points: DualCumulativePoint[];
  extraLines?: ExtraDottedLine[];
  height?: number;
}

export const CumulativeLineChart: React.FC<CumulativeLineChartProps> = ({
  title,
  subtitle,
  primaryLabel,
  secondaryLabel,
  primaryColor = '#60A5FA',
  secondaryColor = '#94A3B8',
  points,
  extraLines = [],
  height = 205,
}) => {
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);
  const [hiddenIds, setHiddenIds] = React.useState<Set<string>>(
    () => new Set(extraLines.filter((l) => l.defaultHidden).map((l) => l.id))
  );

  const toggleId = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const hasRightAxis = extraLines.some((l) => l.axis === 'right' && !hiddenIds.has(l.id));
  const showPrimary = !hiddenIds.has('__primary');
  const showSecondary = !hiddenIds.has('__secondary');

  const width = 660;
  const padL = 42;
  const padR = hasRightAxis ? 64 : 38;
  const padT = 18;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const { minLeft, maxLeft } = React.useMemo(() => {
    let minV = 0;
    let maxV = 0;
    for (const p of points) {
      if (showPrimary && p.primary !== null) {
        if (p.primary < minV) minV = p.primary;
        if (p.primary > maxV) maxV = p.primary;
      }
      if (showSecondary && p.secondary !== null) {
        if (p.secondary < minV) minV = p.secondary;
        if (p.secondary > maxV) maxV = p.secondary;
      }
    }
    for (const l of extraLines) {
      if (l.axis !== 'left' || hiddenIds.has(l.id)) continue;
      for (const v of l.values) {
        if (v === null) continue;
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
    const padMax = Math.max(10, Math.ceil(maxV * 1.12));
    const padMin = minV < 0 ? Math.floor(minV * 1.18) : 0;
    return { minLeft: padMin, maxLeft: padMax };
  }, [points, extraLines, hiddenIds, showPrimary, showSecondary]);

  const { minRight, maxRight } = React.useMemo(() => {
    let minV = 0;
    let maxV = 0;
    for (const l of extraLines) {
      if (l.axis !== 'right' || hiddenIds.has(l.id)) continue;
      for (const v of l.values) {
        if (v === null) continue;
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
    const padMax = Math.max(10, Math.ceil(maxV * 1.18));
    const padMin = minV < 0 ? Math.floor(minV * 1.18) : 0;
    return { minRight: padMin, maxRight: padMax };
  }, [extraLines, hiddenIds]);

  const xAt = (i: number) =>
    points.length <= 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;

  const yLeft = (v: number) => {
    const span = Math.max(1, maxLeft - minLeft);
    return padT + plotH - ((v - minLeft) / span) * plotH;
  };

  const yRight = (v: number) => {
    const span = Math.max(1, maxRight - minRight);
    return padT + plotH - ((v - minRight) / span) * plotH;
  };

  const buildPolyline = (
    values: (number | null)[],
    yFn: (v: number) => number
  ) => {
    const coords: string[] = [];
    values.forEach((v, idx) => {
      if (v === null) return;
      coords.push(`${xAt(idx).toFixed(1)},${yFn(v).toFixed(1)}`);
    });
    return coords.join(' ');
  };

  const primaryLine = showPrimary
    ? buildPolyline(points.map((p) => p.primary), yLeft)
    : '';
  const secondaryLine = showSecondary
    ? buildPolyline(points.map((p) => p.secondary), yLeft)
    : '';

  const findLastIdx = (values: (number | null)[]) => {
    for (let i = values.length - 1; i >= 0; i--) {
      if (values[i] !== null) return i;
    }
    return -1;
  };

  const leftTicks = React.useMemo(() => {
    const ticks: number[] = [];
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      ticks.push(Math.round(minLeft + ((maxLeft - minLeft) * s) / steps));
    }
    if (minLeft < 0 && !ticks.includes(0)) ticks.push(0);
    return Array.from(new Set(ticks)).sort((a, b) => a - b);
  }, [minLeft, maxLeft]);

  const rightTicks = React.useMemo(() => {
    if (!hasRightAxis) return [];
    const ticks: number[] = [];
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      ticks.push(Math.round(minRight + ((maxRight - minRight) * s) / steps));
    }
    if (minRight < 0 && !ticks.includes(0)) ticks.push(0);
    return Array.from(new Set(ticks)).sort((a, b) => a - b);
  }, [hasRightAxis, minRight, maxRight]);

  const endLabels = React.useMemo(() => {
    const raw: { id: string; x: number; y: number; text: string; color: string; bold?: boolean }[] = [];

    if (showPrimary) {
      const idx = findLastIdx(points.map((p) => p.primary));
      if (idx >= 0 && points[idx].primary !== null) {
        raw.push({
          id: '__primary',
          x: xAt(idx) + 6,
          y: yLeft(points[idx].primary!) + 3,
          text: String(points[idx].primary),
          color: primaryColor,
          bold: true,
        });
      }
    }
    if (showSecondary) {
      const idx = findLastIdx(points.map((p) => p.secondary));
      if (idx >= 0 && points[idx].secondary !== null) {
        raw.push({
          id: '__secondary',
          x: xAt(idx) + 6,
          y: yLeft(points[idx].secondary!) + 3,
          text: String(points[idx].secondary),
          color: secondaryColor,
        });
      }
    }
    for (const l of extraLines) {
      if (hiddenIds.has(l.id)) continue;
      const idx = findLastIdx(l.values);
      if (idx >= 0 && l.values[idx] !== null) {
        const val = l.values[idx]!;
        const yFn = l.axis === 'right' ? yRight : yLeft;
        const formatted = l.formatValue
          ? l.formatValue(val)
          : `${val}${l.unitSuffix ?? ''}`;
        raw.push({
          id: l.id,
          x: xAt(idx) + 6,
          y: yFn(val) + 3,
          text: formatted,
          color: l.color,
        });
      }
    }

    const sorted = [...raw].sort((a, b) => a.y - b.y);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const cur = sorted[i];
      if (Math.abs(prev.x - cur.x) < 42 && cur.y - prev.y < 11) {
        cur.y = prev.y + 11;
      }
    }
    return sorted;
  }, [points, extraLines, hiddenIds, showPrimary, showSecondary, primaryColor, secondaryColor, minLeft, maxLeft, minRight, maxRight]);

  const latestSummary = (getter: (p: DualCumulativePoint) => number | null) => {
    const idx = findLastIdx(points.map(getter));
    return idx >= 0 ? getter(points[idx]) : null;
  };

  return (
    <section className="bg-[#0D1524] border border-[#1E2B42] rounded-xl px-4 py-3.5 flex flex-col flex-1 justify-between">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px]">
          <button
            type="button"
            onClick={() => toggleId('__primary')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity ${
              showPrimary ? 'opacity-100' : 'opacity-40 line-through'
            }`}
          >
            <span className="w-3 h-0.5 rounded" style={{ backgroundColor: primaryColor }} />
            <span className="text-slate-300">{primaryLabel}</span>
            {extraLines.length > 0 && latestSummary((p) => p.primary) !== null && (
              <span className="font-mono-tabular text-slate-400">
                {latestSummary((p) => p.primary)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => toggleId('__secondary')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity ${
              showSecondary ? 'opacity-100' : 'opacity-40 line-through'
            }`}
          >
            <span
              className="w-3 h-0.5 border-t-2 border-dashed"
              style={{ borderColor: secondaryColor }}
            />
            <span className="text-slate-300">{secondaryLabel}</span>
            {extraLines.length > 0 && latestSummary((p) => p.secondary) !== null && (
              <span className="font-mono-tabular text-slate-400">
                {latestSummary((p) => p.secondary)}
              </span>
            )}
          </button>

          {extraLines.map((l) => {
            const visible = !hiddenIds.has(l.id);
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => toggleId(l.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity ${
                  visible ? 'opacity-100' : 'opacity-45 hover:opacity-80'
                }`}
                title={visible ? 'Click to hide dotted line' : 'Click to show dotted line'}
              >
                <span
                  className="w-3.5 h-0 border-t-[2px] border-dotted"
                  style={{ borderColor: l.color }}
                />
                <span className={visible ? 'text-slate-200 font-medium' : 'text-slate-400'}>
                  {l.label}
                </span>
                {l.summaryText && (
                  <span className="font-mono-tabular text-slate-400">{l.summaryText}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative w-full overflow-x-auto flex items-center flex-1">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[460px] h-auto"
          role="img"
          aria-label={title}
        >
          {/* Left Y-axis horizontal grid lines */}
          {leftTicks.map((tick) => {
            const y = yLeft(tick);
            const isZero = tick === 0 && minLeft < 0;
            return (
              <g key={`l-${tick}`}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke={isZero ? '#334155' : '#1E2B42'}
                  strokeWidth={isZero ? '1.2' : '1'}
                  strokeDasharray={isZero ? undefined : '3 3'}
                />
                <text
                  x={padL - 7}
                  y={y + 3}
                  textAnchor="end"
                  fill={isZero ? '#94A3B8' : '#64748B'}
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Right Y-axis spine, tick marks, labels, and Days title */}
          {hasRightAxis && (
            <g>
              <line
                x1={width - padR}
                y1={padT}
                x2={width - padR}
                y2={height - padB}
                stroke="#475569"
                strokeWidth="1.2"
              />
              {rightTicks.map((tick) => {
                const y = yRight(tick);
                return (
                  <g key={`r-${tick}`}>
                    <line
                      x1={width - padR}
                      y1={y}
                      x2={width - padR + 4}
                      y2={y}
                      stroke="#475569"
                      strokeWidth="1.1"
                    />
                    <text
                      x={width - padR + 8}
                      y={y + 3}
                      textAnchor="start"
                      fill="#94A3B8"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {tick}d
                    </text>
                  </g>
                );
              })}
              <text
                x={width - 10}
                y={padT + plotH / 2}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
                transform={`rotate(90 ${width - 10} ${padT + plotH / 2})`}
              >
                Days
              </text>
            </g>
          )}

          {/* Extra thin dotted lines (Right Y-axis: Avg. Days to Reg. & Avg. Delay vs Exp.) */}
          {extraLines.map((l) => {
            if (hiddenIds.has(l.id)) return null;
            const yFn = l.axis === 'right' ? yRight : yLeft;
            const linePts = buildPolyline(l.values, yFn);
            return (
              <g key={l.id}>
                {linePts && (
                  <polyline
                    fill="none"
                    stroke={l.color}
                    strokeWidth="1.65"
                    strokeDasharray="2 3"
                    strokeLinecap="round"
                    points={linePts}
                  />
                )}
                {l.values.map((v, i) =>
                  v !== null ? (
                    <circle
                      key={`${l.id}-${i}`}
                      cx={xAt(i)}
                      cy={yFn(v)}
                      r={hoverIdx === i ? 3.8 : 2.3}
                      fill={l.color}
                    />
                  ) : null
                )}
              </g>
            );
          })}

          {/* Secondary dashed line */}
          {secondaryLine && (
            <polyline
              fill="none"
              stroke={secondaryColor}
              strokeWidth="1.8"
              strokeDasharray="4 4"
              points={secondaryLine}
            />
          )}

          {/* Primary solid line */}
          {primaryLine && (
            <polyline
              fill="none"
              stroke={primaryColor}
              strokeWidth="2.3"
              points={primaryLine}
            />
          )}

          {/* Secondary dots */}
          {showSecondary &&
            points.map((p, i) =>
              p.secondary !== null ? (
                <circle
                  key={`s-${p.label}`}
                  cx={xAt(i)}
                  cy={yLeft(p.secondary)}
                  r={hoverIdx === i ? 4 : 2.6}
                  fill={secondaryColor}
                />
              ) : null
            )}

          {/* Primary dots */}
          {showPrimary &&
            points.map((p, i) =>
              p.primary !== null ? (
                <circle
                  key={`p-${p.label}`}
                  cx={xAt(i)}
                  cy={yLeft(p.primary)}
                  r={hoverIdx === i ? 4.5 : 3.2}
                  fill={primaryColor}
                />
              ) : null
            )}

          {/* Collision-free end value labels */}
          {endLabels.map((lbl) => (
            <text
              key={`lbl-${lbl.id}`}
              x={lbl.x}
              y={lbl.y}
              fill={lbl.color}
              fontSize={lbl.bold ? '10' : '9'}
              fontWeight={lbl.bold ? '600' : '500'}
              fontFamily="JetBrains Mono, monospace"
            >
              {lbl.text}
            </text>
          ))}

          {/* X-axis month labels & hover hit zones */}
          {points.map((p, i) => (
            <g
              key={p.label}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={xAt(i) - plotW / Math.max(points.length, 1) / 2}
                y={padT}
                width={plotW / Math.max(points.length, 1)}
                height={plotH}
                fill="transparent"
              />
              {hoverIdx === i && (
                <line
                  x1={xAt(i)}
                  y1={padT}
                  x2={xAt(i)}
                  y2={height - padB}
                  stroke="#334155"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
              )}
              <text
                x={xAt(i)}
                y={height - 9}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {p.label}
              </text>
            </g>
          ))}
        </svg>

        {hoverIdx !== null && points[hoverIdx] && (
          <div className="pointer-events-none absolute top-1 left-12 rounded-lg bg-[#080D17] border border-[#243452] px-2.5 py-1.5 text-[10.5px] font-mono-tabular shadow-lg space-y-0.5">
            <div className="text-slate-300 font-semibold border-b border-[#1E2B42] pb-0.5 mb-0.5">
              {points[hoverIdx].label}
            </div>
            {showPrimary && points[hoverIdx].primary !== null && (
              <div className="flex items-center justify-between gap-4">
                <span style={{ color: primaryColor }}>{primaryLabel}</span>
                <span className="text-white font-semibold">{points[hoverIdx].primary}</span>
              </div>
            )}
            {showSecondary && points[hoverIdx].secondary !== null && (
              <div className="flex items-center justify-between gap-4">
                <span style={{ color: secondaryColor }}>{secondaryLabel}</span>
                <span className="text-slate-200 font-semibold">{points[hoverIdx].secondary}</span>
              </div>
            )}
            {extraLines.map((l) => {
              if (hiddenIds.has(l.id)) return null;
              const v = l.values[hoverIdx];
              if (v === null || v === undefined) return null;
              const display = l.formatValue ? l.formatValue(v) : `${v}${l.unitSuffix ?? ''}`;
              return (
                <div key={l.id} className="flex items-center justify-between gap-4">
                  <span style={{ color: l.color }}>{l.label}</span>
                  <span className="text-slate-200 font-semibold">{display}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
