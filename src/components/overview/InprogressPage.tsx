import React from 'react';
import { Search, X } from 'lucide-react';
import {
  formatCrores,
  getFinancialYearLabel,
  getLatestInProgressStage,
  PORTFOLIO_PROJECT_ORDER,
} from '../../services/googleSheetsOverview';
import { ParsedUnitRow } from '../../types/overview';
import { OverviewDatasetState } from '../../hooks/useOverviewDataset';
import { PageToolbar } from './PageToolbar';
import { DrillDownModal, UnitDetailModal } from './OverviewModals';
import { DistributionChartCard } from './DistributionChartCard';
import {
  daysBetween,
  exportRowsToCsv,
  formatRupeesCompact,
  formatShortDate,
  isPositiveMark,
  parseAnyDate,
  parseRupeeString,
} from './analyticsUtils';

interface InprogressPageProps {
  data: OverviewDatasetState;
  headerAction?: React.ReactNode;
}

const STAGE_DEFS = [
  { key: 'fssPrepared', label: 'FSS Prepared', short: 'FSS' },
  { key: 'crmManager', label: 'CRM Manager', short: 'CRM' },
  { key: 'accountsApproved', label: 'Accounts Approved', short: 'Acc' },
  { key: 'cfoSigned', label: 'CEO Signed', short: 'CEO' },
  { key: 'validation', label: 'Validation', short: 'Valid.' },
  { key: 'clientApproval', label: 'Approved (from Client)', short: 'Client' },
  { key: 'provisionalNocAndFinalDeed', label: 'Provisional NOC & Final Sale Deed', short: 'NOC' },
  { key: 'stampDutyDate', label: 'Stamp Duty Paid', short: 'Stamp' },
] as const;

type StageKey = (typeof STAGE_DEFS)[number]['key'];
type GroupByMode = 'unitType' | 'project' | 'teamMember';

interface AxisSegmentDef {
  key: string;
  label: string;
  barClass: string;
  textClass: string;
  swatchClass: string;
}

interface AxisBarRow {
  key: string;
  label: string;
  total: number;
  values: Record<string, number>;
  rows: ParsedUnitRow[];
  rightText?: string;
  rightClass?: string;
  rightTitle?: string;
}

interface AxisStackedBarChartProps {
  title: string;
  subtitle: string;
  yAxisTitle: string;
  xAxisTitle?: string;
  segments: AxisSegmentDef[];
  data: AxisBarRow[];
  headerRight?: React.ReactNode;
  rightColHeader?: string;
  rightFooterText?: string;
  defaultView?: 'table' | 'chart';
  showViewToggle?: boolean;
  chartValueMode?: 'percent' | 'count';
  onSelectSegment?: (row: AxisBarRow, segmentKey?: string) => void;
}

const AxisStackedBarChart: React.FC<AxisStackedBarChartProps> = ({
  title,
  subtitle,
  yAxisTitle,
  xAxisTitle,
  segments,
  data,
  headerRight,
  rightColHeader,
  rightFooterText,
  defaultView = 'chart',
  showViewToggle = false,
  chartValueMode = 'percent',
  onSelectSegment,
}) => {
  const [viewMode, setViewMode] = React.useState<'table' | 'chart'>(defaultView);
  const [hoveredKey, setHoveredKey] = React.useState<string | null>(null);
  const [hoveredSeg, setHoveredSeg] = React.useState<string | null>(null);

  const isCountMode = chartValueMode === 'count';
  const resolvedXAxisTitle =
    xAxisTitle ?? (isCountMode ? 'Count of Units' : 'Share of Units (%)');

  const rawMax = Math.max(0, ...data.map((d) => d.total));
  const countStep =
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
  const countAxisMax = Math.max(countStep, Math.ceil(rawMax / countStep) * countStep);

  const ticks = React.useMemo(() => {
    if (!isCountMode) return [0, 25, 50, 75, 100];
    const out: number[] = [];
    for (let t = 0; t <= countAxisMax; t += countStep) out.push(t);
    return out;
  }, [isCountMode, countAxisMax, countStep]);

  const hoveredRow = hoveredKey ? data.find((d) => d.key === hoveredKey) : undefined;
  const labelColWidth = 108;
  const rightColWidth = rightColHeader ? 72 : 38;

  const grandTotal = React.useMemo(
    () => data.reduce((acc, r) => acc + r.total, 0),
    [data]
  );

  return (
    <section className="bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col h-full">
      <div className="px-4 py-3.5 border-b border-[#1A253A] flex flex-wrap items-start justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {headerRight}
          {showViewToggle && (
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#080D17] border border-[#1E2B42] rounded-lg shrink-0">
              {(['table', 'chart'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`px-2 py-1 text-[10.5px] font-medium rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                    viewMode === m ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m === 'table' ? 'Table' : 'Chart'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-10 text-xs text-slate-500">
          No units match the selected filters.
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                <th className="py-2.5 px-3 border-r border-[#162033]">{yAxisTitle}</th>
                {segments.map((seg) => (
                  <th
                    key={seg.key}
                    className="py-2.5 px-2 text-right whitespace-nowrap border-r border-[#162033]"
                  >
                    <span className="inline-flex items-center justify-end gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-xs shrink-0 ${seg.swatchClass}`}
                        aria-hidden="true"
                      />
                      {seg.label}
                    </span>
                  </th>
                ))}
                <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Total</th>
                {rightColHeader && (
                  <th className="py-2.5 px-3 text-right whitespace-nowrap border-l border-[#162033]">
                    {rightColHeader}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#162033] font-mono-tabular">
              {data.map((row) => (
                <tr key={row.key} className="hover:bg-[#131E33]/60">
                  <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap max-w-[160px] truncate">
                    <button
                      type="button"
                      onClick={() => onSelectSegment?.(row)}
                      className="hover:underline text-left cursor-pointer"
                      title={row.label}
                    >
                      {row.label}
                    </button>
                  </td>
                  {segments.map((seg) => {
                    const val = row.values[seg.key] ?? 0;
                    return (
                      <td
                        key={seg.key}
                        className="py-2 px-2 text-right border-r border-[#162033]"
                      >
                        {val > 0 ? (
                          <button
                            type="button"
                            onClick={() => onSelectSegment?.(row, seg.key)}
                            className="text-slate-200 hover:text-amber-300 hover:underline cursor-pointer"
                          >
                            {val}
                          </button>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-2 px-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectSegment?.(row)}
                      className="font-semibold text-white hover:text-amber-300 hover:underline cursor-pointer"
                    >
                      {row.total}
                    </button>
                  </td>
                  {rightColHeader && (
                    <td
                      className="py-2 px-3 text-right border-l border-[#162033] whitespace-nowrap"
                      title={row.rightTitle}
                    >
                      <span className={row.rightClass ?? 'text-amber-300 font-semibold'}>
                        {row.rightText ?? '—'}
                      </span>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                <td className="py-2.5 px-3 font-sans border-r border-[#162033]">Total</td>
                {segments.map((seg) => (
                  <td
                    key={seg.key}
                    className="py-2.5 px-2 text-right border-r border-[#162033]"
                  >
                    {data.reduce((acc, r) => acc + (r.values[seg.key] ?? 0), 0)}
                  </td>
                ))}
                <td className="py-2.5 px-2.5 text-right">{grandTotal}</td>
                {rightColHeader && (
                  <td className="py-2.5 px-3 text-right border-l border-[#162033] text-rose-400 whitespace-nowrap">
                    {rightFooterText ?? '—'}
                  </td>
                )}
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <div className="p-4 flex-1 flex flex-col gap-3">
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] font-medium text-slate-300 shrink-0">
            {segments.map((seg) => (
              <span key={seg.key} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${seg.swatchClass}`} aria-hidden="true" />
                <span>{seg.label}</span>
              </span>
            ))}
          </div>

          <div className="flex-1 flex flex-col justify-center min-h-[240px] pt-1">
            <div className="flex items-stretch">
              {/* Rotated Y-Axis Title */}
              <div className="w-4 shrink-0 flex items-center justify-center pr-1" aria-hidden="true">
                <span className="-rotate-90 whitespace-nowrap text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                  {yAxisTitle}
                </span>
              </div>

              <div className="flex-1 min-w-0 flex flex-col">
                {/* Optional Right Header (e.g. Avg Delay) */}
                {rightColHeader && (
                  <div className="flex items-center pb-1 text-[9.5px] font-semibold uppercase tracking-wide text-slate-400">
                    <div style={{ width: labelColWidth }} className="shrink-0" />
                    <div className="flex-1 min-w-0" />
                    <div
                      style={{ width: rightColWidth }}
                      className="shrink-0 text-right pl-2 whitespace-nowrap"
                    >
                      {rightColHeader}
                    </div>
                  </div>
                )}

                {/* Plot Area: every Y label & bar share the exact same flex row */}
                <div className="relative flex-1 flex flex-col">
                  {/* Axis spines & vertical dashed gridlines */}
                  <div
                    className="absolute inset-y-0 border-l border-b border-slate-500/70 pointer-events-none"
                    style={{ left: labelColWidth, right: rightColWidth }}
                  >
                    {ticks.map((t) => {
                      if (t === 0) return null;
                      const leftPct = isCountMode ? (t / countAxisMax) * 100 : t;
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
                    {data.map((row) => {
                      const denom = row.total || 1;
                      const barWidthPct = isCountMode
                        ? row.total > 0
                          ? Math.max((row.total / countAxisMax) * 100, 2)
                          : 0
                        : 100;
                      const isRowHovered = hoveredKey === row.key;
                      return (
                        <div key={row.key} className="flex items-center h-8">
                          {/* Y-axis label + tick mark */}
                          <div
                            style={{ width: labelColWidth }}
                            className="shrink-0 h-full flex items-center justify-end"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectSegment?.(row)}
                              onMouseEnter={() => {
                                setHoveredKey(row.key);
                                setHoveredSeg(null);
                              }}
                              onMouseLeave={() => {
                                setHoveredKey(null);
                                setHoveredSeg(null);
                              }}
                              className={`pr-1.5 text-right text-[11px] font-medium truncate max-w-full cursor-pointer transition-colors ${
                                isRowHovered ? 'text-white font-semibold' : 'text-slate-300'
                              }`}
                              title={`${row.label} (${row.total} units)`}
                            >
                              {row.label}
                            </button>
                            <span className="w-1.5 h-px bg-slate-500/70 shrink-0" aria-hidden="true" />
                          </div>

                          {/* Stacked bar */}
                          <div className="flex-1 min-w-0 h-full flex items-center">
                            {row.total > 0 ? (
                              <>
                                <div
                                  className="h-5 rounded-r-sm bg-[#080D17]/80 overflow-hidden flex transition-all duration-150"
                                  style={{ width: `${barWidthPct}%` }}
                                >
                                  {segments.map((seg) => {
                                    const val = row.values[seg.key] ?? 0;
                                    if (val <= 0) return null;
                                    const segSharePct = (val / denom) * 100;
                                    const absPct = isCountMode
                                      ? (val / countAxisMax) * 100
                                      : segSharePct;
                                    const dimmed =
                                      isRowHovered && hoveredSeg !== null && hoveredSeg !== seg.key;
                                    return (
                                      <button
                                        key={seg.key}
                                        type="button"
                                        onClick={() => onSelectSegment?.(row, seg.key)}
                                        onMouseEnter={() => {
                                          setHoveredKey(row.key);
                                          setHoveredSeg(seg.key);
                                        }}
                                        onMouseLeave={() => {
                                          setHoveredKey(null);
                                          setHoveredSeg(null);
                                        }}
                                        style={{ width: `${segSharePct}%` }}
                                        className={`${seg.barClass} h-full flex items-center justify-center overflow-hidden transition-opacity cursor-pointer focus:outline-none ${
                                          dimmed ? 'opacity-45' : 'opacity-95 hover:opacity-100'
                                        }`}
                                        title={`${row.label} · ${seg.label}: ${val}${isCountMode ? '' : ` (${Math.round(segSharePct)}%)`}`}
                                      >
                                        {(isCountMode ? absPct >= 8 : segSharePct >= 14) && (
                                          <span
                                            className={`text-[9.5px] font-mono-tabular font-bold leading-none ${seg.textClass}`}
                                          >
                                            {isCountMode ? val : `${Math.round(segSharePct)}%`}
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                                {isCountMode && rightColHeader && (
                                  <span className="ml-1.5 text-[10px] font-mono-tabular font-semibold text-slate-300 shrink-0">
                                    {row.total}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="ml-1.5 text-[10px] font-mono-tabular text-slate-600">
                                0
                              </span>
                            )}
                          </div>

                          {/* Right total or Avg Delay */}
                          <div
                            style={{ width: rightColWidth }}
                            className="shrink-0 pl-2 text-right font-mono-tabular text-[11px] whitespace-nowrap"
                            title={row.rightTitle}
                          >
                            {rightColHeader ? (
                              <span className={row.rightClass ?? 'text-amber-300 font-semibold'}>
                                {row.rightText ?? '—'}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onSelectSegment?.(row)}
                                className={`cursor-pointer hover:underline ${
                                  isRowHovered ? 'text-amber-300 font-semibold' : 'text-slate-300'
                                }`}
                              >
                                {row.total}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* X-Axis Ticks + Title */}
                <div className="flex shrink-0">
                  <div style={{ width: labelColWidth }} className="shrink-0" aria-hidden="true" />
                  <div className="flex-1 min-w-0">
                    <div className="relative h-6">
                      {ticks.map((t) => {
                        const leftPct = isCountMode ? (t / countAxisMax) * 100 : t;
                        return (
                          <div
                            key={`tick-${t}`}
                            className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
                            style={{ left: `${leftPct}%` }}
                          >
                            <span className="w-px h-1.5 bg-slate-500/70" aria-hidden="true" />
                            <span className="mt-0.5 text-[10px] font-mono-tabular font-semibold text-slate-400 leading-none">
                              {isCountMode ? t : `${t}%`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="text-center text-[10.5px] font-semibold text-slate-400 pt-0.5">
                      {resolvedXAxisTitle}
                    </div>
                  </div>
                  <div style={{ width: rightColWidth }} className="shrink-0" aria-hidden="true" />
                </div>
              </div>
            </div>

            {/* Fixed-height Hover Strip */}
            <div className="h-[34px] shrink-0 mt-1.5 pt-1.5 border-t border-[#162033] flex items-center text-[11px] overflow-hidden">
              {hoveredRow ? (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 w-full min-w-0">
                  <span className="font-semibold text-white truncate">
                    {hoveredRow.label} · {hoveredRow.total}
                  </span>
                  <div className="flex items-center gap-2.5 overflow-hidden text-[10.5px] font-mono-tabular">
                    {segments.map((seg) => {
                      const v = hoveredRow.values[seg.key] ?? 0;
                      if (v === 0) return null;
                      const p = hoveredRow.total > 0 ? Math.round((v / hoveredRow.total) * 100) : 0;
                      return (
                        <span key={seg.key} className="inline-flex items-center gap-1 whitespace-nowrap text-slate-300">
                          <span className={`w-2 h-2 rounded-xs ${seg.swatchClass}`} />
                          <span>{seg.label}:</span>
                          <span className="text-white font-semibold">
                            {isCountMode ? v : `${v} (${p}%)`}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <span className="text-slate-500">
                  Hover a bar for breakdown · click any segment to inspect units
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

function isStageDone(row: ParsedUnitRow, key: StageKey): boolean {
  if (key === 'stampDutyDate') return Boolean(row.stages.stampDutyDate || row.isReadyForRegistration);
  return Boolean(row.stages[key]);
}

function completedStageCount(row: ParsedUnitRow): number {
  return STAGE_DEFS.reduce((acc, s) => acc + (isStageDone(row, s.key) ? 1 : 0), 0);
}

function getRowTeamMember(row: ParsedUnitRow): string {
  const m = row.details?.teamMember?.trim();
  return m && !/^(0|na|n\/a|-|nil)$/i.test(m) ? m : 'Unassigned';
}

function getRowCrmExec(row: ParsedUnitRow): string {
  const m = row.details?.crmExecutive?.trim();
  return m && !/^(0|na|n\/a|-|nil)$/i.test(m) ? m : 'Unassigned';
}

function getRowBalanceMode(row: ParsedUnitRow): string {
  const m = row.details?.balMode?.trim();
  if (!m || /^(0|na|n\/a|-|nil|blank|\(blank\))$/i.test(m)) return 'Unspecified';
  const up = m.toUpperCase();
  if (up.includes('SELF') && up.includes('LOAN')) return 'SELF & LOAN';
  if (up === 'SELF') return 'SELF';
  if (up === 'LOAN') return 'LOAN';
  return m;
}

function getRowBalanceStatus(row: ParsedUnitRow): string {
  const m = row.details?.balStatus?.trim();
  if (!m || /^(0|na|n\/a|-|nil|blank|\(blank\))$/i.test(m)) return 'Unspecified';
  const up = m.toUpperCase();
  if (up.includes('PARTIAL')) return 'PARTIALLY PAID';
  if (up.includes('FULL')) return 'FULLY PAID';
  if (up.includes('NOT PAID') || up === 'UNPAID') return 'NOT PAID';
  return m;
}

function getRowTdsStatus(row: ParsedUnitRow): string {
  const m = row.details?.tdsStatus?.trim();
  if (!m || /^(0|na|n\/a|-|nil|blank|\(blank\))$/i.test(m)) return 'Unspecified';
  const up = m.toUpperCase();
  if (up.includes('OM SREE') || up.includes('OMSREE')) return 'PAID (Om Sree)';
  if (up.includes('CLIENT')) return 'PAID (Client)';
  if (up.includes('PENDING')) return 'PENDING';
  return m;
}

function getRowTdsType(row: ParsedUnitRow): string {
  const m = row.details?.tdsPaymentType?.trim();
  return m && !/^(0|na|n\/a|-|nil|blank|\(blank\))$/i.test(m) ? m : 'Unspecified';
}

function classifyReadinessBucket(row: ParsedUnitRow): 'yes' | 'no' | 'cleaning' | 'other' {
  const raw = (row.unitReadiness || '').trim();
  const low = raw.toLowerCase();
  if (low.includes('cleaning')) return 'cleaning';
  if (/^yes\b|^unit\s*ready|^ready\b/.test(low)) return 'yes';
  if (/^no\b|^not\s*ready/.test(low)) return 'no';
  return 'other';
}

function classifyMarketActual(row: ParsedUnitRow): 'Market' | 'Actual' | 'Customized' | 'Other' {
  const raw = (row.details?.marketActual || '').trim().toLowerCase();
  if (raw.includes('market')) return 'Market';
  if (raw.includes('actual')) return 'Actual';
  if (raw.includes('custom')) return 'Customized';
  return 'Other';
}

function getGroupKey(row: ParsedUnitRow, mode: GroupByMode): string {
  if (mode === 'unitType') return row.registrationType || 'Other';
  if (mode === 'teamMember') return getRowTeamMember(row);
  return row.project;
}

function orderGroupKeys(keys: string[], mode: GroupByMode): string[] {
  if (mode === 'project') {
    const ordered: string[] = PORTFOLIO_PROJECT_ORDER.filter((p) => keys.includes(p));
    for (const k of keys) {
      if (!ordered.includes(k)) ordered.push(k);
    }
    return ordered;
  }
  if (mode === 'unitType') {
    const order = ['Builder', 'Landlord', 'AGPA', 'Mortgage', 'Other'];
    const ordered = order.filter((t) => keys.includes(t));
    for (const k of keys) {
      if (!ordered.includes(k)) ordered.push(k);
    }
    return ordered;
  }
  return [...keys].sort((a, b) => a.localeCompare(b));
}

const UNIT_TYPE_SEGMENTS: AxisSegmentDef[] = [
  { key: 'Builder', label: 'Builder', barClass: 'bg-blue-600 dark:bg-blue-500', textClass: 'keep-white text-white', swatchClass: 'bg-blue-500' },
  { key: 'Landlord', label: 'Landlord', barClass: 'bg-sky-500 dark:bg-sky-400', textClass: 'keep-white text-white dark:text-slate-950', swatchClass: 'bg-sky-400' },
  { key: 'AGPA', label: 'AGPA', barClass: 'bg-amber-500 dark:bg-amber-400', textClass: 'text-slate-950', swatchClass: 'bg-amber-400' },
  { key: 'Mortgage', label: 'Mortgage', barClass: 'bg-emerald-600 dark:bg-emerald-500', textClass: 'keep-white text-white', swatchClass: 'bg-emerald-500' },
];

const PURCHASE_TYPE_SEGMENTS: AxisSegmentDef[] = [
  { key: 'Market', label: 'Market', barClass: 'bg-blue-600 dark:bg-blue-500', textClass: 'keep-white text-white', swatchClass: 'bg-blue-500' },
  { key: 'Actual', label: 'Actual', barClass: 'bg-emerald-600 dark:bg-emerald-500', textClass: 'keep-white text-white', swatchClass: 'bg-emerald-500' },
  { key: 'Customized', label: 'Customized', barClass: 'bg-amber-500 dark:bg-amber-400', textClass: 'text-slate-950', swatchClass: 'bg-amber-400' },
  { key: 'Other', label: 'Not Specified', barClass: 'bg-slate-600 dark:bg-slate-500', textClass: 'keep-white text-white', swatchClass: 'bg-slate-500' },
];

const TIMELINESS_SEGMENTS: AxisSegmentDef[] = [
  { key: 'inTime', label: 'In Time', barClass: 'bg-emerald-600 dark:bg-emerald-500', textClass: 'keep-white text-white', swatchClass: 'bg-emerald-500' },
  { key: 'onTime', label: 'On Time', barClass: 'bg-sky-500 dark:bg-sky-400', textClass: 'keep-white text-white dark:text-slate-950', swatchClass: 'bg-sky-400' },
  { key: 'delay', label: 'Delay', barClass: 'bg-rose-600 dark:bg-rose-500', textClass: 'keep-white text-white', swatchClass: 'bg-rose-500' },
  { key: 'noDate', label: 'No Date', barClass: 'bg-slate-600 dark:bg-slate-500', textClass: 'keep-white text-white', swatchClass: 'bg-slate-500' },
];

const READINESS_SEGMENTS: AxisSegmentDef[] = [
  { key: 'yes', label: 'Yes', barClass: 'bg-emerald-600 dark:bg-emerald-500', textClass: 'keep-white text-white', swatchClass: 'bg-emerald-500' },
  { key: 'cleaning', label: 'Cleaning Reqd.', barClass: 'bg-sky-500 dark:bg-sky-400', textClass: 'keep-white text-white dark:text-slate-950', swatchClass: 'bg-sky-400' },
  { key: 'no', label: 'No', barClass: 'bg-amber-500 dark:bg-amber-400', textClass: 'text-slate-950', swatchClass: 'bg-amber-400' },
  { key: 'other', label: 'Other / Blank', barClass: 'bg-slate-600 dark:bg-slate-500', textClass: 'keep-white text-white', swatchClass: 'bg-slate-500' },
];

const GroupToggle: React.FC<{
  value: GroupByMode;
  onChange: (v: GroupByMode) => void;
  options?: { id: GroupByMode; label: string }[];
}> = ({
  value,
  onChange,
  options = [
    { id: 'unitType', label: 'Unit Type' },
    { id: 'project', label: 'Project' },
    { id: 'teamMember', label: 'Team Member' },
  ],
}) => (
  <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#080D17] border border-[#1E2B42] rounded-lg shrink-0">
    {options.map((opt) => (
      <button
        key={opt.id}
        type="button"
        onClick={() => onChange(opt.id)}
        className={`px-2 py-1 text-[10.5px] font-medium rounded-md cursor-pointer whitespace-nowrap transition-colors ${
          value === opt.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
        }`}
      >
        {opt.label}
      </button>
    ))}
  </div>
);

export const InprogressPage: React.FC<InprogressPageProps> = ({ data, headerAction }) => {
  const {
    dataset,
    syncMode,
    isLoading,
    isRefreshing,
    selectedFY,
    setSelectedFY,
    handleManualRefresh,
  } = data;

  const [scope, setScope] = React.useState<'active' | 'all'>('active');
  const [projectFilter, setProjectFilter] = React.useState<string>('ALL');
  const [employeeFilter, setEmployeeFilter] = React.useState<string>('ALL');
  const [regTypeFilter, setRegTypeFilter] = React.useState<string>('ALL');
  const [paymentModeFilter, setPaymentModeFilter] = React.useState<string>('ALL');
  const [stageGroupBy, setStageGroupBy] = React.useState<GroupByMode>('project');
  const [timelinessGroupBy, setTimelinessGroupBy] = React.useState<GroupByMode>('project');
  const [readinessGroupBy, setReadinessGroupBy] = React.useState<GroupByMode>('project');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedUnit, setSelectedUnit] = React.useState<ParsedUnitRow | null>(null);
  const [drillDown, setDrillDown] = React.useState<{
    title: string;
    subtitle: string;
    rows: ParsedUnitRow[];
  } | null>(null);
  const [activeSection, setActiveSection] = React.useState<'overview' | 'register'>('overview');

  const today = React.useMemo(() => new Date(), []);

  const excludedProjects = React.useMemo(
    () => new Set(['HAND OVER COMPLETED UNITS', 'MALABAR GREENS']),
    []
  );

  const baseRows = React.useMemo(() => {
    if (!dataset) return [];
    return dataset.rawInProgressRows.filter((row) => {
      if (excludedProjects.has(row.project)) return false;
      if (scope === 'active' && !row.isYellowColD) return false;
      if (selectedFY !== 'ALL') {
        const refDate = row.expectedRegDate ?? row.colSDate ?? row.actualRegDate;
        if (!refDate) return false;
        if (getFinancialYearLabel(refDate) !== selectedFY) return false;
      }
      return true;
    });
  }, [dataset, excludedProjects, scope, selectedFY]);

  const projectOptions = React.useMemo(() => {
    const present = new Set(baseRows.map((r) => r.project));
    const ordered: string[] = PORTFOLIO_PROJECT_ORDER.filter((p) => present.has(p));
    for (const p of present) {
      if (!ordered.includes(p)) ordered.push(p);
    }
    return ordered;
  }, [baseRows]);

  const employeeOptions = React.useMemo(() => {
    const s = new Set<string>();
    baseRows.forEach((r) => s.add(getRowTeamMember(r)));
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [baseRows]);

  const filteredRows = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseRows.filter((row) => {
      if (projectFilter !== 'ALL' && row.project !== projectFilter) return false;
      if (regTypeFilter !== 'ALL' && row.registrationType !== regTypeFilter) return false;
      if (paymentModeFilter !== 'ALL' && getRowBalanceMode(row) !== paymentModeFilter) return false;
      if (employeeFilter !== 'ALL' && getRowTeamMember(row) !== employeeFilter) return false;
      if (q) {
        const hay = `${row.project} ${row.block} ${row.unit} ${row.customerName} ${row.details?.unitCode ?? ''} ${getRowTeamMember(row)} ${getRowCrmExec(row)} ${row.currentStageLabel} ${row.details?.balRemarks ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [baseRows, projectFilter, regTypeFilter, paymentModeFilter, employeeFilter, searchQuery]);

  // Top 3 KPI cards
  const kpis = React.useMemo(() => {
    const readyRows = filteredRows.filter((r) => r.isUnitReady);
    const notReadyRows = filteredRows.filter((r) => !r.isUnitReady);
    const readyForReg = filteredRows.filter((r) => getLatestInProgressStage(r) === 'stampDutyPaid').length;
    const totalBalance = filteredRows.reduce((acc, r) => acc + r.balanceAmount, 0);
    const modPendingTotal = filteredRows.reduce((acc, r) => acc + parseRupeeString(r.details?.modPending), 0);
    return {
      total: filteredRows.length,
      readyRows,
      notReadyRows,
      readyForReg,
      totalBalance,
      modPendingTotal,
    };
  }, [filteredRows]);

  // Row 1 Left: Project Break of Unit Type
  const unitTypeAxisData = React.useMemo<AxisBarRow[]>(() => {
    const map = new Map<string, AxisBarRow>();
    for (const r of filteredRows) {
      const cur = map.get(r.project) ?? {
        key: r.project,
        label: r.project,
        total: 0,
        values: { Builder: 0, Landlord: 0, AGPA: 0, Mortgage: 0 },
        rows: [],
      };
      if (r.registrationType in cur.values) {
        cur.values[r.registrationType] += 1;
      }
      cur.total += 1;
      cur.rows.push(r);
      map.set(r.project, cur);
    }
    return orderGroupKeys(Array.from(map.keys()), 'project').map((k) => map.get(k)!);
  }, [filteredRows]);

  // Row 1 Right: Project Break of Purchase Type (Market / Actual / Customized)
  const purchaseTypeAxisData = React.useMemo<AxisBarRow[]>(() => {
    const map = new Map<string, AxisBarRow>();
    for (const r of filteredRows) {
      const cur = map.get(r.project) ?? {
        key: r.project,
        label: r.project,
        total: 0,
        values: { Market: 0, Actual: 0, Customized: 0, Other: 0 },
        rows: [],
      };
      const bucket = classifyMarketActual(r);
      cur.values[bucket] += 1;
      cur.total += 1;
      cur.rows.push(r);
      map.set(r.project, cur);
    }
    return orderGroupKeys(Array.from(map.keys()), 'project').map((k) => map.get(k)!);
  }, [filteredRows]);

  const activePurchaseSegments = React.useMemo(() => {
    const hasOther = purchaseTypeAxisData.some((r) => (r.values.Other ?? 0) > 0);
    return hasOther ? PURCHASE_TYPE_SEGMENTS : PURCHASE_TYPE_SEGMENTS.slice(0, 3);
  }, [purchaseTypeAxisData]);

  // Row 2 Left: Stage Completion Matrix & Delay Summary (Unit Type | Project | Team Member)
  const stageMatrixData = React.useMemo(() => {
    type MatrixRow = {
      key: string;
      rows: ParsedUnitRow[];
      count: number;
      stageCounts: Record<StageKey, number>;
      tsr: number;
    };
    const map = new Map<string, MatrixRow>();
    const stageTiming = STAGE_DEFS.reduce(
      (acc, s) => {
        acc[s.key] = { inTime: 0, delay: 0, delaySum: 0 };
        return acc;
      },
      {} as Record<StageKey, { inTime: number; delay: number; delaySum: number }>
    );
    const tsrTiming = { inTime: 0, delay: 0, delaySum: 0 };

    for (const r of filteredRows) {
      const key = getGroupKey(r, stageGroupBy);
      const cur = map.get(key) ?? {
        key,
        rows: [],
        count: 0,
        stageCounts: {
          fssPrepared: 0,
          crmManager: 0,
          accountsApproved: 0,
          cfoSigned: 0,
          validation: 0,
          clientApproval: 0,
          provisionalNocAndFinalDeed: 0,
          stampDutyDate: 0,
        },
        tsr: 0,
      };
      cur.count += 1;
      cur.rows.push(r);

      const expD = parseAnyDate(r.expectedRegDateRaw, r.expectedRegDate ?? r.colSDate);
      const diff = expD ? daysBetween(today, expD) : 0;
      const isDelayed = expD ? diff < 0 : false;
      const delayDays = isDelayed ? Math.abs(diff) : 0;

      for (const s of STAGE_DEFS) {
        if (isStageDone(r, s.key)) {
          cur.stageCounts[s.key] += 1;
          if (isDelayed) {
            stageTiming[s.key].delay += 1;
            stageTiming[s.key].delaySum += delayDays;
          } else {
            stageTiming[s.key].inTime += 1;
          }
        }
      }
      if (r.stages.tsr) {
        cur.tsr += 1;
        if (isDelayed) {
          tsrTiming.delay += 1;
          tsrTiming.delaySum += delayDays;
        } else {
          tsrTiming.inTime += 1;
        }
      }
      map.set(key, cur);
    }

    const orderedKeys =
      stageGroupBy === 'teamMember'
        ? Array.from(map.values()).sort((a, b) => b.count - a.count).map((x) => x.key)
        : orderGroupKeys(Array.from(map.keys()), stageGroupBy);

    return {
      rows: orderedKeys.map((k) => map.get(k)!),
      stageTiming,
      tsrTiming,
    };
  }, [filteredRows, stageGroupBy, today]);

  // Row 2 Right: Project Break Down by Expected Registration Date (Project | Team Member)
  const timelinessAxisData = React.useMemo<AxisBarRow[]>(() => {
    const map = new Map<string, { row: AxisBarRow; delaySum: number }>();
    for (const r of filteredRows) {
      const key = getGroupKey(r, timelinessGroupBy);
      const entry = map.get(key) ?? {
        row: {
          key,
          label: key,
          total: 0,
          values: { inTime: 0, onTime: 0, delay: 0, noDate: 0 },
          rows: [],
        },
        delaySum: 0,
      };
      const expD = parseAnyDate(r.expectedRegDateRaw, r.expectedRegDate ?? r.colSDate);
      if (!expD) {
        entry.row.values.noDate += 1;
      } else {
        const diff = daysBetween(today, expD);
        if (diff > 0) entry.row.values.inTime += 1;
        else if (diff === 0) entry.row.values.onTime += 1;
        else {
          entry.row.values.delay += 1;
          entry.delaySum += Math.abs(diff);
        }
      }
      entry.row.total += 1;
      entry.row.rows.push(r);
      map.set(key, entry);
    }

    const orderedKeys =
      timelinessGroupBy === 'teamMember'
        ? Array.from(map.values()).sort((a, b) => b.row.total - a.row.total).map((x) => x.row.key)
        : orderGroupKeys(Array.from(map.keys()), timelinessGroupBy);

    return orderedKeys.map((k) => {
      const { row, delaySum } = map.get(k)!;
      const avg = row.values.delay > 0 ? Math.round(delaySum / row.values.delay) : 0;
      return {
        ...row,
        rightText: avg > 0 ? `${avg}d` : '—',
        rightClass: avg > 0 ? 'text-rose-400 font-semibold' : 'text-slate-500',
        rightTitle: avg > 0 ? `Avg delay across ${row.values.delay} delayed units: ${avg} days` : 'No delayed units',
      };
    });
  }, [filteredRows, timelinessGroupBy, today]);

  const activeTimelinessSegments = React.useMemo(() => {
    const hasNoDate = timelinessAxisData.some((r) => (r.values.noDate ?? 0) > 0);
    return hasNoDate ? TIMELINESS_SEGMENTS : TIMELINESS_SEGMENTS.slice(0, 3);
  }, [timelinessAxisData]);

  const timelinessAvgDelayFooter = React.useMemo(() => {
    let delayCount = 0;
    let delaySum = 0;
    for (const r of filteredRows) {
      const expD = parseAnyDate(r.expectedRegDateRaw, r.expectedRegDate ?? r.colSDate);
      if (!expD) continue;
      const diff = daysBetween(today, expD);
      if (diff < 0) {
        delayCount += 1;
        delaySum += Math.abs(diff);
      }
    }
    return delayCount > 0 ? `${Math.round(delaySum / delayCount)}d` : '—';
  }, [filteredRows, today]);

  // Row 6 Left: Unit Readiness Status chart (Unit Type | Project | Team Member)
  const readinessAxisData = React.useMemo<AxisBarRow[]>(() => {
    const map = new Map<string, AxisBarRow>();
    for (const r of filteredRows) {
      const key = getGroupKey(r, readinessGroupBy);
      const cur = map.get(key) ?? {
        key,
        label: key,
        total: 0,
        values: { yes: 0, cleaning: 0, no: 0, other: 0 },
        rows: [],
      };
      cur.values[classifyReadinessBucket(r)] += 1;
      cur.total += 1;
      cur.rows.push(r);
      map.set(key, cur);
    }
    const orderedKeys =
      readinessGroupBy === 'teamMember'
        ? Array.from(map.values()).sort((a, b) => b.total - a.total).map((x) => x.key)
        : orderGroupKeys(Array.from(map.keys()), readinessGroupBy);
    return orderedKeys.map((k) => map.get(k)!);
  }, [filteredRows, readinessGroupBy]);

  const activeReadinessSegments = React.useMemo(() => {
    const hasOther = readinessAxisData.some((r) => (r.values.other ?? 0) > 0);
    return hasOther ? READINESS_SEGMENTS : READINESS_SEGMENTS.slice(0, 3);
  }, [readinessAxisData]);

  // Payment Mode / Payment Status / TDS Status / Mod Cost — charts & matching project tables
  const paymentAnalytics = React.useMemo(() => {
    const buildGroup = (getter: (r: ParsedUnitRow) => string) => {
      const m = new Map<string, { label: string; count: number; balance: number; saleDeed: number }>();
      for (const row of filteredRows) {
        const label = getter(row);
        const cur = m.get(label) ?? { label, count: 0, balance: 0, saleDeed: 0 };
        cur.count += 1;
        cur.balance += row.balanceAmount;
        cur.saleDeed += parseRupeeString(row.details?.saleDeedValue);
        m.set(label, cur);
      }
      return Array.from(m.values()).sort((a, b) => b.count - a.count);
    };

    const projectsPresent = orderGroupKeys(
      Array.from(new Set(filteredRows.map((r) => r.project))),
      'project'
    );

    const modeByProject = projectsPresent.map((project) => {
      const rows = filteredRows.filter((r) => r.project === project);
      const self = rows.filter((r) => getRowBalanceMode(r) === 'SELF');
      const loan = rows.filter((r) => getRowBalanceMode(r) === 'LOAN');
      const selfAndLoan = rows.filter((r) => getRowBalanceMode(r) === 'SELF & LOAN');
      const unspecified = rows.filter((r) => {
        const m = getRowBalanceMode(r);
        return m !== 'SELF' && m !== 'LOAN' && m !== 'SELF & LOAN';
      });
      const balance = rows.reduce((acc, r) => acc + r.balanceAmount, 0);
      return { project, rows, self, loan, selfAndLoan, unspecified, balance };
    });

    const statusByProject = projectsPresent.map((project) => {
      const rows = filteredRows.filter((r) => r.project === project);
      const unspecified = rows.filter((r) => getRowBalanceStatus(r) === 'Unspecified');
      const notPaid = rows.filter((r) => getRowBalanceStatus(r) === 'NOT PAID');
      const fullyPaid = rows.filter((r) => getRowBalanceStatus(r) === 'FULLY PAID');
      const partiallyPaid = rows.filter((r) => getRowBalanceStatus(r) === 'PARTIALLY PAID');
      const balance = rows.reduce((acc, r) => acc + r.balanceAmount, 0);
      return { project, rows, unspecified, notPaid, fullyPaid, partiallyPaid, balance };
    });

    const tdsByProject = projectsPresent.map((project) => {
      const rows = filteredRows.filter((r) => r.project === project);
      const pending = rows.filter((r) => getRowTdsStatus(r) === 'PENDING');
      const unspecified = rows.filter((r) => getRowTdsStatus(r) === 'Unspecified');
      const paidClient = rows.filter((r) => getRowTdsStatus(r) === 'PAID (Client)');
      const paidOmSree = rows.filter((r) => getRowTdsStatus(r) === 'PAID (Om Sree)');
      const balance = rows.reduce((acc, r) => acc + r.balanceAmount, 0);
      return { project, rows, pending, unspecified, paidClient, paidOmSree, balance };
    });

    const byProjectMod = projectsPresent
      .map((project) => {
        const rows = filteredRows.filter((r) => r.project === project);
        let cost = 0;
        let received = 0;
        let pending = 0;
        let countWithMod = 0;
        let balance = 0;
        for (const r of rows) {
          const c = parseRupeeString(r.details?.modCost);
          const rec = parseRupeeString(r.details?.modReceived);
          const p = parseRupeeString(r.details?.modPending);
          cost += c;
          received += rec;
          pending += p;
          if (c > 0 || p > 0) countWithMod += 1;
          balance += r.balanceAmount;
        }
        return { project, rows, countWithMod, cost, received, pending, balance };
      })
      .sort((a, b) => b.balance - a.balance);

    return {
      byMode: buildGroup(getRowBalanceMode),
      byStatus: buildGroup(getRowBalanceStatus),
      byTdsStatus: buildGroup(getRowTdsStatus),
      modeByProject,
      statusByProject,
      tdsByProject,
      byProjectMod,
    };
  }, [filteredRows]);

  const openDrillDown = (title: string, subtitle: string, rows: ParsedUnitRow[]) => {
    if (rows.length === 0) return;
    setDrillDown({ title, subtitle, rows });
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      `inprogress-deep-dive-${selectedFY.replace(/\s+/g, '-')}.csv`,
      [
        'Project',
        'Unit Code',
        'Unit',
        'Customer',
        'Unit Type',
        'Reg Type',
        'Market / Actual',
        'Readiness',
        'Team Member',
        'CRM Executive',
        'Expected Reg Date',
        'Current Stage',
        'Stages Completed (of 8)',
        'Balance Mode',
        'Balance Status',
        'Balance Amount',
        'TDS Payment Type',
        'TDS Status',
        'Mod Cost',
        'Mod Received',
        'Mod Pending',
      ],
      filteredRows.map((r) => [
        r.project,
        r.details?.unitCode || r.block,
        r.unit,
        r.customerName,
        r.unitType,
        r.registrationType,
        r.details?.marketActual || '',
        r.unitReadiness,
        getRowTeamMember(r),
        getRowCrmExec(r),
        r.expectedRegDateRaw || '',
        r.currentStageLabel,
        completedStageCount(r),
        getRowBalanceMode(r),
        getRowBalanceStatus(r),
        r.balanceAmount,
        getRowTdsType(r),
        getRowTdsStatus(r),
        r.details?.modCost || '',
        r.details?.modReceived || '',
        r.details?.modPending || '',
      ])
    );
  };

  if (isLoading && !dataset) {
    return (
      <div className="space-y-4">
        <div className="h-12 bg-[#0D1524] border border-[#1E2B42] rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 bg-[#0D1524] border border-[#1E2B42] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-[#0D1524] border border-[#1E2B42] rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageToolbar
        title="Inprogress"
        subtitle={`Unit type, purchase type, stage delays, timeliness, payment mode, balance status, TDS & readiness · ${filteredRows.length.toLocaleString()} units`}
        availableFinancialYears={dataset?.availableFinancialYears ?? []}
        selectedFY={selectedFY}
        onSelectFY={setSelectedFY}
        syncMode={syncMode}
        isRefreshing={isRefreshing}
        onRefresh={handleManualRefresh}
        onExportCsv={handleExportCsv}
        headerAction={headerAction}
      />

      {/* Filter Toolbar */}
      <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl p-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1 p-0.5 bg-[#080D17] border border-[#1E2B42] rounded-lg">
          <button
            type="button"
            onClick={() => setScope('active')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              scope === 'active' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Active Pipeline
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              scope === 'all' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            All Inprogress
          </button>
        </div>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          aria-label="Filter by project"
          className="px-2.5 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">All Projects</option>
          {projectOptions.map((p) => (
            <option key={p} value={p} className="bg-[#0D1524]">{p}</option>
          ))}
        </select>

        <select
          value={regTypeFilter}
          onChange={(e) => setRegTypeFilter(e.target.value)}
          aria-label="Filter by unit type"
          className="px-2.5 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">All Unit Types</option>
          {['Builder', 'Landlord', 'AGPA', 'Mortgage', 'Other'].map((t) => (
            <option key={t} value={t} className="bg-[#0D1524]">{t}</option>
          ))}
        </select>

        <select
          value={employeeFilter}
          onChange={(e) => setEmployeeFilter(e.target.value)}
          aria-label="Filter by team member"
          className="px-2.5 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">All Team Members</option>
          {employeeOptions.map((emp) => (
            <option key={emp} value={emp} className="bg-[#0D1524]">{emp}</option>
          ))}
        </select>

        {(projectFilter !== 'ALL' || regTypeFilter !== 'ALL' || employeeFilter !== 'ALL' || paymentModeFilter !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setProjectFilter('ALL');
              setRegTypeFilter('ALL');
              setEmployeeFilter('ALL');
              setPaymentModeFilter('ALL');
            }}
            className="text-xs font-medium text-amber-300 hover:underline px-1.5 cursor-pointer"
          >
            Reset
          </button>
        )}

        <div className="relative flex-1 min-w-[180px] sm:max-w-xs ml-auto">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search unit, customer, employee..."
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Top 3 KPI Cards (clickable -> DrillDownModal) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() =>
            openDrillDown(
              'Inprogress Units',
              `${filteredRows.length.toLocaleString()} units in pipeline`,
              filteredRows
            )
          }
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-blue-500/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Inprogress</div>
          <div className="mt-1 text-3xl font-semibold text-white font-mono-tabular">
            {kpis.total.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {kpis.readyForReg} ready for registration · Pending balance {formatCrores(kpis.totalBalance)}
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            openDrillDown(
              'Units Ready',
              `${kpis.readyRows.length.toLocaleString()} ready units`,
              kpis.readyRows
            )
          }
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-emerald-500/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Units Ready</div>
          <div className="mt-1 text-3xl font-semibold text-emerald-400 font-mono-tabular">
            {kpis.readyRows.length.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {kpis.total > 0 ? Math.round((kpis.readyRows.length / kpis.total) * 100) : 0}% of Inprogress pipeline
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            openDrillDown(
              'Units Not Ready',
              `${kpis.notReadyRows.length.toLocaleString()} units not yet ready`,
              kpis.notReadyRows
            )
          }
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-amber-500/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Units Not Ready</div>
          <div className="mt-1 text-3xl font-semibold text-amber-300 font-mono-tabular">
            {kpis.notReadyRows.length.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Mod. pending {formatRupeesCompact(kpis.modPendingTotal)}
          </div>
        </button>
      </div>

      {/* Section Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0D1524] border border-[#1E2B42] rounded-xl w-fit">
        {(
          [
            { id: 'overview', label: 'Inprogress Dashboard' },
            { id: 'register', label: `All Units (${filteredRows.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSection(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSection === tab.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* MAIN INPROGRESS DASHBOARD (Matches Screenshots 1 & 2 unified layout) */}
      {activeSection === 'overview' && (
        <div className="space-y-4">
          {/* ROW 1: Project Break of Unit Type | Project Break of Purchase Type (both with X & Y axes) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <div className="xl:col-span-6">
              <AxisStackedBarChart
                title="Project Break of Unit Type"
                subtitle="Builder, Landlord, AGPA & Mortgage counts by project"
                yAxisTitle="Project"
                xAxisTitle="Count of Units"
                defaultView="table"
                showViewToggle
                chartValueMode="count"
                segments={UNIT_TYPE_SEGMENTS}
                data={unitTypeAxisData}
                onSelectSegment={(row, segKey) => {
                  const sub = segKey
                    ? row.rows.filter((r) => r.registrationType === segKey)
                    : row.rows;
                  openDrillDown(
                    segKey ? `${row.label} — ${segKey}` : `${row.label} — All Unit Types`,
                    `${sub.length} units`,
                    sub
                  );
                }}
              />
            </div>

            <div className="xl:col-span-6">
              <AxisStackedBarChart
                title="Project Break of Purchase Type"
                subtitle="Market, Actual & Customized pricing basis (Col Q) counts by project"
                yAxisTitle="Project"
                xAxisTitle="Count of Units"
                defaultView="table"
                showViewToggle
                chartValueMode="count"
                segments={activePurchaseSegments}
                data={purchaseTypeAxisData}
                onSelectSegment={(row, segKey) => {
                  const sub = segKey
                    ? row.rows.filter((r) => classifyMarketActual(r) === segKey)
                    : row.rows;
                  const segLabel = segKey === 'Other' ? 'Not Specified' : segKey;
                  openDrillDown(
                    segKey ? `${row.label} — ${segLabel}` : `${row.label} — All Purchase Types`,
                    `${sub.length} units`,
                    sub
                  );
                }}
              />
            </div>
          </div>

          {/* ROW 2: Stage Completion Matrix & Delay Summary | Project Break Down by Expected Registration Date */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* Left: Stage Matrix */}
            <section className="xl:col-span-7 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3.5 border-b border-[#1A253A] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Stage Completion Matrix &amp; Delay Summary
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Final Summary Sheet, Draft Sale Deed, NOC, Stamp Duty &amp; TSR with delay summary
                  </p>
                </div>
                <GroupToggle value={stageGroupBy} onChange={setStageGroupBy} />
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse min-w-[760px] text-[11px]">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[9.5px] font-semibold uppercase tracking-wide text-slate-300">
                      <th rowSpan={2} className="py-2 px-3 border-r border-[#162033]">
                        {stageGroupBy === 'project'
                          ? 'Project'
                          : stageGroupBy === 'unitType'
                            ? 'Unit Type'
                            : 'Team Member'}
                      </th>
                      <th rowSpan={2} className="py-2 px-2 text-right border-r border-[#162033]">
                        Total Count
                      </th>
                      <th colSpan={4} className="py-1.5 px-2 text-center border-r border-[#162033]">
                        Final Summary Sheet
                      </th>
                      <th colSpan={2} className="py-1.5 px-2 text-center border-r border-[#162033]">
                        Draft Sale Deed
                      </th>
                      <th rowSpan={2} className="py-2 px-1.5 text-center border-r border-[#162033]">
                        Prov. NOC &amp; Final Sale Deed
                      </th>
                      <th rowSpan={2} className="py-2 px-1.5 text-center border-r border-[#162033]">
                        Stamp Duty Paid
                      </th>
                      <th rowSpan={2} className="py-2 px-2 text-center">
                        TSR
                      </th>
                    </tr>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[9px] font-medium text-slate-400">
                      <th className="py-1 px-1.5 text-right">FSS Prepared</th>
                      <th className="py-1 px-1.5 text-right">CRM Mgr.</th>
                      <th className="py-1 px-1.5 text-right">Accounts Appr.</th>
                      <th className="py-1 px-1.5 text-right border-r border-[#162033]">CEO Signed</th>
                      <th className="py-1 px-1.5 text-right">Validation</th>
                      <th className="py-1 px-1.5 text-right border-r border-[#162033]">Client Appr.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] font-mono-tabular">
                    {stageMatrixData.rows.map((r) => (
                      <tr key={r.key} className="hover:bg-[#131E33]/60">
                        <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap max-w-[140px] truncate">
                          <button
                            type="button"
                            onClick={() => openDrillDown(r.key, `${r.count} units`, r.rows)}
                            className="hover:underline text-left cursor-pointer"
                          >
                            {r.key}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-semibold text-white border-r border-[#162033]">
                          <button
                            type="button"
                            onClick={() => openDrillDown(r.key, `${r.count} units`, r.rows)}
                            className="hover:underline cursor-pointer"
                          >
                            {r.count}
                          </button>
                        </td>
                        {STAGE_DEFS.map((s) => {
                          const val = r.stageCounts[s.key];
                          return (
                            <td
                              key={s.key}
                              className={`py-2 px-1.5 text-right ${
                                s.key === 'cfoSigned' ||
                                s.key === 'clientApproval' ||
                                s.key === 'provisionalNocAndFinalDeed' ||
                                s.key === 'stampDutyDate'
                                  ? 'border-r border-[#162033]'
                                  : ''
                              }`}
                            >
                              {val > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const sub = r.rows.filter((x) => isStageDone(x, s.key));
                                    openDrillDown(`${r.key} — ${s.label}`, `${sub.length} units`, sub);
                                  }}
                                  className="text-slate-200 hover:text-amber-300 hover:underline cursor-pointer"
                                >
                                  {val}
                                </button>
                              ) : (
                                ''
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2 px-2 text-right">
                          {r.tsr > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                const sub = r.rows.filter((x) => x.stages.tsr);
                                openDrillDown(`${r.key} — TSR`, `${sub.length} units`, sub);
                              }}
                              className="text-slate-200 hover:text-amber-300 hover:underline cursor-pointer"
                            >
                              {r.tsr}
                            </button>
                          ) : (
                            ''
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] font-semibold font-mono-tabular text-white">
                      <td className="py-2 px-3 font-sans border-r border-[#162033]">Total</td>
                      <td className="py-2 px-2 text-right border-r border-[#162033]">
                        {stageMatrixData.rows.reduce((a, r) => a + r.count, 0)}
                      </td>
                      {STAGE_DEFS.map((s) => (
                        <td
                          key={s.key}
                          className={`py-2 px-1.5 text-right ${
                            s.key === 'cfoSigned' ||
                            s.key === 'clientApproval' ||
                            s.key === 'provisionalNocAndFinalDeed' ||
                            s.key === 'stampDutyDate'
                              ? 'border-r border-[#162033]'
                              : ''
                          }`}
                        >
                          {stageMatrixData.rows.reduce((a, r) => a + r.stageCounts[s.key], 0)}
                        </td>
                      ))}
                      <td className="py-2 px-2 text-right">
                        {stageMatrixData.rows.reduce((a, r) => a + r.tsr, 0)}
                      </td>
                    </tr>
                    <tr className="bg-[#080D17] border-t border-[#162033] font-mono-tabular text-[11px] text-emerald-400">
                      <td colSpan={2} className="py-1.5 px-3 font-sans text-slate-300 border-r border-[#162033]">
                        In-time Complete Units
                      </td>
                      {STAGE_DEFS.map((s) => (
                        <td
                          key={s.key}
                          className={`py-1.5 px-1.5 text-right ${
                            s.key === 'cfoSigned' ||
                            s.key === 'clientApproval' ||
                            s.key === 'provisionalNocAndFinalDeed' ||
                            s.key === 'stampDutyDate'
                              ? 'border-r border-[#162033]'
                              : ''
                          }`}
                        >
                          {stageMatrixData.stageTiming[s.key].inTime}
                        </td>
                      ))}
                      <td className="py-1.5 px-2 text-right">{stageMatrixData.tsrTiming.inTime}</td>
                    </tr>
                    <tr className="bg-[#080D17] border-t border-[#162033] font-mono-tabular text-[11px] text-rose-400">
                      <td colSpan={2} className="py-1.5 px-3 font-sans text-slate-300 border-r border-[#162033]">
                        Delay Units
                      </td>
                      {STAGE_DEFS.map((s) => (
                        <td
                          key={s.key}
                          className={`py-1.5 px-1.5 text-right ${
                            s.key === 'cfoSigned' ||
                            s.key === 'clientApproval' ||
                            s.key === 'provisionalNocAndFinalDeed' ||
                            s.key === 'stampDutyDate'
                              ? 'border-r border-[#162033]'
                              : ''
                          }`}
                        >
                          {stageMatrixData.stageTiming[s.key].delay}
                        </td>
                      ))}
                      <td className="py-1.5 px-2 text-right">{stageMatrixData.tsrTiming.delay}</td>
                    </tr>
                    <tr className="bg-[#080D17] border-t border-[#162033] font-mono-tabular text-[11px] text-amber-300">
                      <td colSpan={2} className="py-1.5 px-3 font-sans text-slate-300 border-r border-[#162033]">
                        Avg Delay (Days)
                      </td>
                      {STAGE_DEFS.map((s) => {
                        const st = stageMatrixData.stageTiming[s.key];
                        return (
                          <td
                            key={s.key}
                            className={`py-1.5 px-1.5 text-right ${
                              s.key === 'cfoSigned' ||
                              s.key === 'clientApproval' ||
                              s.key === 'provisionalNocAndFinalDeed' ||
                              s.key === 'stampDutyDate'
                                ? 'border-r border-[#162033]'
                                : ''
                            }`}
                          >
                            {st.delay > 0 ? `${Math.round(st.delaySum / st.delay)}d` : '—'}
                          </td>
                        );
                      })}
                      <td className="py-1.5 px-2 text-right">
                        {stageMatrixData.tsrTiming.delay > 0
                          ? `${Math.round(stageMatrixData.tsrTiming.delaySum / stageMatrixData.tsrTiming.delay)}d`
                          : '—'}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* Right: Project Break Down by Expected Registration Date (with X & Y axes + Avg Delay Days) */}
            <div className="xl:col-span-5">
              <AxisStackedBarChart
                title="Project Break Down by Expected Registration Date"
                subtitle="In Time, On Time & Delayed units (Col S) with average delay days"
                yAxisTitle={timelinessGroupBy === 'project' ? 'Project' : 'Team Member'}
                xAxisTitle="Count of Units"
                defaultView="table"
                showViewToggle
                chartValueMode="count"
                segments={activeTimelinessSegments}
                data={timelinessAxisData}
                rightColHeader="Avg Delay"
                rightFooterText={timelinessAvgDelayFooter}
                headerRight={
                  <GroupToggle
                    value={timelinessGroupBy}
                    onChange={setTimelinessGroupBy}
                    options={[
                      { id: 'project', label: 'Project' },
                      { id: 'teamMember', label: 'Team Member' },
                    ]}
                  />
                }
                onSelectSegment={(row, segKey) => {
                  const sub = segKey
                    ? row.rows.filter((r) => {
                        const expD = parseAnyDate(r.expectedRegDateRaw, r.expectedRegDate ?? r.colSDate);
                        if (!expD) return segKey === 'noDate';
                        const diff = daysBetween(today, expD);
                        if (segKey === 'inTime') return diff > 0;
                        if (segKey === 'onTime') return diff === 0;
                        if (segKey === 'delay') return diff < 0;
                        return false;
                      })
                    : row.rows;
                  const segName =
                    segKey === 'inTime'
                      ? 'In Time'
                      : segKey === 'onTime'
                        ? 'On Time'
                        : segKey === 'delay'
                          ? 'Delayed'
                          : segKey === 'noDate'
                            ? 'No Date'
                            : 'All Units';
                  openDrillDown(`${row.label} — ${segName}`, `${sub.length} units`, sub);
                }}
              />
            </div>
          </div>

          {/* ROW 3: Balance Payment Mode chart | Payment Mode table */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <div className="xl:col-span-6">
              <DistributionChartCard
                title="Balance Payment Mode"
                subtitle="Distribution of units & pending balance by mode (Col AE)"
                data={paymentAnalytics.byMode}
                showSaleDeed
                activeLabel={paymentModeFilter}
                onSelectLabel={(lbl) =>
                  setPaymentModeFilter((prev) => (prev === lbl ? 'ALL' : lbl))
                }
              />
            </div>

            <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3.5 border-b border-[#1A253A]">
                <h2 className="text-sm font-semibold text-white">Payment Mode</h2>
                <p className="text-[11px] text-slate-400">
                  Self, Loan, Self &amp; Loan, Unspecified &amp; Balance Amount (Col AE / AG)
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                      <th className="py-2 px-3">Project</th>
                      <th className="py-2 px-2 text-right">Self</th>
                      <th className="py-2 px-2 text-right">Loan</th>
                      <th className="py-2 px-2 text-right">Self &amp; Loan</th>
                      <th className="py-2 px-2 text-right">Unspecified</th>
                      <th className="py-2 px-3 text-right">Balance Amt.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] font-mono-tabular">
                    {paymentAnalytics.modeByProject.map((p) => (
                      <tr key={p.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2 px-3 font-sans font-semibold text-white whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openDrillDown(`${p.project} — Payment Mode`, `${p.rows.length} units`, p.rows)}
                            className="hover:underline cursor-pointer"
                          >
                            {p.project}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300">
                          {p.self.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — Self`, `${p.self.length} units`, p.self)} className="hover:text-amber-300 hover:underline cursor-pointer">
                              {p.self.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300">
                          {p.loan.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — Loan`, `${p.loan.length} units`, p.loan)} className="hover:text-amber-300 hover:underline cursor-pointer">
                              {p.loan.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300">
                          {p.selfAndLoan.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — Self & Loan`, `${p.selfAndLoan.length} units`, p.selfAndLoan)} className="hover:text-amber-300 hover:underline cursor-pointer">
                              {p.selfAndLoan.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-400">
                          {p.unspecified.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — Unspecified Mode`, `${p.unspecified.length} units`, p.unspecified)} className="hover:text-amber-300 hover:underline cursor-pointer">
                              {p.unspecified.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-3 text-right text-amber-300 whitespace-nowrap">
                          {formatCrores(p.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                      <td className="py-2 px-3 font-sans">Total</td>
                      <td className="py-2 px-2 text-right">
                        {paymentAnalytics.modeByProject.reduce((a, r) => a + r.self.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {paymentAnalytics.modeByProject.reduce((a, r) => a + r.loan.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {paymentAnalytics.modeByProject.reduce((a, r) => a + r.selfAndLoan.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-400">
                        {paymentAnalytics.modeByProject.reduce((a, r) => a + r.unspecified.length, 0)}
                      </td>
                      <td className="py-2 px-3 text-right text-amber-300 whitespace-nowrap">
                        {formatCrores(paymentAnalytics.modeByProject.reduce((a, r) => a + r.balance, 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>

          {/* ROW 4: Balance Payment Status chart | Balance Payment table */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <div className="xl:col-span-6">
              <DistributionChartCard
                title="Balance Payment Status"
                subtitle="Units & balance amount grouped by payment status (Col AF)"
                data={paymentAnalytics.byStatus}
                showSaleDeed
                onSelectLabel={(lbl) => {
                  const sub = filteredRows.filter((r) => getRowBalanceStatus(r) === lbl);
                  openDrillDown(`Balance Payment Status — ${lbl}`, `${sub.length} units`, sub);
                }}
              />
            </div>

            <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3.5 border-b border-[#1A253A]">
                <h2 className="text-sm font-semibold text-white">Balance Payment</h2>
                <p className="text-[11px] text-slate-400">
                  Unspecified, Not Paid, Fully Paid, Partially Paid &amp; Balance Amount (Col AF / AG)
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                      <th className="py-2 px-3">Project</th>
                      <th className="py-2 px-2 text-right">Unspecified</th>
                      <th className="py-2 px-2 text-right">Not Paid</th>
                      <th className="py-2 px-2 text-right">Fully Paid</th>
                      <th className="py-2 px-2 text-right">Partially Paid</th>
                      <th className="py-2 px-3 text-right">Balance Amt.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] font-mono-tabular">
                    {paymentAnalytics.statusByProject.map((p) => (
                      <tr key={p.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2 px-3 font-sans font-semibold text-white whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openDrillDown(`${p.project} — Balance Payment`, `${p.rows.length} units`, p.rows)}
                            className="hover:underline cursor-pointer"
                          >
                            {p.project}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right text-slate-400">
                          {p.unspecified.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — Unspecified`, `${p.unspecified.length} units`, p.unspecified)} className="hover:text-amber-300 hover:underline cursor-pointer">
                              {p.unspecified.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right text-rose-400">
                          {p.notPaid.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — Not Paid`, `${p.notPaid.length} units`, p.notPaid)} className="hover:underline cursor-pointer">
                              {p.notPaid.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right text-emerald-400">
                          {p.fullyPaid.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — Fully Paid`, `${p.fullyPaid.length} units`, p.fullyPaid)} className="hover:underline cursor-pointer">
                              {p.fullyPaid.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right text-sky-400">
                          {p.partiallyPaid.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — Partially Paid`, `${p.partiallyPaid.length} units`, p.partiallyPaid)} className="hover:underline cursor-pointer">
                              {p.partiallyPaid.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-3 text-right text-amber-300 whitespace-nowrap">
                          {formatCrores(p.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                      <td className="py-2 px-3 font-sans">Total</td>
                      <td className="py-2 px-2 text-right text-slate-400">
                        {paymentAnalytics.statusByProject.reduce((a, r) => a + r.unspecified.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-rose-400">
                        {paymentAnalytics.statusByProject.reduce((a, r) => a + r.notPaid.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-emerald-400">
                        {paymentAnalytics.statusByProject.reduce((a, r) => a + r.fullyPaid.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-sky-400">
                        {paymentAnalytics.statusByProject.reduce((a, r) => a + r.partiallyPaid.length, 0)}
                      </td>
                      <td className="py-2 px-3 text-right text-amber-300 whitespace-nowrap">
                        {formatCrores(paymentAnalytics.statusByProject.reduce((a, r) => a + r.balance, 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>

          {/* ROW 5: TDS Status chart | TDS Status table */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <div className="xl:col-span-6">
              <DistributionChartCard
                title="TDS Status (Col AT)"
                subtitle="Tax deduction clearance status across active units"
                data={paymentAnalytics.byTdsStatus}
                onSelectLabel={(lbl) => {
                  const sub = filteredRows.filter((r) => getRowTdsStatus(r) === lbl);
                  openDrillDown(`TDS Status — ${lbl}`, `${sub.length} units`, sub);
                }}
              />
            </div>

            <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3.5 border-b border-[#1A253A]">
                <h2 className="text-sm font-semibold text-white">TDS Status</h2>
                <p className="text-[11px] text-slate-400">
                  Pending, Unspecified, Paid (Client) &amp; Paid (Om Sree) by project (Col AT)
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                      <th className="py-2 px-3">Project</th>
                      <th className="py-2 px-2 text-right">Pending</th>
                      <th className="py-2 px-2 text-right">Unspecified</th>
                      <th className="py-2 px-2 text-right">Paid (Client)</th>
                      <th className="py-2 px-2 text-right">Paid (Om Sree)</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] font-mono-tabular">
                    {paymentAnalytics.tdsByProject.map((p) => (
                      <tr key={p.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2 px-3 font-sans font-semibold text-white whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openDrillDown(`${p.project} — TDS Status`, `${p.rows.length} units`, p.rows)}
                            className="hover:underline cursor-pointer"
                          >
                            {p.project}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right text-amber-300">
                          {p.pending.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — TDS Pending`, `${p.pending.length} units`, p.pending)} className="hover:underline cursor-pointer">
                              {p.pending.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-400">
                          {p.unspecified.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — TDS Unspecified`, `${p.unspecified.length} units`, p.unspecified)} className="hover:underline cursor-pointer">
                              {p.unspecified.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right text-emerald-400">
                          {p.paidClient.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — TDS Paid (Client)`, `${p.paidClient.length} units`, p.paidClient)} className="hover:underline cursor-pointer">
                              {p.paidClient.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right text-sky-400">
                          {p.paidOmSree.length ? (
                            <button type="button" onClick={() => openDrillDown(`${p.project} — TDS Paid (Om Sree)`, `${p.paidOmSree.length} units`, p.paidOmSree)} className="hover:underline cursor-pointer">
                              {p.paidOmSree.length}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-white">
                          {p.rows.length}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                      <td className="py-2 px-3 font-sans">Total</td>
                      <td className="py-2 px-2 text-right text-amber-300">
                        {paymentAnalytics.tdsByProject.reduce((a, r) => a + r.pending.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-400">
                        {paymentAnalytics.tdsByProject.reduce((a, r) => a + r.unspecified.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-emerald-400">
                        {paymentAnalytics.tdsByProject.reduce((a, r) => a + r.paidClient.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-sky-400">
                        {paymentAnalytics.tdsByProject.reduce((a, r) => a + r.paidOmSree.length, 0)}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {paymentAnalytics.tdsByProject.reduce((a, r) => a + r.rows.length, 0)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>

          {/* ROW 6: Unit Readiness Status chart | Modification Cost & Pending Balance by Project table */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <div className="xl:col-span-6">
              <AxisStackedBarChart
                title="Unit Readiness Status"
                subtitle="Yes, Cleaning Required & No status breakdown (Col I)"
                yAxisTitle={
                  readinessGroupBy === 'project'
                    ? 'Project'
                    : readinessGroupBy === 'unitType'
                      ? 'Unit Type'
                      : 'Team Member'
                }
                xAxisTitle="Share of Units (%)"
                segments={activeReadinessSegments}
                data={readinessAxisData}
                headerRight={<GroupToggle value={readinessGroupBy} onChange={setReadinessGroupBy} />}
                onSelectSegment={(row, segKey) => {
                  const sub = segKey
                    ? row.rows.filter((r) => classifyReadinessBucket(r) === segKey)
                    : row.rows;
                  const segName =
                    segKey === 'yes'
                      ? 'Ready (Yes)'
                      : segKey === 'cleaning'
                        ? 'Cleaning Required'
                        : segKey === 'no'
                          ? 'Not Ready (No)'
                          : segKey === 'other'
                            ? 'Other / Blank'
                            : 'All';
                  openDrillDown(`${row.label} — ${segName}`, `${sub.length} units`, sub);
                }}
              />
            </div>

            <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3.5 border-b border-[#1A253A]">
                <h2 className="text-sm font-semibold text-white">
                  Modification Cost &amp; Pending Balance by Project
                </h2>
                <p className="text-[11px] text-slate-400">
                  Includes GST modification charges (Cols E–G) alongside final balance payable (Col AG)
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                      <th className="py-2 px-3">Project</th>
                      <th className="py-2 px-2 text-right">Units w/ Mod.</th>
                      <th className="py-2 px-2 text-right">Mod. Cost</th>
                      <th className="py-2 px-2 text-right">Mod. Pending</th>
                      <th className="py-2 px-3 text-right">Final Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] font-mono-tabular">
                    {paymentAnalytics.byProjectMod.map((p) => (
                      <tr
                        key={p.project}
                        onClick={() =>
                          openDrillDown(
                            `${p.project} — Modification & Balance`,
                            `${p.rows.length} units`,
                            p.rows
                          )
                        }
                        className="hover:bg-[#131E33]/60 cursor-pointer"
                      >
                        <td className="py-2 px-3 font-sans font-semibold text-white whitespace-nowrap">
                          {p.project}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300">{p.countWithMod}</td>
                        <td className="py-2 px-2 text-right text-slate-300">{formatRupeesCompact(p.cost)}</td>
                        <td className="py-2 px-2 text-right text-amber-300">{formatRupeesCompact(p.pending)}</td>
                        <td className="py-2 px-3 text-right text-white font-semibold whitespace-nowrap">
                          {formatCrores(p.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                      <td className="py-2 px-3 font-sans">Total</td>
                      <td className="py-2 px-2 text-right">
                        {paymentAnalytics.byProjectMod.reduce((a, r) => a + r.countWithMod, 0)}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {formatRupeesCompact(paymentAnalytics.byProjectMod.reduce((a, r) => a + r.cost, 0))}
                      </td>
                      <td className="py-2 px-2 text-right text-amber-300">
                        {formatRupeesCompact(paymentAnalytics.byProjectMod.reduce((a, r) => a + r.pending, 0))}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        {formatCrores(paymentAnalytics.byProjectMod.reduce((a, r) => a + r.balance, 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: Full Unit Register */}
      {activeSection === 'register' && (
        <section className="bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1A253A] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">Inprogress Unit Register</h2>
              <p className="text-xs text-slate-400">
                {filteredRows.length.toLocaleString()} units · Click any row for full unit details
              </p>
            </div>
            {(projectFilter !== 'ALL' || employeeFilter !== 'ALL' || paymentModeFilter !== 'ALL' || regTypeFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setProjectFilter('ALL');
                  setEmployeeFilter('ALL');
                  setPaymentModeFilter('ALL');
                  setRegTypeFilter('ALL');
                }}
                className="text-xs font-medium text-amber-300 hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-left border-collapse min-w-[1280px] text-xs">
              <thead className="sticky top-0 z-10 bg-[#0A111D]">
                <tr className="border-b border-[#1A253A] text-[10.5px] font-medium text-slate-300">
                  <th className="py-2.5 px-3 sticky left-0 bg-[#0A111D] border-r border-[#162033]">Project</th>
                  <th className="py-2.5 px-2.5">Unit</th>
                  <th className="py-2.5 px-2.5">Customer</th>
                  <th className="py-2.5 px-2">Team Member</th>
                  <th className="py-2.5 px-2">Reg. Type</th>
                  <th className="py-2.5 px-2">Readiness</th>
                  <th className="py-2.5 px-2">Exp. Reg.</th>
                  {STAGE_DEFS.map((s) => (
                    <th key={s.key} className="py-2.5 px-1.5 text-center" title={s.label}>
                      {s.short}
                    </th>
                  ))}
                  <th className="py-2.5 px-2">Mode</th>
                  <th className="py-2.5 px-2">Pay Status</th>
                  <th className="py-2.5 px-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033]">
                {filteredRows.map((row) => (
                  <tr
                    key={`${row.sourceSheet}-${row.rowNumber}`}
                    onClick={() => setSelectedUnit(row)}
                    className="hover:bg-[#131E33]/70 cursor-pointer"
                  >
                    <td className="py-2 px-3 font-semibold text-white whitespace-nowrap sticky left-0 bg-[#0D1524] border-r border-[#162033]">
                      {row.project}
                    </td>
                    <td className="py-2 px-2.5 font-mono-tabular text-amber-300 whitespace-nowrap">
                      {row.unit || row.details?.unitCode || row.block || '—'}
                    </td>
                    <td className="py-2 px-2.5 text-slate-200 max-w-[180px] truncate" title={row.customerName}>
                      {row.customerName || '—'}
                    </td>
                    <td className="py-2 px-2 text-slate-300 whitespace-nowrap">
                      {getRowTeamMember(row)}
                    </td>
                    <td className="py-2 px-2 text-slate-300 whitespace-nowrap">{row.registrationType}</td>
                    <td className={`py-2 px-2 whitespace-nowrap ${row.isUnitReady ? 'text-emerald-400' : row.isUnitNotReady ? 'text-amber-300' : 'text-slate-400'}`}>
                      {row.unitReadiness || '—'}
                    </td>
                    <td className="py-2 px-2 font-mono-tabular text-slate-300 whitespace-nowrap">
                      {formatShortDate(row.expectedRegDateRaw, row.expectedRegDate)}
                    </td>
                    {STAGE_DEFS.map((s) => {
                      const done = isStageDone(row, s.key);
                      const rawCell =
                        s.key === 'fssPrepared'
                          ? row.details?.fssPrepared
                          : s.key === 'crmManager'
                            ? row.details?.crmManager
                            : s.key === 'accountsApproved'
                              ? row.details?.accountsApproved
                              : s.key === 'cfoSigned'
                                ? row.details?.ceoSigned
                                : s.key === 'validation'
                                  ? row.details?.docValidation
                                  : s.key === 'clientApproval'
                                    ? row.details?.crmExecutive
                                    : s.key === 'provisionalNocAndFinalDeed'
                                      ? row.details?.nocSignedDate
                                      : row.details?.stampDutyDate;
                      return (
                        <td
                          key={s.key}
                          className={`py-2 px-1.5 text-center font-mono-tabular ${done || isPositiveMark(rawCell) ? 'text-emerald-400 font-semibold' : 'text-slate-600'}`}
                          title={rawCell || (done ? 'Completed' : 'Pending')}
                        >
                          {done ? '✓' : '—'}
                        </td>
                      );
                    })}
                    <td className="py-2 px-2 text-slate-300 whitespace-nowrap">
                      {getRowBalanceMode(row)}
                    </td>
                    <td className="py-2 px-2 text-slate-300 whitespace-nowrap max-w-[120px] truncate" title={getRowBalanceStatus(row)}>
                      {getRowBalanceStatus(row)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular text-amber-300 whitespace-nowrap">
                      {formatRupeesCompact(row.balanceAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {drillDown && (
        <DrillDownModal
          title={drillDown.title}
          subtitle={drillDown.subtitle}
          rows={drillDown.rows}
          onClose={() => setDrillDown(null)}
        />
      )}

      {selectedUnit && (
        <UnitDetailModal
          row={selectedUnit}
          onBack={() => setSelectedUnit(null)}
          onClose={() => setSelectedUnit(null)}
        />
      )}
    </div>
  );
};
