import React from 'react';
import { Search, X } from 'lucide-react';
import {
  formatCrores,
  getFinancialYearLabel,
  PORTFOLIO_PROJECT_ORDER,
} from '../../services/googleSheetsOverview';
import { ParsedUnitRow } from '../../types/overview';
import { OverviewDatasetState } from '../../hooks/useOverviewDataset';
import { PageToolbar } from './PageToolbar';
import { UnitDetailModal } from './OverviewModals';
import {
  CumulativeLineChart,
  DualCumulativePoint,
  ExtraDottedLine,
} from './CumulativeLineChart';
import {
  daysBetween,
  exportRowsToCsv,
  formatRupeesCompact,
  formatShortDate,
  hasValue,
  parseAnyDate,
  parseRupeeString,
  unitDedupeKey,
} from './analyticsUtils';

interface RegistrationPageProps {
  data: OverviewDatasetState;
  headerAction?: React.ReactNode;
}

const FY_MONTH_OFFSETS = [
  { offset: 0, label: 'Apr', calMonth: 3 },
  { offset: 1, label: 'May', calMonth: 4 },
  { offset: 2, label: 'Jun', calMonth: 5 },
  { offset: 3, label: 'Jul', calMonth: 6 },
  { offset: 4, label: 'Aug', calMonth: 7 },
  { offset: 5, label: 'Sep', calMonth: 8 },
  { offset: 6, label: 'Oct', calMonth: 9 },
  { offset: 7, label: 'Nov', calMonth: 10 },
  { offset: 8, label: 'Dec', calMonth: 11 },
  { offset: 9, label: 'Jan', calMonth: 0 },
  { offset: 10, label: 'Feb', calMonth: 1 },
  { offset: 11, label: 'Mar', calMonth: 2 },
];

function getFyStartYear(fyLabel: string): number {
  const m = fyLabel.match(/(\d{4})/);
  return m ? Number(m[1]) : 2026;
}

function classifyDocStatus(row: ParsedUnitRow): 'client' | 'omsree' | 'banker' | 'notMentioned' {
  const v = (row.details?.documentStatus || '').trim().toUpperCase();
  if (v.includes('CLIENT')) return 'client';
  if (v.includes('OM SREE') || v.includes('OMSREE')) return 'omsree';
  if (v.includes('BANK')) return 'banker';
  return 'notMentioned';
}

function classifyBalMode(row: ParsedUnitRow): 'self' | 'loan' | 'both' | 'unspecified' {
  const v = (row.details?.balMode || '').trim().toUpperCase();
  const hasSelf = v.includes('SELF');
  const hasLoan = v.includes('LOAN');
  if (hasSelf && hasLoan) return 'both';
  if (hasLoan) return 'loan';
  if (hasSelf) return 'self';
  return 'unspecified';
}

function isRowHandedOver(row: ParsedUnitRow): boolean {
  return Boolean(row.isHandedOver || row.hoDate || hasValue(row.details?.hoActualDate));
}

function isNocSigned(row: ParsedUnitRow): boolean {
  return Boolean(row.stages?.provisionalNocAndFinalDeed || hasValue(row.details?.nocSignedDate));
}

function isStampDutyPaidOrNA(row: ParsedUnitRow): boolean {
  const status = (row.details?.stampDutyStatus || '').trim().toUpperCase();
  if (status === 'NA' || status === 'N/A' || status.includes('PAID')) return true;
  if (hasValue(row.details?.stampDutyDate)) return true;
  return Boolean(row.stages?.stampDutyDate);
}

function isTdsPaidOrNA(row: ParsedUnitRow): boolean {
  const status = (row.details?.tdsStatus || '').trim().toUpperCase();
  if (status === 'NA' || status === 'N/A' || status.includes('PAID')) return true;
  return false;
}

function hasCustodianLetter(row: ParsedUnitRow): boolean {
  const raw = (row.details?.custodianLetterDate || '').trim();
  if (!raw) return false;
  return !/^[-0na\s/]*$/i.test(raw);
}

function isBalancePendingRow(row: ParsedUnitRow): boolean {
  const status = (row.details?.balStatus || '').trim().toUpperCase();
  const acctBal = parseRupeeString(row.details?.accountsBalPayment);
  if (status.includes('NOT PAID') || status.includes('PARTIAL')) return true;
  if (acctBal > 0) return true;
  if (!status.includes('FULLY PAID') && row.finalBalance > 0) return true;
  return false;
}

function getOrderedProjects(rows: ParsedUnitRow[]): string[] {
  const list: string[] = [...PORTFOLIO_PROJECT_ORDER];
  const extras = new Set<string>();
  for (const r of rows) {
    if (r.project && !PORTFOLIO_PROJECT_ORDER.includes(r.project as (typeof PORTFOLIO_PROJECT_ORDER)[number])) {
      extras.add(r.project);
    }
  }
  return [...list, ...Array.from(extras).sort()];
}

interface HStackedSegment {
  key: string;
  label: string;
  color: string;
  count: number;
}

interface HStackedRow {
  project: string;
  total: number;
  segments: HStackedSegment[];
}

function computeNiceMaxAndTicks(rawMax: number): { axisMax: number; ticks: number[] } {
  if (rawMax <= 0) return { axisMax: 10, ticks: [0, 5, 10] };
  const targetSteps = 4;
  const roughStep = rawMax / targetSteps;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  const niceStep =
    norm <= 1 ? mag : norm <= 2 ? 2 * mag : norm <= 2.5 ? 2.5 * mag : norm <= 5 ? 5 * mag : 10 * mag;
  const axisMax = Math.ceil(rawMax / niceStep) * niceStep;
  const ticks: number[] = [];
  for (let v = 0; v <= axisMax + 0.001; v += niceStep) {
    ticks.push(Math.round(v));
  }
  return { axisMax: Math.max(axisMax, 1), ticks };
}

const HorizontalStackedBars: React.FC<{
  rows: HStackedRow[];
  legend: { key: string; label: string; color: string; total: number }[];
  totalLabel?: string;
  xAxisLabel?: string;
  onSegmentClick?: (project: string, segmentKey: string) => void;
}> = ({ rows, legend, totalLabel = 'Total', xAxisLabel = 'Units', onSegmentClick }) => {
  const [hiddenKeys, setHiddenKeys] = React.useState<Set<string>>(new Set());
  const [hovered, setHovered] = React.useState<{
    project: string;
    label: string;
    count: number;
    pct: number;
  } | null>(null);

  const toggleKey = (key: string) => {
    setHiddenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const visibleRowTotals = rows.map((row) =>
    row.segments.reduce((acc, s) => acc + (hiddenKeys.has(s.key) ? 0 : s.count), 0)
  );
  const rawMax = Math.max(1, ...visibleRowTotals);
  const { axisMax, ticks } = React.useMemo(() => computeNiceMaxAndTicks(rawMax), [rawMax]);
  const grandTotal = visibleRowTotals.reduce((a, b) => a + b, 0);

  const rowHeight = 28;
  const barHeight = 18;
  const padL = 86;
  const padR = 38;
  const padT = 10;
  const padB = 34;
  const width = 560;
  const plotW = width - padL - padR;
  const plotH = Math.max(1, rows.length) * rowHeight;
  const height = padT + plotH + padB;

  const xAt = (val: number) => padL + (val / axisMax) * plotW;

  return (
    <div className="flex flex-col flex-1 justify-between">
      {/* Interactive Legend */}
      <div className="px-4 py-2.5 border-b border-[#1A253A] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {legend.map((item) => {
            const isHidden = hiddenKeys.has(item.key);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleKey(item.key)}
                className={`inline-flex items-center gap-1.5 text-[11px] cursor-pointer transition-opacity whitespace-nowrap ${
                  isHidden ? 'opacity-40 line-through' : 'opacity-100'
                }`}
                title="Click to toggle series"
              >
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-slate-300">{item.label}</span>
                <span className="font-mono-tabular text-slate-400">({item.total})</span>
              </button>
            );
          })}
        </div>
        {hovered && (
          <div className="text-[11px] text-slate-300 font-mono-tabular whitespace-nowrap">
            {hovered.project} · {hovered.label}:{' '}
            <span className="text-white font-semibold">{hovered.count}</span> ({hovered.pct}%)
          </div>
        )}
      </div>

      {/* SVG Stacked Horizontal Bar Chart with explicit X-axis & Y-axis */}
      <div className="px-3 py-3 overflow-x-auto flex-1 flex items-center">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[440px] h-auto"
          role="img"
          aria-label={totalLabel}
        >
          {/* Vertical X-axis gridlines & bottom ticks */}
          {ticks.map((tick) => {
            const x = xAt(tick);
            return (
              <g key={`xt-${tick}`}>
                {tick > 0 && (
                  <line
                    x1={x}
                    y1={padT}
                    x2={x}
                    y2={padT + plotH}
                    stroke="#1E2B42"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                )}
                <line
                  x1={x}
                  y1={padT + plotH}
                  x2={x}
                  y2={padT + plotH + 4}
                  stroke="#334155"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={padT + plotH + 15}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* X-axis label */}
          <text
            x={padL + plotW / 2}
            y={height - 4}
            textAnchor="middle"
            fill="#64748B"
            fontSize="9.5"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            {xAxisLabel}
          </text>

          {/* Y-axis spine */}
          <line
            x1={padL}
            y1={padT}
            x2={padL}
            y2={padT + plotH}
            stroke="#334155"
            strokeWidth="1.2"
          />
          {/* X-axis spine */}
          <line
            x1={padL}
            y1={padT + plotH}
            x2={padL + plotW}
            y2={padT + plotH}
            stroke="#334155"
            strokeWidth="1.2"
          />

          {/* Bars & Y-axis project labels */}
          {rows.map((row, idx) => {
            const visTotal = visibleRowTotals[idx];
            const rowCenterY = padT + idx * rowHeight + rowHeight / 2;
            const barY = rowCenterY - barHeight / 2;
            let cursorX = padL;

            return (
              <g key={row.project}>
                {/* Y-axis tick mark */}
                <line
                  x1={padL - 4}
                  y1={rowCenterY}
                  x2={padL}
                  y2={rowCenterY}
                  stroke="#334155"
                  strokeWidth="1"
                />
                {/* Y-axis project name */}
                <text
                  x={padL - 8}
                  y={rowCenterY + 3.5}
                  textAnchor="end"
                  fill="#CBD5E1"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {row.project}
                </text>

                {/* Stacked bar segments */}
                {row.segments.map((seg) => {
                  if (hiddenKeys.has(seg.key) || seg.count <= 0) return null;
                  const segW = (seg.count / axisMax) * plotW;
                  const segX = cursorX;
                  cursorX += segW;
                  const share = visTotal > 0 ? Math.round((seg.count / visTotal) * 100) : 0;

                  return (
                    <g
                      key={seg.key}
                      className="cursor-pointer"
                      onClick={() => onSegmentClick?.(row.project, seg.key)}
                      onMouseEnter={() =>
                        setHovered({
                          project: row.project,
                          label: seg.label,
                          count: seg.count,
                          pct: share,
                        })
                      }
                      onMouseLeave={() => setHovered(null)}
                    >
                      <rect
                        x={segX}
                        y={barY}
                        width={Math.max(1, segW)}
                        height={barHeight}
                        fill={seg.color}
                        rx={1}
                        className="transition-opacity hover:opacity-85"
                      >
                        <title>{`${row.project} · ${seg.label}: ${seg.count} (${share}%)`}</title>
                      </rect>
                      {segW >= 22 && (
                        <text
                          x={segX + segW / 2}
                          y={rowCenterY + 3.5}
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="9"
                          fontWeight="600"
                          fontFamily="JetBrains Mono, monospace"
                          className="pointer-events-none"
                        >
                          {seg.count}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Row total at end of bar */}
                <text
                  x={cursorX + 6}
                  y={rowCenterY + 3.5}
                  textAnchor="start"
                  fill="#E2E8F0"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {visTotal}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Total Summary Footer */}
      <div className="px-4 py-2.5 bg-[#0A111D] border-t border-[#24334D] flex items-center justify-between text-xs font-semibold">
        <span className="text-slate-200">{totalLabel}</span>
        <div className="flex flex-wrap items-center gap-3 font-mono-tabular">
          {legend.map((item) => {
            if (hiddenKeys.has(item.key)) return null;
            return (
              <span key={item.key} className="inline-flex items-center gap-1 text-[11px]">
                <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: item.color }} />
                <span className="text-slate-300">{item.total}</span>
              </span>
            );
          })}
          <span className="text-white pl-2 border-l border-[#24334D] min-w-[36px] text-right">
            {grandTotal}
          </span>
        </div>
      </div>
    </div>
  );
};

export const RegistrationPage: React.FC<RegistrationPageProps> = ({
  data,
  headerAction,
}) => {
  const {
    dataset,
    syncMode,
    isLoading,
    isRefreshing,
    selectedFY,
    setSelectedFY,
    handleManualRefresh,
  } = data;

  const [projectFilter, setProjectFilter] = React.useState('ALL');
  const [docStatusFilter, setDocStatusFilter] = React.useState('ALL');
  const [balanceFilter, setBalanceFilter] = React.useState('ALL');
  const [interiorReadyFilter, setInteriorReadyFilter] = React.useState('ALL');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedUnit, setSelectedUnit] = React.useState<ParsedUnitRow | null>(null);
  const [pendingBreakdownProject, setPendingBreakdownProject] = React.useState<string | null>(null);

  // Deduplicated pool of all registered rows across Completed + Inprogress
  const allRegisteredRows = React.useMemo(() => {
    if (!dataset) return [];
    const seen = new Set<string>();
    const result: ParsedUnitRow[] = [];
    const sources = [
      ...dataset.rawCompletedRows,
      ...dataset.rawInProgressRows.filter((r) =>
        Boolean(r.actualRegDate || r.colAVDate || hasValue(r.details?.actualRegDate))
      ),
    ];
    for (const row of sources) {
      const key = unitDedupeKey(row);
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(row);
    }
    return result;
  }, [dataset]);

  const effectiveFY = React.useMemo(() => {
    if (selectedFY !== 'ALL') return selectedFY;
    return dataset?.availableFinancialYears?.[0] || 'April 2026–March 2027 FY';
  }, [selectedFY, dataset]);

  const fyFilteredRows = React.useMemo(() => {
    return allRegisteredRows.filter((row) => {
      if (selectedFY !== 'ALL') {
        const regDate = parseAnyDate(row.details?.actualRegDate, row.actualRegDate ?? row.colAVDate);
        if (!regDate) return false;
        if (getFinancialYearLabel(regDate) !== selectedFY) return false;
      }
      return true;
    });
  }, [allRegisteredRows, selectedFY]);

  const projectOptions = React.useMemo(() => {
    const present = new Set(fyFilteredRows.map((r) => r.project));
    const ordered: string[] = PORTFOLIO_PROJECT_ORDER.filter((p) => present.has(p));
    for (const p of present) {
      if (!ordered.includes(p)) ordered.push(p);
    }
    return ordered;
  }, [fyFilteredRows]);

  const docStatusOptions = React.useMemo(() => {
    const s = new Set<string>();
    fyFilteredRows.forEach((r) => {
      const v = r.details?.documentStatus?.trim();
      s.add(hasValue(v) ? v! : 'Not Mentioned');
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [fyFilteredRows]);

  const balanceOptions = React.useMemo(() => {
    const s = new Set<string>();
    fyFilteredRows.forEach((r) => {
      const v = r.details?.balMode?.trim();
      s.add(hasValue(v) ? v!.toUpperCase() : 'Unspecified');
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [fyFilteredRows]);

  const filteredRows = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fyFilteredRows.filter((row) => {
      const d = row.details ?? {};
      if (projectFilter !== 'ALL' && row.project !== projectFilter) return false;
      const docStatus = hasValue(d.documentStatus) ? d.documentStatus.trim() : 'Not Mentioned';
      if (docStatusFilter !== 'ALL' && docStatus !== docStatusFilter) return false;
      const balModeVal = hasValue(d.balMode) ? d.balMode.trim().toUpperCase() : 'Unspecified';
      if (balanceFilter !== 'ALL' && balModeVal !== balanceFilter) return false;
      if (interiorReadyFilter !== 'ALL') {
        const val = (d.readyForInterior || '').trim().toUpperCase();
        if (interiorReadyFilter === 'YES' && !val.startsWith('Y')) return false;
        if (interiorReadyFilter === 'NO' && !val.startsWith('N')) return false;
        if (interiorReadyFilter === 'BLANK' && hasValue(val)) return false;
      }
      if (q) {
        const hay = `${row.project} ${row.block} ${row.unit} ${row.customerName} ${d.unitCode ?? ''} ${d.documentNumber ?? ''} ${d.documentStatus ?? ''} ${d.generalRemarks ?? ''} ${d.accountsBalRemarks ?? ''} ${d.hoFinalRemarks ?? ''} ${d.hoActualRemarks ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [fyFilteredRows, projectFilter, docStatusFilter, balanceFilter, interiorReadyFilter, searchQuery]);

  const orderedProjects = React.useMemo(() => getOrderedProjects(filteredRows), [filteredRows]);

  // Handover without registration pool
  const hoWithoutRegRows = React.useMemo(() => {
    if (!dataset) return [];
    return dataset.rawHandOverRows.filter((r) => {
      if (r.actualRegDate || r.colAVDate || hasValue(r.details?.actualRegDate)) return false;
      if (projectFilter !== 'ALL' && r.project !== projectFilter) return false;
      return true;
    });
  }, [dataset, projectFilter]);

  // Top 3 KPI Cards
  const kpis = React.useMemo(() => {
    const total = filteredRows.length;
    const completed = filteredRows.filter(isRowHandedOver).length;
    const pending = total - completed;
    const totalBalance = filteredRows.reduce((a, r) => a + r.balanceAmount, 0);
    return { total, completed, pending, totalBalance };
  }, [filteredRows]);

  // Left Table 1: Registered List by Unit Type
  const unitTypeSummary = React.useMemo(() => {
    const keys = ['Builder', 'Landlord', 'AGPA', 'Mortgage'];
    const map = new Map<
      string,
      { label: string; total: number; hoCompleted: number; hoPending: number; hoWithoutReg: number }
    >();
    keys.forEach((k) =>
      map.set(k, { label: k, total: 0, hoCompleted: 0, hoPending: 0, hoWithoutReg: 0 })
    );
    for (const r of filteredRows) {
      const k = keys.includes(r.registrationType) ? r.registrationType : 'Builder';
      const cur = map.get(k);
      if (!cur) continue;
      cur.total += 1;
      if (isRowHandedOver(r)) cur.hoCompleted += 1;
      else cur.hoPending += 1;
    }
    for (const r of hoWithoutRegRows) {
      const k = keys.includes(r.registrationType) ? r.registrationType : 'Builder';
      const cur = map.get(k);
      if (!cur) continue;
      cur.hoWithoutReg += 1;
    }
    return Array.from(map.values());
  }, [filteredRows, hoWithoutRegRows]);

  // Left Table 2: Registered List by Project
  const projectSummary = React.useMemo(() => {
    const map = new Map<
      string,
      { label: string; total: number; hoCompleted: number; hoPending: number; hoWithoutReg: number }
    >();
    orderedProjects.forEach((p) =>
      map.set(p, { label: p, total: 0, hoCompleted: 0, hoPending: 0, hoWithoutReg: 0 })
    );
    for (const r of filteredRows) {
      const cur = map.get(r.project) ?? {
        label: r.project,
        total: 0,
        hoCompleted: 0,
        hoPending: 0,
        hoWithoutReg: 0,
      };
      cur.total += 1;
      if (isRowHandedOver(r)) cur.hoCompleted += 1;
      else cur.hoPending += 1;
      map.set(r.project, cur);
    }
    for (const r of hoWithoutRegRows) {
      const cur = map.get(r.project) ?? {
        label: r.project,
        total: 0,
        hoCompleted: 0,
        hoPending: 0,
        hoWithoutReg: 0,
      };
      cur.hoWithoutReg += 1;
      map.set(r.project, cur);
    }
    return Array.from(map.values());
  }, [orderedProjects, filteredRows, hoWithoutRegRows]);

  // Right Chart 1: This Year vs Last Year (Cumulative registrations)
  const yoYPoints: DualCumulativePoint[] = React.useMemo(() => {
    const curStart = getFyStartYear(effectiveFY);
    const prevStart = curStart - 1;
    const now = new Date();
    const curMonthly = new Array(12).fill(0);
    const prevMonthly = new Array(12).fill(0);

    for (const r of allRegisteredRows) {
      if (projectFilter !== 'ALL' && r.project !== projectFilter) continue;
      const d = parseAnyDate(r.details?.actualRegDate, r.actualRegDate ?? r.colAVDate);
      if (!d) continue;
      const fyStart = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
      const idx = d.getMonth() >= 3 ? d.getMonth() - 3 : d.getMonth() + 9;
      if (fyStart === curStart) curMonthly[idx] += 1;
      else if (fyStart === prevStart) prevMonthly[idx] += 1;
    }

    let curCum = 0;
    let prevCum = 0;
    return FY_MONTH_OFFSETS.map((mo, i) => {
      const monthYear = mo.calMonth >= 3 ? curStart : curStart + 1;
      const isFuture =
        monthYear > now.getFullYear() ||
        (monthYear === now.getFullYear() && mo.calMonth > now.getMonth());
      curCum += curMonthly[i];
      prevCum += prevMonthly[i];
      return {
        label: mo.label,
        primary: isFuture ? null : curCum,
        secondary: prevCum,
      };
    });
  }, [allRegisteredRows, effectiveFY, projectFilter]);

  // Right Chart 2: Expected vs Actual Registrations (Cumulative) + Right-side metrics
  const expVsActData = React.useMemo(() => {
    const curStart = getFyStartYear(effectiveFY);
    const now = new Date();
    const expMonthly = new Array(12).fill(0);
    const actMonthly = new Array(12).fill(0);

    if (dataset) {
      for (const r of dataset.rawInProgressRows) {
        if (projectFilter !== 'ALL' && r.project !== projectFilter) continue;
        const d = parseAnyDate(r.expectedRegDateRaw, r.expectedRegDate ?? r.colSDate);
        if (!d) continue;
        if ((d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1) === curStart) {
          expMonthly[d.getMonth() >= 3 ? d.getMonth() - 3 : d.getMonth() + 9] += 1;
        }
      }
    }
    for (const r of allRegisteredRows) {
      if (projectFilter !== 'ALL' && r.project !== projectFilter) continue;
      const d = parseAnyDate(r.details?.actualRegDate, r.actualRegDate ?? r.colAVDate);
      if (!d) continue;
      if ((d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1) === curStart) {
        actMonthly[d.getMonth() >= 3 ? d.getMonth() - 3 : d.getMonth() + 9] += 1;
      }
    }

    let expCum = 0;
    let actCum = 0;
    let latestActiveExp = 0;
    let latestActiveAct = 0;
    const points: DualCumulativePoint[] = FY_MONTH_OFFSETS.map((mo, i) => {
      const monthYear = mo.calMonth >= 3 ? curStart : curStart + 1;
      const isFuture =
        monthYear > now.getFullYear() ||
        (monthYear === now.getFullYear() && mo.calMonth > now.getMonth());
      expCum += expMonthly[i];
      actCum += actMonthly[i];
      if (!isFuture) {
        latestActiveExp = expCum;
        latestActiveAct = actCum;
      }
      return {
        label: mo.label,
        primary: isFuture ? null : actCum,
        secondary: expCum,
      };
    });

    // Monthly cumulative Avg. Days to Register, Avg. Delay vs Expected & Plan vs. Actual Variance (hidden by default)
    const regDaysSum = new Array(12).fill(0);
    const regDaysCnt = new Array(12).fill(0);
    const delaySum = new Array(12).fill(0);
    const delayCnt = new Array(12).fill(0);

    for (const r of filteredRows) {
      const regD = parseAnyDate(r.details?.actualRegDate, r.actualRegDate ?? r.colAVDate);
      if (!regD) continue;
      if ((regD.getMonth() >= 3 ? regD.getFullYear() : regD.getFullYear() - 1) !== curStart) continue;
      const idx = regD.getMonth() >= 3 ? regD.getMonth() - 3 : regD.getMonth() + 9;
      const approachedD = parseAnyDate(r.details?.approachedOnDate);
      if (approachedD) {
        const diff = daysBetween(approachedD, regD);
        if (diff >= 0 && diff <= 1500) {
          regDaysSum[idx] += diff;
          regDaysCnt[idx] += 1;
        }
      }
      const expD = parseAnyDate(r.details?.expectedRegDate ?? r.expectedRegDateRaw, r.expectedRegDate ?? r.colSDate);
      if (expD) {
        const diff = daysBetween(expD, regD);
        if (diff >= -365 && diff <= 730) {
          delaySum[idx] += diff;
          delayCnt[idx] += 1;
        }
      }
    }

    let cumDaysSum = 0;
    let cumDaysCnt = 0;
    let cumDelaySum = 0;
    let cumDelayCnt = 0;
    const avgDaysSeries: (number | null)[] = [];
    const avgDelaySeries: (number | null)[] = [];
    const varianceSeries: (number | null)[] = [];

    FY_MONTH_OFFSETS.forEach((mo, i) => {
      const monthYear = mo.calMonth >= 3 ? curStart : curStart + 1;
      const isFuture =
        monthYear > now.getFullYear() ||
        (monthYear === now.getFullYear() && mo.calMonth > now.getMonth());
      cumDaysSum += regDaysSum[i];
      cumDaysCnt += regDaysCnt[i];
      cumDelaySum += delaySum[i];
      cumDelayCnt += delayCnt[i];

      if (isFuture) {
        avgDaysSeries.push(null);
        avgDelaySeries.push(null);
        varianceSeries.push(null);
      } else {
        avgDaysSeries.push(cumDaysCnt > 0 ? Math.round(cumDaysSum / cumDaysCnt) : null);
        avgDelaySeries.push(
          cumDelayCnt > 0 ? Math.round((cumDelaySum / cumDelayCnt) * 10) / 10 : null
        );
        const pt = points[i];
        varianceSeries.push(
          pt.primary !== null && pt.secondary !== null ? pt.primary - pt.secondary : null
        );
      }
    });

    const avgDaysToReg = cumDaysCnt > 0 ? Math.round(cumDaysSum / cumDaysCnt) : null;
    const avgDelayVsExp = cumDelayCnt > 0 ? Math.round((cumDelaySum / cumDelayCnt) * 10) / 10 : null;
    const variance = latestActiveAct - latestActiveExp;
    const variancePct =
      latestActiveExp > 0 ? Math.round((variance / latestActiveExp) * 100) : null;

    const extraLines: ExtraDottedLine[] = [
      {
        id: 'avgDays',
        label: 'Avg. Days to Reg.',
        color: '#7C3AED',
        axis: 'right',
        unitSuffix: 'd',
        summaryText: avgDaysToReg !== null ? `${avgDaysToReg}d` : undefined,
        values: avgDaysSeries,
        formatValue: (v) => `${Math.round(v)}d`,
        defaultHidden: true,
      },
      {
        id: 'avgDelay',
        label: 'Avg. Delay vs Exp.',
        color: '#E11D48',
        axis: 'right',
        unitSuffix: 'd',
        summaryText:
          avgDelayVsExp !== null
            ? `${avgDelayVsExp > 0 ? '+' : ''}${avgDelayVsExp}d`
            : undefined,
        values: avgDelaySeries,
        formatValue: (v) => `${v > 0 ? '+' : ''}${v}d`,
        defaultHidden: true,
      },
      {
        id: 'variance',
        label: 'Plan vs Actual Var.',
        color: '#0284C7',
        axis: 'left',
        summaryText: `${variance > 0 ? '+' : ''}${variance}${variancePct !== null ? ` (${variancePct > 0 ? '+' : ''}${variancePct}%)` : ''}`,
        values: varianceSeries,
        formatValue: (v) => `${v > 0 ? '+' : ''}${v}`,
        defaultHidden: true,
      },
    ];

    return { points, extraLines };
  }, [dataset, allRegisteredRows, filteredRows, effectiveFY, projectFilter]);

  // Row 3: NOC Summary, Stamp Duty Summary, TDS Summary by Project
  const clearanceSummaries = React.useMemo(() => {
    const map = new Map<
      string,
      {
        project: string;
        total: number;
        nocSigned: number;
        nocPending: number;
        sdPaid: number;
        sdPending: number;
        tdsPaid: number;
        tdsPending: number;
      }
    >();
    orderedProjects.forEach((p) =>
      map.set(p, {
        project: p,
        total: 0,
        nocSigned: 0,
        nocPending: 0,
        sdPaid: 0,
        sdPending: 0,
        tdsPaid: 0,
        tdsPending: 0,
      })
    );
    for (const r of filteredRows) {
      const cur = map.get(r.project) ?? {
        project: r.project,
        total: 0,
        nocSigned: 0,
        nocPending: 0,
        sdPaid: 0,
        sdPending: 0,
        tdsPaid: 0,
        tdsPending: 0,
      };
      cur.total += 1;
      if (isNocSigned(r)) cur.nocSigned += 1;
      else cur.nocPending += 1;
      if (isStampDutyPaidOrNA(r)) cur.sdPaid += 1;
      else cur.sdPending += 1;
      if (isTdsPaidOrNA(r)) cur.tdsPaid += 1;
      else cur.tdsPending += 1;
      map.set(r.project, cur);
    }
    return Array.from(map.values());
  }, [orderedProjects, filteredRows]);

  // Row 4 Left: Balance Payment — Registered Units (Horizontal Stacked Bar Chart)
  const balModeChartData = React.useMemo(() => {
    const map = new Map<
      string,
      { project: string; self: number; loan: number; both: number; unspecified: number; total: number }
    >();
    orderedProjects.forEach((p) =>
      map.set(p, { project: p, self: 0, loan: 0, both: 0, unspecified: 0, total: 0 })
    );
    let sumSelf = 0;
    let sumLoan = 0;
    let sumBoth = 0;
    let sumUnspec = 0;

    for (const r of filteredRows) {
      const cur = map.get(r.project) ?? {
        project: r.project,
        self: 0,
        loan: 0,
        both: 0,
        unspecified: 0,
        total: 0,
      };
      const k = classifyBalMode(r);
      cur[k] += 1;
      cur.total += 1;
      if (k === 'self') sumSelf += 1;
      else if (k === 'loan') sumLoan += 1;
      else if (k === 'both') sumBoth += 1;
      else sumUnspec += 1;
      map.set(r.project, cur);
    }

    const rows: HStackedRow[] = Array.from(map.values()).map((p) => ({
      project: p.project,
      total: p.total,
      segments: [
        { key: 'self', label: 'SELF', color: '#0EA5E9', count: p.self },
        { key: 'loan', label: 'LOAN', color: '#10B981', count: p.loan },
        { key: 'both', label: 'SELF & LOAN', color: '#6366F1', count: p.both },
        ...(sumUnspec > 0
          ? [{ key: 'unspecified', label: 'Unspecified', color: '#64748B', count: p.unspecified }]
          : []),
      ],
    }));

    const legend = [
      { key: 'self', label: 'SELF', color: '#0EA5E9', total: sumSelf },
      { key: 'loan', label: 'LOAN', color: '#10B981', total: sumLoan },
      { key: 'both', label: 'SELF & LOAN', color: '#6366F1', total: sumBoth },
      ...(sumUnspec > 0
        ? [{ key: 'unspecified', label: 'Unspecified', color: '#64748B', total: sumUnspec }]
        : []),
    ];
    return { rows, legend };
  }, [orderedProjects, filteredRows]);

  // Row 4 Right: Balance Payment Pending (Aging since Registration)
  const balPendingAging = React.useMemo(() => {
    const today = new Date();
    const map = new Map<
      string,
      {
        project: string;
        within7: number;
        d8to14: number;
        gt14: number;
        total: number;
        rows: (ParsedUnitRow & { daysSinceReg: number })[];
      }
    >();
    orderedProjects.forEach((p) =>
      map.set(p, { project: p, within7: 0, d8to14: 0, gt14: 0, total: 0, rows: [] })
    );

    for (const r of filteredRows) {
      if (!isBalancePendingRow(r)) continue;
      const cur = map.get(r.project) ?? {
        project: r.project,
        within7: 0,
        d8to14: 0,
        gt14: 0,
        total: 0,
        rows: [],
      };
      const regD = parseAnyDate(r.details?.actualRegDate, r.actualRegDate ?? r.colAVDate);
      const diff = regD ? Math.max(0, daysBetween(regD, today)) : 0;
      if (diff <= 7) cur.within7 += 1;
      else if (diff <= 14) cur.d8to14 += 1;
      else cur.gt14 += 1;
      cur.total += 1;
      cur.rows.push({ ...r, daysSinceReg: diff });
      map.set(r.project, cur);
    }
    return Array.from(map.values());
  }, [orderedProjects, filteredRows]);

  const selectedPendingBreakdown = React.useMemo(() => {
    if (!pendingBreakdownProject) return null;
    const entry = balPendingAging.find((e) => e.project === pendingBreakdownProject);
    if (!entry) return null;
    const totalSaleDeed = entry.rows.reduce(
      (a, r) => a + parseRupeeString(r.details?.saleDeedValue),
      0
    );
    const totalBalanceAmt = entry.rows.reduce((a, r) => a + r.finalBalance, 0);
    const totalAccountsBal = entry.rows.reduce(
      (a, r) => a + parseRupeeString(r.details?.accountsBalPayment),
      0
    );
    const totalModPending = entry.rows.reduce((a, r) => a + r.modificationBalance, 0);
    const sortedRows = [...entry.rows].sort((a, b) => b.daysSinceReg - a.daysSinceReg);
    return {
      ...entry,
      totalSaleDeed,
      totalBalanceAmt,
      totalAccountsBal,
      totalModPending,
      sortedRows,
    };
  }, [pendingBreakdownProject, balPendingAging]);

  // Row 5: Full-Width Matrix Table (Registered Unit List | Handed Over List | Pending Hand Over List)
  const wideMatrix = React.useMemo(() => {
    const map = new Map<
      string,
      {
        project: string;
        totalReg: number;
        stampDutyPaid: number;
        regBalance: number;
        hoCount: number;
        hoBalance: number;
        pendTotal: number;
        pendNotReadyCount: number;
        pendNotReadyBal: number;
        pendReadyCount: number;
        pendReadyBal: number;
      }
    >();
    orderedProjects.forEach((p) =>
      map.set(p, {
        project: p,
        totalReg: 0,
        stampDutyPaid: 0,
        regBalance: 0,
        hoCount: 0,
        hoBalance: 0,
        pendTotal: 0,
        pendNotReadyCount: 0,
        pendNotReadyBal: 0,
        pendReadyCount: 0,
        pendReadyBal: 0,
      })
    );

    for (const r of filteredRows) {
      const cur = map.get(r.project) ?? {
        project: r.project,
        totalReg: 0,
        stampDutyPaid: 0,
        regBalance: 0,
        hoCount: 0,
        hoBalance: 0,
        pendTotal: 0,
        pendNotReadyCount: 0,
        pendNotReadyBal: 0,
        pendReadyCount: 0,
        pendReadyBal: 0,
      };
      cur.totalReg += 1;
      if (isStampDutyPaidOrNA(r)) cur.stampDutyPaid += 1;
      cur.regBalance += r.balanceAmount;

      if (isRowHandedOver(r)) {
        cur.hoCount += 1;
        cur.hoBalance += r.balanceAmount;
      } else {
        cur.pendTotal += 1;
        if (r.isUnitReady) {
          cur.pendReadyCount += 1;
          cur.pendReadyBal += r.balanceAmount;
        } else {
          cur.pendNotReadyCount += 1;
          cur.pendNotReadyBal += r.balanceAmount;
        }
      }
      map.set(r.project, cur);
    }
    return Array.from(map.values());
  }, [orderedProjects, filteredRows]);

  const wideTotals = React.useMemo(() => {
    return wideMatrix.reduce(
      (acc, r) => ({
        totalReg: acc.totalReg + r.totalReg,
        stampDutyPaid: acc.stampDutyPaid + r.stampDutyPaid,
        regBalance: acc.regBalance + r.regBalance,
        hoCount: acc.hoCount + r.hoCount,
        hoBalance: acc.hoBalance + r.hoBalance,
        pendTotal: acc.pendTotal + r.pendTotal,
        pendNotReadyCount: acc.pendNotReadyCount + r.pendNotReadyCount,
        pendNotReadyBal: acc.pendNotReadyBal + r.pendNotReadyBal,
        pendReadyCount: acc.pendReadyCount + r.pendReadyCount,
        pendReadyBal: acc.pendReadyBal + r.pendReadyBal,
      }),
      {
        totalReg: 0,
        stampDutyPaid: 0,
        regBalance: 0,
        hoCount: 0,
        hoBalance: 0,
        pendTotal: 0,
        pendNotReadyCount: 0,
        pendNotReadyBal: 0,
        pendReadyCount: 0,
        pendReadyBal: 0,
      }
    );
  }, [wideMatrix]);

  // Row 6 Left: Documentation Status of Registered Units (Horizontal Stacked Bar Chart)
  const docStatusChartData = React.useMemo(() => {
    const map = new Map<
      string,
      { project: string; notMentioned: number; banker: number; omsree: number; client: number; total: number }
    >();
    orderedProjects.forEach((p) =>
      map.set(p, { project: p, notMentioned: 0, banker: 0, omsree: 0, client: 0, total: 0 })
    );
    let sumNM = 0;
    let sumBanker = 0;
    let sumOmSree = 0;
    let sumClient = 0;

    for (const r of filteredRows) {
      const cur = map.get(r.project) ?? {
        project: r.project,
        notMentioned: 0,
        banker: 0,
        omsree: 0,
        client: 0,
        total: 0,
      };
      const k = classifyDocStatus(r);
      cur[k] += 1;
      cur.total += 1;
      if (k === 'notMentioned') sumNM += 1;
      else if (k === 'banker') sumBanker += 1;
      else if (k === 'omsree') sumOmSree += 1;
      else sumClient += 1;
      map.set(r.project, cur);
    }

    const rows: HStackedRow[] = Array.from(map.values()).map((p) => ({
      project: p.project,
      total: p.total,
      segments: [
        { key: 'notMentioned', label: 'Not Mentioned', color: '#64748B', count: p.notMentioned },
        { key: 'banker', label: 'With Banker', color: '#F59E0B', count: p.banker },
        { key: 'omsree', label: 'With Om Sree', color: '#0EA5E9', count: p.omsree },
        { key: 'client', label: 'With Client', color: '#10B981', count: p.client },
      ],
    }));

    const legend = [
      { key: 'notMentioned', label: 'Not Mentioned', color: '#64748B', total: sumNM },
      { key: 'banker', label: 'With (Banker)', color: '#F59E0B', total: sumBanker },
      { key: 'omsree', label: 'With (Om Sree)', color: '#0EA5E9', total: sumOmSree },
      { key: 'client', label: 'With (Client)', color: '#10B981', total: sumClient },
    ];
    return { rows, legend };
  }, [orderedProjects, filteredRows]);

  // Row 6 Right: Custodian of Sale Deed Letter (from Bank) Received & Saved
  const custodianMatrix = React.useMemo(() => {
    const map = new Map<
      string,
      {
        project: string;
        total: number;
        done: number;
        notDoneOmSree: number;
        notDoneBanker: number;
        notInitiated: number;
      }
    >();
    orderedProjects.forEach((p) =>
      map.set(p, {
        project: p,
        total: 0,
        done: 0,
        notDoneOmSree: 0,
        notDoneBanker: 0,
        notInitiated: 0,
      })
    );
    for (const r of filteredRows) {
      const cur = map.get(r.project) ?? {
        project: r.project,
        total: 0,
        done: 0,
        notDoneOmSree: 0,
        notDoneBanker: 0,
        notInitiated: 0,
      };
      cur.total += 1;
      if (hasCustodianLetter(r)) {
        cur.done += 1;
      } else {
        const ds = classifyDocStatus(r);
        if (ds === 'omsree') cur.notDoneOmSree += 1;
        else if (ds === 'banker') cur.notDoneBanker += 1;
        else cur.notInitiated += 1;
      }
      map.set(r.project, cur);
    }
    return Array.from(map.values());
  }, [orderedProjects, filteredRows]);

  const handleExportCsv = () => {
    exportRowsToCsv(
      `registration-deep-dive-${selectedFY.replace(/\s+/g, '-')}.csv`,
      [
        'Project',
        'Unit Code',
        'Unit',
        'Customer',
        'Reg. Date',
        'DOCUMENT NUMBER',
        'DOCUMENT STATUS',
        'GENERAL REMARKS',
        'Custodian Letter Date',
        'Balance Mode',
        'Balance Status',
        'Balance Payment',
        'Balance Payment Remarks',
        'Intital Check Date',
        'HO Document Preparation Date',
        'Validation Date (Suresh)',
        'Final Approval Date (Sudha)',
        'Final Remarks',
        'READY FOR INTERIOR/HANDOVER ? (Y/N)',
        'IOHO Date',
        'Hand Over Tentative Date',
        'Hand Over Planned Date',
        'Hand Over Planned Time',
        'DOCUMENT AND PD HANDOVER Date',
        'Interior Hand Over Date',
        'Interior Hand Over Time',
        'Handing Over Date',
        'Handing Over Time',
        'Remarks',
      ],
      filteredRows.map((r) => {
        const d = r.details ?? {};
        return [
          r.project,
          d.unitCode || r.block,
          r.unit,
          r.customerName,
          d.actualRegDate || r.actualRegDateRaw || '',
          d.documentNumber || '',
          d.documentStatus || '',
          d.generalRemarks || '',
          d.custodianLetterDate || '',
          d.balMode || '',
          d.balStatus || '',
          d.accountsBalPayment || '',
          d.accountsBalRemarks || '',
          d.initialCheckDate || '',
          d.hoDocPrepDate || '',
          d.hoValidationDate || '',
          d.hoFinalApprovalDate || '',
          d.hoFinalRemarks || '',
          d.readyForInterior || '',
          d.iohoDate || '',
          d.hoTentativeDate || '',
          d.hoPlannedDate || '',
          d.hoPlannedTime || '',
          d.docPdHandoverDate || '',
          d.interiorHoDate || '',
          d.interiorHoTime || '',
          d.hoActualDate || r.hoDateRaw || '',
          d.hoActualTime || '',
          d.hoActualRemarks || '',
        ];
      })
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

  const curFyStart = getFyStartYear(effectiveFY);
  const stampDutyReconciled = wideTotals.totalReg === wideTotals.stampDutyPaid;

  return (
    <div className="space-y-4">
      <PageToolbar
        title="Registration"
        subtitle={`Registered units, YoY & plan vs actual variance, clearances, balance aging & custodian letter status · ${filteredRows.length.toLocaleString()} units`}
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
          value={docStatusFilter}
          onChange={(e) => setDocStatusFilter(e.target.value)}
          aria-label="Filter by document status"
          className="px-2.5 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">All Doc Statuses</option>
          {docStatusOptions.map((s) => (
            <option key={s} value={s} className="bg-[#0D1524]">{s}</option>
          ))}
        </select>

        <select
          value={balanceFilter}
          onChange={(e) => setBalanceFilter(e.target.value)}
          aria-label="Filter by balance mode"
          className="px-2.5 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">All Balance Modes</option>
          {balanceOptions.map((s) => (
            <option key={s} value={s} className="bg-[#0D1524]">{s}</option>
          ))}
        </select>

        <select
          value={interiorReadyFilter}
          onChange={(e) => setInteriorReadyFilter(e.target.value)}
          aria-label="Filter by ready for interior/handover"
          className="px-2.5 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">Ready Int/HO: All</option>
          <option value="YES" className="bg-[#0D1524]">Yes</option>
          <option value="NO" className="bg-[#0D1524]">No</option>
          <option value="BLANK" className="bg-[#0D1524]">Blank</option>
        </select>

        <div className="relative flex-1 min-w-[180px] sm:max-w-xs ml-auto">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search doc no., unit, customer, remarks..."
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

      {/* Top 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Registered Units</div>
          <div className="mt-1 text-3xl font-semibold text-white font-mono-tabular">
            {kpis.total.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Total Balance: {formatCrores(kpis.totalBalance)}
          </div>
        </div>
        <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Handover Completed</div>
          <div className="mt-1 text-3xl font-semibold text-emerald-400 font-mono-tabular">
            {kpis.completed.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {kpis.total > 0 ? Math.round((kpis.completed / kpis.total) * 100) : 0}% of registered units
          </div>
        </div>
        <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Handover Pending</div>
          <div className="mt-1 text-3xl font-semibold text-amber-300 font-mono-tabular">
            {kpis.pending.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {kpis.total > 0 ? Math.round((kpis.pending / kpis.total) * 100) : 0}% awaiting handover
          </div>
        </div>
      </div>

      {/* Section 1A: Registered List by Unit Type | This Year vs Last Year */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <section className="xl:col-span-5 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#1A253A]">
            <h2 className="text-sm font-semibold text-white">Registered List by Unit Type</h2>
            <p className="text-[11px] text-slate-400">
              Handover completion vs handover without registration
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-semibold text-slate-200">
                  <th rowSpan={2} className="py-2 px-3 border-r border-[#162033]">Unit Type</th>
                  <th colSpan={3} className="py-1.5 px-2 text-center border-r border-[#162033]">
                    Registered
                  </th>
                  <th rowSpan={2} className="py-2 px-2.5 text-right text-rose-300">
                    Handover w/o Reg.
                  </th>
                </tr>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-400">
                  <th className="py-1 px-2 text-right">Total</th>
                  <th className="py-1 px-2 text-right">Completed</th>
                  <th className="py-1 px-2 text-right border-r border-[#162033]">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] font-mono-tabular">
                {unitTypeSummary.map((r) => (
                  <tr key={r.label} className="hover:bg-[#131E33]/60">
                    <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap">
                      {r.label}
                    </td>
                    <td className="py-2 px-2 text-right text-white font-semibold">{r.total}</td>
                    <td className="py-2 px-2 text-right text-emerald-400">{r.hoCompleted}</td>
                    <td className="py-2 px-2 text-right text-amber-300 border-r border-[#162033]">
                      {r.hoPending}
                    </td>
                    <td className="py-2 px-2.5 text-right text-rose-300">{r.hoWithoutReg}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                  <td className="py-2 px-3 font-sans border-r border-[#162033]">Total</td>
                  <td className="py-2 px-2 text-right">
                    {unitTypeSummary.reduce((a, r) => a + r.total, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-emerald-400">
                    {unitTypeSummary.reduce((a, r) => a + r.hoCompleted, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-amber-300 border-r border-[#162033]">
                    {unitTypeSummary.reduce((a, r) => a + r.hoPending, 0)}
                  </td>
                  <td className="py-2 px-2.5 text-right text-rose-300">
                    {unitTypeSummary.reduce((a, r) => a + r.hoWithoutReg, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <div className="xl:col-span-7 flex flex-col">
          <CumulativeLineChart
            title="This Year vs Last Year"
            subtitle={`Cumulative registrations by month (FY ${curFyStart}–${String(curFyStart + 1).slice(-2)} vs FY ${curFyStart - 1}–${String(curFyStart).slice(-2)})`}
            primaryLabel={`FY ${curFyStart}–${String(curFyStart + 1).slice(-2)}`}
            secondaryLabel={`FY ${curFyStart - 1}–${String(curFyStart).slice(-2)}`}
            primaryColor="#60A5FA"
            secondaryColor="#94A3B8"
            points={yoYPoints}
            height={260}
          />
        </div>
      </div>

      {/* Section 1B: Registered List by Project | Expected vs Actual Registrations (equal row height) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <section className="xl:col-span-5 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#1A253A]">
            <h2 className="text-sm font-semibold text-white">Registered List by Project</h2>
            <p className="text-[11px] text-slate-400">Project-wise registration &amp; handover status</p>
          </div>
          <div className="overflow-x-auto flex-1 flex flex-col">
            <table className="w-full h-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-semibold text-slate-200">
                  <th rowSpan={2} className="py-2 px-3 border-r border-[#162033]">Project</th>
                  <th colSpan={3} className="py-1.5 px-2 text-center border-r border-[#162033]">
                    Registered
                  </th>
                  <th rowSpan={2} className="py-2 px-2.5 text-right text-rose-300">
                    Handover w/o Reg.
                  </th>
                </tr>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-400">
                  <th className="py-1 px-2 text-right">Total</th>
                  <th className="py-1 px-2 text-right">Completed</th>
                  <th className="py-1 px-2 text-right border-r border-[#162033]">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] font-mono-tabular">
                {projectSummary.map((r) => (
                  <tr key={r.label} className="hover:bg-[#131E33]/60">
                    <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap">
                      {r.label}
                    </td>
                    <td className="py-2 px-2 text-right text-white font-semibold">{r.total}</td>
                    <td className="py-2 px-2 text-right text-emerald-400">{r.hoCompleted}</td>
                    <td className="py-2 px-2 text-right text-amber-300 border-r border-[#162033]">
                      {r.hoPending}
                    </td>
                    <td className="py-2 px-2.5 text-right text-rose-300">{r.hoWithoutReg}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                  <td className="py-2 px-3 font-sans border-r border-[#162033]">Total</td>
                  <td className="py-2 px-2 text-right">
                    {projectSummary.reduce((a, r) => a + r.total, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-emerald-400">
                    {projectSummary.reduce((a, r) => a + r.hoCompleted, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-amber-300 border-r border-[#162033]">
                    {projectSummary.reduce((a, r) => a + r.hoPending, 0)}
                  </td>
                  <td className="py-2 px-2.5 text-right text-rose-300">
                    {projectSummary.reduce((a, r) => a + r.hoWithoutReg, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <div className="xl:col-span-7 flex flex-col">
          <CumulativeLineChart
            title="Expected vs Actual Registrations"
            subtitle={`Cumulative monthly curve for FY ${curFyStart}–${String(curFyStart + 1).slice(-2)} · Click legend items to show Avg. Days, Delay or Variance`}
            primaryLabel="Actual Reg."
            secondaryLabel="Expected Reg."
            primaryColor="#10B981"
            secondaryColor="#F59E0B"
            points={expVsActData.points}
            extraLines={expVsActData.extraLines}
            height={260}
          />
        </div>
      </div>

      {/* Section 2: Three Summary Tables (NOC Summary | Stamp Duty Summary | TDS Summary) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* NOC Summary */}
        <section className="bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1A253A]">
            <h2 className="text-sm font-semibold text-white">NOC Summary</h2>
            <p className="text-[11px] text-slate-400">Provisional NOC &amp; Final Deed signed (Col AP)</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-medium text-slate-300">
                  <th className="py-2 px-3">Projects</th>
                  <th className="py-2 px-2 text-right">Signed</th>
                  <th className="py-2 px-2 text-right">Pending</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] font-mono-tabular">
                {clearanceSummaries.map((p) => (
                  <tr key={p.project} className="hover:bg-[#131E33]/60">
                    <td className="py-1.5 px-3 font-sans font-semibold text-white whitespace-nowrap">{p.project}</td>
                    <td className="py-1.5 px-2 text-right text-emerald-400">{p.nocSigned || 0}</td>
                    <td className="py-1.5 px-2 text-right text-amber-300">{p.nocPending || 0}</td>
                    <td className="py-1.5 px-3 text-right text-white font-semibold">{p.total}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                  <td className="py-2 px-3 font-sans">Total</td>
                  <td className="py-2 px-2 text-right text-emerald-400">
                    {clearanceSummaries.reduce((a, r) => a + r.nocSigned, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-amber-300">
                    {clearanceSummaries.reduce((a, r) => a + r.nocPending, 0)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {clearanceSummaries.reduce((a, r) => a + r.total, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Stamp Duty Summary */}
        <section className="bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1A253A]">
            <h2 className="text-sm font-semibold text-white">Stamp Duty Summary</h2>
            <p className="text-[11px] text-slate-400">Stamp duty status &amp; paid date (Col AQ / AR)</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-medium text-slate-300">
                  <th className="py-2 px-3">Projects</th>
                  <th className="py-2 px-2 text-right">Paid / NA</th>
                  <th className="py-2 px-2 text-right">Pending</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] font-mono-tabular">
                {clearanceSummaries.map((p) => (
                  <tr key={p.project} className="hover:bg-[#131E33]/60">
                    <td className="py-1.5 px-3 font-sans font-semibold text-white whitespace-nowrap">{p.project}</td>
                    <td className="py-1.5 px-2 text-right text-emerald-400">{p.sdPaid || 0}</td>
                    <td className="py-1.5 px-2 text-right text-amber-300">{p.sdPending || 0}</td>
                    <td className="py-1.5 px-3 text-right text-white font-semibold">{p.total}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                  <td className="py-2 px-3 font-sans">Total</td>
                  <td className="py-2 px-2 text-right text-emerald-400">
                    {clearanceSummaries.reduce((a, r) => a + r.sdPaid, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-amber-300">
                    {clearanceSummaries.reduce((a, r) => a + r.sdPending, 0)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {clearanceSummaries.reduce((a, r) => a + r.total, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* TDS Summary */}
        <section className="bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1A253A]">
            <h2 className="text-sm font-semibold text-white">TDS Summary</h2>
            <p className="text-[11px] text-slate-400">TDS clearance status (Col AT)</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-medium text-slate-300">
                  <th className="py-2 px-3">Projects</th>
                  <th className="py-2 px-2 text-right">Paid / NA</th>
                  <th className="py-2 px-2 text-right">Pending</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] font-mono-tabular">
                {clearanceSummaries.map((p) => (
                  <tr key={p.project} className="hover:bg-[#131E33]/60">
                    <td className="py-1.5 px-3 font-sans font-semibold text-white whitespace-nowrap">{p.project}</td>
                    <td className="py-1.5 px-2 text-right text-emerald-400">{p.tdsPaid || 0}</td>
                    <td className="py-1.5 px-2 text-right text-amber-300">{p.tdsPending || 0}</td>
                    <td className="py-1.5 px-3 text-right text-white font-semibold">{p.total}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                  <td className="py-2 px-3 font-sans">Total</td>
                  <td className="py-2 px-2 text-right text-emerald-400">
                    {clearanceSummaries.reduce((a, r) => a + r.tdsPaid, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-amber-300">
                    {clearanceSummaries.reduce((a, r) => a + r.tdsPending, 0)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {clearanceSummaries.reduce((a, r) => a + r.total, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      {/* Section 3: Balance Payment — Registered Units (Horizontal Stacked Chart) | Balance Payment Pending (Aging) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-[#1A253A]">
            <h2 className="text-sm font-semibold text-white">
              Balance Payment — Registered Units
            </h2>
            <p className="text-[11px] text-slate-400">
              Registered unit breakup balance payment-wise (Col AE: Self, Loan, Self &amp; Loan)
            </p>
          </div>
          <HorizontalStackedBars
            rows={balModeChartData.rows}
            legend={balModeChartData.legend}
            totalLabel="Total Registered"
            xAxisLabel="Registered Units"
            onSegmentClick={(project, segKey) => {
              setProjectFilter(project);
              setBalanceFilter(
                segKey === 'self'
                  ? 'SELF'
                  : segKey === 'loan'
                    ? 'LOAN'
                    : segKey === 'both'
                      ? 'SELF & LOAN'
                      : 'Unspecified'
              );
            }}
          />
        </section>

        <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-[#1A253A]">
            <h2 className="text-sm font-semibold text-white">Balance Payment Pending</h2>
            <p className="text-[11px] text-slate-400">
              Aging since registration date · Click any project row for cost-element breakdown
            </p>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-semibold text-slate-200">
                  <th rowSpan={2} className="py-2 px-3 border-r border-[#162033]">Project</th>
                  <th colSpan={3} className="py-1.5 px-2 text-center text-rose-300 border-r border-[#162033]">
                    Days Since Registration
                  </th>
                  <th rowSpan={2} className="py-2 px-3 text-right">Total</th>
                </tr>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-400">
                  <th className="py-1 px-2 text-right">Within 7 Days</th>
                  <th className="py-1 px-2 text-right">8–14 Days</th>
                  <th className="py-1 px-2 text-right border-r border-[#162033]">&gt; 14 Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] font-mono-tabular">
                {balPendingAging.map((p) => (
                  <tr
                    key={p.project}
                    onClick={() => p.total > 0 && setPendingBreakdownProject(p.project)}
                    className={`transition-colors ${
                      p.total > 0
                        ? 'hover:bg-[#131E33]/75 cursor-pointer'
                        : 'opacity-70'
                    }`}
                  >
                    <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap">
                      {p.project}
                    </td>
                    <td className="py-2 px-2 text-right text-sky-400">{p.within7 || 0}</td>
                    <td className="py-2 px-2 text-right text-amber-300">{p.d8to14 || 0}</td>
                    <td className="py-2 px-2 text-right text-rose-400 border-r border-[#162033]">
                      {p.gt14 || 0}
                    </td>
                    <td className="py-2 px-3 text-right text-white font-semibold">{p.total}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                  <td className="py-2 px-3 font-sans border-r border-[#162033]">Total</td>
                  <td className="py-2 px-2 text-right text-sky-400">
                    {balPendingAging.reduce((a, r) => a + r.within7, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-amber-300">
                    {balPendingAging.reduce((a, r) => a + r.d8to14, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-rose-400 border-r border-[#162033]">
                    {balPendingAging.reduce((a, r) => a + r.gt14, 0)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {balPendingAging.reduce((a, r) => a + r.total, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      {/* Section 4: Full-Width Matrix Table (Registered Unit List | Handed Over List | Pending Hand Over List) */}
      <section className="bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#1A253A]">
          <h2 className="text-base font-semibold text-white">
            Registered Unit List, Handed Over &amp; Pending Hand Over Matrix
          </h2>
          <p className="text-xs text-slate-400">
            Reconciles registered units, Stamp Duty Paid/NA, handover completion %, and pending handover readiness with balance
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[980px] text-xs">
            <thead>
              <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-semibold text-slate-200">
                <th colSpan={4} className="py-2 px-3 text-center border-r border-[#24334D]">
                  Registered Unit List
                </th>
                <th colSpan={3} className="py-2 px-3 text-center border-r border-[#24334D]">
                  Handed Over List
                </th>
                <th colSpan={5} className="py-2 px-3 text-center">
                  Pending Hand Over List
                </th>
              </tr>
              <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-300">
                <th rowSpan={2} className="py-1.5 px-3 border-r border-[#162033]">Projects</th>
                <th rowSpan={2} className="py-1.5 px-2 text-right">Total Registered</th>
                <th rowSpan={2} className="py-1.5 px-2 text-right">Stamp Duty (Paid/NA)</th>
                <th rowSpan={2} className="py-1.5 px-2.5 text-right border-r border-[#24334D]">Balance</th>
                <th rowSpan={2} className="py-1.5 px-2 text-right">Count</th>
                <th rowSpan={2} className="py-1.5 px-2 text-right">% of Reg. Units</th>
                <th rowSpan={2} className="py-1.5 px-2.5 text-right border-r border-[#24334D]">Balance</th>
                <th rowSpan={2} className="py-1.5 px-2 text-right border-r border-[#162033]">
                  Pending HO Total
                </th>
                <th colSpan={2} className="py-1 px-2 text-center border-r border-[#162033]">
                  Unit Not Ready
                </th>
                <th colSpan={2} className="py-1 px-2 text-center">
                  Unit Ready for HandOver
                </th>
              </tr>
              <tr className="bg-[#0A111D] border-b border-[#24334D] text-[10px] font-medium text-slate-400">
                <th className="py-1 px-2 text-right">Count</th>
                <th className="py-1 px-2.5 text-right border-r border-[#162033]">Balance</th>
                <th className="py-1 px-2 text-right">Count</th>
                <th className="py-1 px-2.5 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#162033] font-mono-tabular">
              {wideMatrix.map((p) => {
                const hoPct = p.totalReg > 0 ? ((p.hoCount / p.totalReg) * 100).toFixed(2) : '0.00';
                return (
                  <tr key={p.project} className="hover:bg-[#131E33]/60">
                    <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap">
                      {p.project}
                    </td>
                    <td className="py-2 px-2 text-right text-white font-semibold">{p.totalReg}</td>
                    <td className="py-2 px-2 text-right text-emerald-400">{p.stampDutyPaid}</td>
                    <td className="py-2 px-2.5 text-right text-slate-300 border-r border-[#24334D] whitespace-nowrap">
                      {formatCrores(p.regBalance)}
                    </td>
                    <td className="py-2 px-2 text-right text-sky-400">{p.hoCount}</td>
                    <td className="py-2 px-2 text-right text-slate-400 whitespace-nowrap">{hoPct}%</td>
                    <td className="py-2 px-2.5 text-right text-slate-300 border-r border-[#24334D] whitespace-nowrap">
                      {formatCrores(p.hoBalance)}
                    </td>
                    <td className="py-2 px-2 text-right text-amber-300 font-semibold border-r border-[#162033]">
                      {p.pendTotal}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-300">{p.pendNotReadyCount}</td>
                    <td className="py-2 px-2.5 text-right text-slate-400 border-r border-[#162033] whitespace-nowrap">
                      {formatCrores(p.pendNotReadyBal)}
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-400">{p.pendReadyCount}</td>
                    <td className="py-2 px-2.5 text-right text-slate-300 whitespace-nowrap">
                      {formatCrores(p.pendReadyBal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                <td className="py-2.5 px-3 font-sans border-r border-[#162033]">Total</td>
                <td className="py-2.5 px-2 text-right">{wideTotals.totalReg}</td>
                <td className="py-2.5 px-2 text-right text-emerald-400">{wideTotals.stampDutyPaid}</td>
                <td className="py-2.5 px-2.5 text-right border-r border-[#24334D] whitespace-nowrap">
                  {formatCrores(wideTotals.regBalance)}
                </td>
                <td className="py-2.5 px-2 text-right text-sky-400">{wideTotals.hoCount}</td>
                <td className="py-2.5 px-2 text-right text-slate-300 whitespace-nowrap">
                  {wideTotals.totalReg > 0
                    ? ((wideTotals.hoCount / wideTotals.totalReg) * 100).toFixed(2)
                    : '0.00'}
                  %
                </td>
                <td className="py-2.5 px-2.5 text-right border-r border-[#24334D] whitespace-nowrap">
                  {formatCrores(wideTotals.hoBalance)}
                </td>
                <td className="py-2.5 px-2 text-right text-amber-300 border-r border-[#162033]">
                  {wideTotals.pendTotal}
                </td>
                <td className="py-2.5 px-2 text-right">{wideTotals.pendNotReadyCount}</td>
                <td className="py-2.5 px-2.5 text-right border-r border-[#162033] whitespace-nowrap">
                  {formatCrores(wideTotals.pendNotReadyBal)}
                </td>
                <td className="py-2.5 px-2 text-right text-emerald-400">{wideTotals.pendReadyCount}</td>
                <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                  {formatCrores(wideTotals.pendReadyBal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="px-5 py-2.5 bg-[#0A111D] border-t border-[#1A253A] flex flex-wrap items-center gap-3 text-[11px]">
          <span className="text-slate-400">Stamp Duty Match Check:</span>
          <span
            className={`font-semibold font-mono-tabular ${
              stampDutyReconciled ? 'text-emerald-400' : 'text-amber-300'
            }`}
          >
            {stampDutyReconciled
              ? `TRUE · Matched (${wideTotals.stampDutyPaid}/${wideTotals.totalReg})`
              : `FALSE · ${wideTotals.totalReg - wideTotals.stampDutyPaid} pending (${wideTotals.stampDutyPaid}/${wideTotals.totalReg} Paid/NA)`}
          </span>
        </div>
      </section>

      {/* Section 5: Documentation Status (Horizontal Graph) | Custodian of Sale Deed Letter Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-[#1A253A]">
            <h2 className="text-sm font-semibold text-white">
              Documentation Status of Registered Units
            </h2>
            <p className="text-[11px] text-slate-400">
              Custody distribution in unit numbers (Col AX) · Totals reconcile to registered units
            </p>
          </div>
          <HorizontalStackedBars
            rows={docStatusChartData.rows}
            legend={docStatusChartData.legend}
            totalLabel="Total Registered"
            xAxisLabel="Registered Units"
            onSegmentClick={(project, segKey) => {
              setProjectFilter(project);
              setDocStatusFilter(
                segKey === 'notMentioned'
                  ? 'Not Mentioned'
                  : segKey === 'banker'
                    ? 'WITH (BANKER)'
                    : segKey === 'omsree'
                      ? 'WITH (OM SREE)'
                      : 'WITH (CLIENT)'
              );
            }}
          />
        </section>

        <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-[#1A253A]">
            <h2 className="text-sm font-semibold text-white">
              Custodian of Sale Deed Letter (from Bank) Received &amp; Saved
            </h2>
            <p className="text-[11px] text-slate-400">
              Done (Col AZ date saved) vs Not Done (With Om Sree / With Banker) &amp; Not Mentioned / Not Initiated
            </p>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-semibold text-slate-200">
                  <th rowSpan={2} className="py-2 px-3 border-r border-[#162033]">Projects</th>
                  <th rowSpan={2} className="py-2 px-2 text-right border-r border-[#162033]">
                    Total Registered
                  </th>
                  <th rowSpan={2} className="py-2 px-2 text-right text-emerald-400 border-r border-[#162033]">
                    Done
                  </th>
                  <th colSpan={2} className="py-1.5 px-2 text-center text-rose-300 border-r border-[#162033]">
                    Not Done
                  </th>
                  <th rowSpan={2} className="py-2 px-2.5 text-right text-slate-300">
                    Not Mentioned / Not Initiated
                  </th>
                </tr>
                <tr className="bg-[#0A111D] border-b border-[#24334D] text-[10px] font-medium text-slate-400">
                  <th className="py-1 px-2 text-right">With Om Sree</th>
                  <th className="py-1 px-2 text-right border-r border-[#162033]">With Banker</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] font-mono-tabular">
                {custodianMatrix.map((p) => (
                  <tr key={p.project} className="hover:bg-[#131E33]/60">
                    <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap">
                      {p.project}
                    </td>
                    <td className="py-2 px-2 text-right text-white font-semibold border-r border-[#162033]">
                      {p.total}
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-400 border-r border-[#162033]">
                      {p.done}
                    </td>
                    <td className="py-2 px-2 text-right text-sky-400">{p.notDoneOmSree}</td>
                    <td className="py-2 px-2 text-right text-amber-300 border-r border-[#162033]">
                      {p.notDoneBanker}
                    </td>
                    <td className="py-2 px-2.5 text-right text-slate-400">{p.notInitiated}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                  <td className="py-2 px-3 font-sans border-r border-[#162033]">Total</td>
                  <td className="py-2 px-2 text-right border-r border-[#162033]">
                    {custodianMatrix.reduce((a, r) => a + r.total, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-emerald-400 border-r border-[#162033]">
                    {custodianMatrix.reduce((a, r) => a + r.done, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-sky-400">
                    {custodianMatrix.reduce((a, r) => a + r.notDoneOmSree, 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-amber-300 border-r border-[#162033]">
                    {custodianMatrix.reduce((a, r) => a + r.notDoneBanker, 0)}
                  </td>
                  <td className="py-2 px-2.5 text-right text-slate-300">
                    {custodianMatrix.reduce((a, r) => a + r.notInitiated, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      {/* Balance Pending Cost-Element Breakdown Modal (Triggered on clicking any project row) */}
      {selectedPendingBreakdown && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setPendingBreakdownProject(null)}
        >
          <div
            className="bg-[#0D1524] border border-[#1E2B42] rounded-xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#1A253A] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {selectedPendingBreakdown.project} — Pending Balance Cost Breakdown
                </h3>
                <p className="text-xs text-slate-400">
                  {selectedPendingBreakdown.total} pending units · Click any unit row to open full details
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingBreakdownProject(null)}
                aria-label="Close breakdown"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1A253A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-[#1A253A] bg-[#0A111D] divide-x divide-y sm:divide-y-0 divide-[#1A253A]">
              <div className="px-4 py-3">
                <div className="text-[11px] text-slate-400">Sale Deed Value</div>
                <div className="mt-0.5 text-sm font-semibold text-white font-mono-tabular">
                  {formatRupeesCompact(selectedPendingBreakdown.totalSaleDeed)}
                </div>
              </div>
              <div className="px-4 py-3">
                <div className="text-[11px] text-slate-400">Balance Amount (Col AG)</div>
                <div className="mt-0.5 text-sm font-semibold text-amber-300 font-mono-tabular">
                  {formatRupeesCompact(selectedPendingBreakdown.totalBalanceAmt)}
                </div>
              </div>
              <div className="px-4 py-3">
                <div className="text-[11px] text-slate-400">Accounts Balance (Col BA)</div>
                <div className="mt-0.5 text-sm font-semibold text-rose-400 font-mono-tabular">
                  {formatRupeesCompact(selectedPendingBreakdown.totalAccountsBal)}
                </div>
              </div>
              <div className="px-4 py-3">
                <div className="text-[11px] text-slate-400">Modification Pending (Col G)</div>
                <div className="mt-0.5 text-sm font-semibold text-sky-400 font-mono-tabular">
                  {formatRupeesCompact(selectedPendingBreakdown.totalModPending)}
                </div>
              </div>
            </div>

            <div className="overflow-auto flex-1">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-medium text-slate-300">
                  <tr>
                    <th className="py-2 px-3">Unit</th>
                    <th className="py-2 px-3">Customer</th>
                    <th className="py-2 px-2.5">Reg. Date</th>
                    <th className="py-2 px-2.5 text-right">Days</th>
                    <th className="py-2 px-2.5">Mode</th>
                    <th className="py-2 px-2.5 text-right">Bal. Amount</th>
                    <th className="py-2 px-2.5 text-right">Mod. Pending</th>
                    <th className="py-2 px-3">Status / Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#162033] font-mono-tabular">
                  {selectedPendingBreakdown.sortedRows.map((row) => (
                    <tr
                      key={`${row.sourceSheet}-${row.rowNumber}`}
                      onClick={() => {
                        setPendingBreakdownProject(null);
                        setSelectedUnit(row);
                      }}
                      className="hover:bg-[#131E33]/75 cursor-pointer"
                    >
                      <td className="py-2 px-3 text-amber-300 font-semibold whitespace-nowrap">
                        {row.unit || row.details?.unitCode || row.block || '—'}
                      </td>
                      <td className="py-2 px-3 font-sans text-slate-200 max-w-[180px] truncate">
                        {row.customerName || '—'}
                      </td>
                      <td className="py-2 px-2.5 text-slate-300 whitespace-nowrap">
                        {formatShortDate(row.details?.actualRegDate, row.actualRegDate)}
                      </td>
                      <td
                        className={`py-2 px-2.5 text-right font-semibold ${
                          row.daysSinceReg > 14
                            ? 'text-rose-400'
                            : row.daysSinceReg > 7
                              ? 'text-amber-300'
                              : 'text-sky-400'
                        }`}
                      >
                        {row.daysSinceReg}d
                      </td>
                      <td className="py-2 px-2.5 font-sans text-slate-300 whitespace-nowrap">
                        {row.details?.balMode || '—'}
                      </td>
                      <td className="py-2 px-2.5 text-right text-white whitespace-nowrap">
                        {formatRupeesCompact(row.finalBalance)}
                      </td>
                      <td className="py-2 px-2.5 text-right text-sky-400 whitespace-nowrap">
                        {formatRupeesCompact(row.modificationBalance)}
                      </td>
                      <td className="py-2 px-3 font-sans text-slate-400 max-w-[180px] truncate">
                        {row.details?.accountsBalRemarks || row.details?.balRemarks || row.details?.balStatus || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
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
