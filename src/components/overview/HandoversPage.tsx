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
import { DrillDownModal, UnitDetailModal } from './OverviewModals';
import {
  daysBetween,
  exportRowsToCsv,
  formatRupeesCompact,
  formatShortDate,
  hasValue,
  parseAnyDate,
} from './analyticsUtils';

interface HandoversPageProps {
  data: OverviewDatasetState;
  headerAction?: React.ReactNode;
}

const FY_MONTHS = [
  { label: 'Apr', calMonth: 3 },
  { label: 'May', calMonth: 4 },
  { label: 'Jun', calMonth: 5 },
  { label: 'Jul', calMonth: 6 },
  { label: 'Aug', calMonth: 7 },
  { label: 'Sep', calMonth: 8 },
  { label: 'Oct', calMonth: 9 },
  { label: 'Nov', calMonth: 10 },
  { label: 'Dec', calMonth: 11 },
  { label: 'Jan', calMonth: 0 },
  { label: 'Feb', calMonth: 1 },
  { label: 'Mar', calMonth: 2 },
];

function getFyStartYear(fyLabel: string): number {
  const m = fyLabel.match(/(\d{4})/);
  return m ? Number(m[1]) : 2026;
}

function isTakenOverByCrmTech(row: ParsedUnitRow): boolean {
  const d = row.details ?? {};
  const txt = `${d.hoActualRemarks ?? ''} ${d.hoFinalRemarks ?? ''} ${d.generalRemarks ?? ''}`.toUpperCase();
  return txt.includes('TAKEN OVER BY CRM') || txt.includes('CRM-TECH');
}

function hasActualRegDate(row: ParsedUnitRow): boolean {
  return Boolean(row.actualRegDate || row.colAVDate || hasValue(row.details?.actualRegDate));
}

function isRowReady(row: ParsedUnitRow): boolean {
  if (row.isUnitReady) return true;
  const raw = (row.unitReadiness || '').trim().toLowerCase();
  return /^(yes|y|ready|unit\s*ready)\b/.test(raw);
}

function getRowUnitType(
  row: ParsedUnitRow
): 'Builder' | 'Landlord' | 'AGPA' | 'Mortgage' | 'Other' {
  const candidates = [
    row.colPRegType,
    row.registrationType,
    row.colPRegTypeRaw,
    row.registrationTypeRaw,
  ];
  for (const c of candidates) {
    if (!c) continue;
    const t = c.trim();
    if (t === 'Builder' || t === 'Landlord' || t === 'AGPA' || t === 'Mortgage') return t;
    const l = t.toLowerCase();
    if (l.includes('agpa')) return 'AGPA';
    if (l.includes('mort')) return 'Mortgage';
    if (l.includes('landlord') || l.includes('land lord') || /\bll\b/.test(l)) return 'Landlord';
    if (l.includes('builder') || l.includes('developer') || l.includes('company')) return 'Builder';
  }
  return 'Other';
}

interface ComboPoint {
  label: string;
  bottom: number | null;
  top: number | null;
  total: number | null;
  balPrimary: number | null;
  balSecondary?: number | null;
  balTertiary?: number | null;
  isFuture: boolean;
}

const CumulativeComboChart: React.FC<{
  title: string;
  subtitle: string;
  bottomLabel: string;
  topLabel: string;
  bottomColor: string;
  topColor: string;
  balPrimaryLabel: string;
  balPrimaryColor?: string;
  balSecondaryLabel?: string;
  balSecondaryColor?: string;
  balTertiaryLabel?: string;
  balTertiaryColor?: string;
  points: ComboPoint[];
  fillHeight?: boolean;
}> = ({
  title,
  subtitle,
  bottomLabel,
  topLabel,
  bottomColor,
  topColor,
  balPrimaryLabel,
  balPrimaryColor = '#F59E0B',
  balSecondaryLabel,
  balSecondaryColor = '#38BDF8',
  balTertiaryLabel,
  balTertiaryColor = '#FB7185',
  points,
  fillHeight = false,
}) => {
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);
  const chartBoxRef = React.useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = React.useState<{ w: number; h: number }>({ w: 620, h: 250 });

  React.useEffect(() => {
    if (!fillHeight) return;
    const el = chartBoxRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setBoxSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fillHeight]);

  const width = fillHeight ? Math.max(460, Math.round(boxSize.w)) : 620;
  const height = fillHeight ? Math.max(250, Math.round(boxSize.h)) : 250;
  const padL = 38;
  const padR = 52;
  const padT = 22;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxCount = Math.max(
    10,
    Math.ceil(Math.max(0, ...points.map((p) => p.total ?? 0)) * 1.16)
  );
  const maxBal = Math.max(
    1,
    Math.max(
      0,
      ...points.flatMap((p) => [p.balPrimary ?? 0, p.balSecondary ?? 0, p.balTertiary ?? 0])
    ) * 1.16
  );

  const slotW = plotW / Math.max(1, points.length);
  const barW = Math.min(28, slotW * 0.62);
  const xCenter = (i: number) => padL + slotW * (i + 0.5);
  const yCount = (v: number) => padT + plotH - (v / maxCount) * plotH;
  const yBal = (v: number) => padT + plotH - (v / maxBal) * plotH;

  const countTicks = [0, 1, 2, 3, 4].map((s) => Math.round((maxCount * s) / 4));
  const balTicks = [0, 1, 2, 3, 4].map((s) => (maxBal * s) / 4);

  const buildLine = (getter: (p: ComboPoint) => number | null | undefined) => {
    const pts: string[] = [];
    points.forEach((p, i) => {
      const v = getter(p);
      if (v === null || v === undefined || p.isFuture) return;
      pts.push(`${xCenter(i).toFixed(1)},${yBal(v).toFixed(1)}`);
    });
    return pts.join(' ');
  };

  const line1 = buildLine((p) => p.balPrimary);
  const line2 = balSecondaryLabel ? buildLine((p) => p.balSecondary) : '';
  const line3 = balTertiaryLabel ? buildLine((p) => p.balTertiary) : '';

  return (
    <section
      className={`bg-[#0D1524] border border-[#1E2B42] rounded-xl p-4 flex flex-col ${
        fillHeight ? 'h-full flex-1' : ''
      }`}
    >
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-300">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: bottomColor }} />
            {bottomLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: topColor }} />
            {topLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-3 h-0.5 rounded" style={{ backgroundColor: balPrimaryColor }} />
            {balPrimaryLabel}
          </span>
          {balSecondaryLabel && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-3 h-0 border-t-2 border-dashed"
                style={{ borderColor: balSecondaryColor }}
              />
              {balSecondaryLabel}
            </span>
          )}
          {balTertiaryLabel && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-3 h-0.5 rounded" style={{ backgroundColor: balTertiaryColor }} />
              {balTertiaryLabel}
            </span>
          )}
        </div>
      </div>

      <div
        ref={chartBoxRef}
        className={
          fillHeight
            ? 'relative flex-1 min-h-[260px] w-full overflow-x-auto'
            : 'relative flex-1 flex items-center overflow-x-auto'
        }
      >
        <div className={fillHeight ? 'absolute inset-0 flex items-center' : 'w-full'}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className={
              fillHeight
                ? 'block w-full min-w-[460px] h-full'
                : 'w-full min-w-[460px] h-auto'
            }
            role="img"
            aria-label={title}
          >
          {/* Horizontal gridlines + left count ticks */}
          {countTicks.map((t) => {
            const y = yCount(t);
            return (
              <g key={`c-${t}`}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#1E2B42"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {t}
                </text>
              </g>
            );
          })}

          {/* Right Y-axis spine + Balance ticks (₹ Cr) */}
          <line
            x1={width - padR}
            y1={padT}
            x2={width - padR}
            y2={height - padB}
            stroke="#475569"
            strokeWidth="1"
          />
          {balTicks.map((t, idx) => {
            const y = yBal(t);
            return (
              <text
                key={`b-${idx}`}
                x={width - padR + 6}
                y={y + 3}
                textAnchor="start"
                fill="#94A3B8"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {t >= 10_000_000 ? `${(t / 10_000_000).toFixed(1)}Cr` : t >= 100_000 ? `${(t / 100_000).toFixed(0)}L` : '0'}
              </text>
            );
          })}

          {/* Stacked cumulative bars */}
          {points.map((p, i) => {
            if (p.isFuture || p.total === null) return null;
            const bVal = p.bottom ?? 0;
            const tVal = p.top ?? 0;
            const cx = xCenter(i);
            const x = cx - barW / 2;
            const bH = (bVal / maxCount) * plotH;
            const tH = (tVal / maxCount) * plotH;
            const bY = padT + plotH - bH;
            const tY = bY - tH;

            return (
              <g key={p.label}>
                {bVal > 0 && (
                  <rect x={x} y={bY} width={barW} height={bH} fill={bottomColor} opacity={0.92} />
                )}
                {tVal > 0 && (
                  <rect x={x} y={tY} width={barW} height={tH} fill={topColor} rx={2} opacity={0.9} />
                )}
                {bH >= 15 && bVal > 0 && (
                  <text
                    x={cx}
                    y={bY + bH / 2 + 3}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="8.5"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {bVal}
                  </text>
                )}
                {tH >= 14 && tVal > 0 && (
                  <text
                    x={cx}
                    y={tY + tH / 2 + 3}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="8.5"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tVal}
                  </text>
                )}
                {p.total > 0 && (
                  <text
                    x={cx}
                    y={Math.max(padT + 8, tY - 4)}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="9"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {p.total}
                  </text>
                )}
              </g>
            );
          })}

          {/* Balance lines overlaid on right axis */}
          {line2 && (
            <polyline
              fill="none"
              stroke={balSecondaryColor}
              strokeWidth="1.75"
              strokeDasharray="3 3"
              points={line2}
            />
          )}
          {line3 && (
            <polyline
              fill="none"
              stroke={balTertiaryColor}
              strokeWidth="1.8"
              points={line3}
            />
          )}
          {line1 && (
            <polyline
              fill="none"
              stroke={balPrimaryColor}
              strokeWidth="2.1"
              points={line1}
            />
          )}

          {/* X-axis month labels & hover hitboxes */}
          {points.map((p, i) => (
            <g
              key={`hit-${p.label}`}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect x={padL + i * slotW} y={padT} width={slotW} height={plotH} fill="transparent" />
              <text
                x={xCenter(i)}
                y={height - 10}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {p.label.split(' ')[0]}
              </text>
            </g>
          ))}
        </svg>
        </div>

        {hoverIdx !== null && points[hoverIdx] && !points[hoverIdx].isFuture && (
          <div className="pointer-events-none absolute top-1 left-10 rounded-lg bg-[#080D17] border border-[#243452] px-2.5 py-1.5 text-[10.5px] font-mono-tabular shadow-lg space-y-0.5">
            <div className="text-slate-200 font-semibold border-b border-[#1E2B42] pb-0.5">
              {points[hoverIdx].label}
            </div>
            <div style={{ color: bottomColor }}>
              {bottomLabel}: {points[hoverIdx].bottom}
            </div>
            <div className="text-slate-300">
              {topLabel}: {points[hoverIdx].top}
            </div>
            <div style={{ color: balPrimaryColor }}>
              {balPrimaryLabel}: {formatCrores(points[hoverIdx].balPrimary ?? 0)}
            </div>
            {balSecondaryLabel && points[hoverIdx].balSecondary !== undefined && (
              <div style={{ color: balSecondaryColor }}>
                {balSecondaryLabel}: {formatCrores(points[hoverIdx].balSecondary ?? 0)}
              </div>
            )}
            {balTertiaryLabel && points[hoverIdx].balTertiary !== undefined && (
              <div style={{ color: balTertiaryColor }}>
                {balTertiaryLabel}: {formatCrores(points[hoverIdx].balTertiary ?? 0)}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export const HandoversPage: React.FC<HandoversPageProps> = ({ data, headerAction }) => {
  const {
    dataset,
    syncMode,
    isLoading,
    isRefreshing,
    selectedFY,
    setSelectedFY,
    handleManualRefresh,
  } = data;

  const [activeTab, setActiveTab] = React.useState<'analysis' | 'done' | 'pending'>('analysis');
  const [projectFilter, setProjectFilter] = React.useState('ALL');
  const [readinessFilter, setReadinessFilter] = React.useState('ALL');
  const [regStatusFilter, setRegStatusFilter] = React.useState('ALL');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedUnit, setSelectedUnit] = React.useState<ParsedUnitRow | null>(null);
  const [drillDown, setDrillDown] = React.useState<{
    title: string;
    subtitle: string;
    rows: ParsedUnitRow[];
  } | null>(null);

  const today = React.useMemo(() => new Date(), []);

  const effectiveFY = React.useMemo(() => {
    if (selectedFY !== 'ALL') return selectedFY;
    return dataset?.availableFinancialYears?.[0] || 'April 2026–March 2027 FY';
  }, [selectedFY, dataset]);

  const doneRowsBase = React.useMemo(() => {
    if (!dataset) return [];
    return dataset.rawHandOverRows.filter((r) => {
      if (selectedFY !== 'ALL') {
        const d =
          parseAnyDate(r.details?.hoActualDate, r.hoDate) ??
          parseAnyDate(r.details?.actualRegDate, r.actualRegDate);
        if (!d) return false;
        if (getFinancialYearLabel(d) !== selectedFY) return false;
      }
      return true;
    });
  }, [dataset, selectedFY]);

  const pendingRowsBase = React.useMemo(() => {
    if (!dataset) return [];
    const src = dataset.rawHandOverPendingRows ?? [];
    return src.filter((r) => {
      if (selectedFY !== 'ALL') {
        const d =
          parseAnyDate(r.details?.actualRegDate, r.actualRegDate) ??
          parseAnyDate(r.details?.expectedRegDate, r.expectedRegDate);
        if (!d) return false;
        if (getFinancialYearLabel(d) !== selectedFY) return false;
      }
      return true;
    });
  }, [dataset, selectedFY]);

  const registeredRowsBase = React.useMemo(() => {
    if (!dataset) return [];
    const regAll = [
      ...(dataset.rawInProgressRows ?? []),
      ...(dataset.rawCompletedRows ?? []),
    ].filter((r) => Boolean(r.colAVDate || r.actualRegDate));
    if (selectedFY === 'ALL') return regAll;
    return regAll.filter((r) => {
      const d = r.colSDate ?? r.actualRegDate ?? r.colAVDate;
      return d ? getFinancialYearLabel(d) === selectedFY : false;
    });
  }, [dataset, selectedFY]);

  const projectOptions = React.useMemo(() => {
    const present = new Set<string>([
      ...doneRowsBase.map((r) => r.project),
      ...pendingRowsBase.map((r) => r.project),
    ]);
    const ordered: string[] = PORTFOLIO_PROJECT_ORDER.filter((p) => present.has(p));
    for (const p of present) {
      if (!ordered.includes(p)) ordered.push(p);
    }
    return ordered;
  }, [doneRowsBase, pendingRowsBase]);

  const applyCommonFilters = React.useCallback(
    (rows: ParsedUnitRow[]) => {
      const q = searchQuery.trim().toLowerCase();
      return rows.filter((r) => {
        if (projectFilter !== 'ALL' && r.project !== projectFilter) return false;
        if (readinessFilter === 'READY' && !isRowReady(r)) return false;
        if (readinessFilter === 'NOT_READY' && isRowReady(r)) return false;
        const hasReg = hasActualRegDate(r);
        if (regStatusFilter === 'REGISTERED' && !hasReg) return false;
        if (regStatusFilter === 'NO_REG' && hasReg) return false;
        if (q) {
          const d = r.details ?? {};
          const hay = `${r.project} ${r.block} ${r.unit} ${r.customerName} ${d.unitCode ?? ''} ${d.documentNumber ?? ''} ${d.hoActualRemarks ?? ''} ${d.hoFinalRemarks ?? ''} ${d.generalRemarks ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    },
    [projectFilter, readinessFilter, regStatusFilter, searchQuery]
  );

  const doneRows = React.useMemo(() => applyCommonFilters(doneRowsBase), [applyCommonFilters, doneRowsBase]);
  const pendingRows = React.useMemo(() => applyCommonFilters(pendingRowsBase), [applyCommonFilters, pendingRowsBase]);
  const regFiltered = React.useMemo(
    () =>
      registeredRowsBase.filter(
        (r) => projectFilter === 'ALL' || r.project === projectFilter
      ),
    [registeredRowsBase, projectFilter]
  );

  // Top 4 KPI Cards matching screenshot:
  // Registered Units | Handover Done | Handover Done without Registrations | Handover Pending
  const kpis = React.useMemo(() => {
    const hoWithoutRegRows = doneRows.filter((r) => !hasActualRegDate(r));
    const hoWithRegRows = doneRows.filter((r) => hasActualRegDate(r));
    return {
      registeredUnits: regFiltered,
      handoverDone: doneRows,
      handoverDoneWithReg: hoWithRegRows,
      handoverDoneWithoutReg: hoWithoutRegRows,
      handoverPending: pendingRows,
    };
  }, [regFiltered, doneRows, pendingRows]);

  // Row 1 Left Chart: Handover Done & Pending by Unit Type (Builder, Landlord, AGPA, Mortgage)
  const byUnitType = React.useMemo(() => {
    const palette: Record<string, string> = {
      Builder: '#0EA5E9',
      Landlord: '#8B5CF6',
      AGPA: '#F43F5E',
      Mortgage: '#F59E0B',
    };
    const types = ['Builder', 'Landlord', 'AGPA', 'Mortgage'] as const;
    const map = new Map<
      string,
      { type: string; doneRows: ParsedUnitRow[]; pendingRows: ParsedUnitRow[]; doneColor: string }
    >();
    types.forEach((t) =>
      map.set(t, { type: t, doneRows: [], pendingRows: [], doneColor: palette[t] })
    );
    for (const r of doneRows) {
      const ut = getRowUnitType(r);
      const cur = map.get(ut);
      if (cur) cur.doneRows.push(r);
    }
    for (const r of pendingRows) {
      const ut = getRowUnitType(r);
      const cur = map.get(ut);
      if (cur) cur.pendingRows.push(r);
    }
    return Array.from(map.values());
  }, [doneRows, pendingRows]);

  // Row 1 Right Table: Projects | Handover Done | Pending Handovers ((Not Mentioned) | TAKEN OVER BY CRM-TECH) | Total
  const statusMatrix = React.useMemo(() => {
    const map = new Map<
      string,
      {
        project: string;
        doneRows: ParsedUnitRow[];
        notMentionedRows: ParsedUnitRow[];
        crmTechRows: ParsedUnitRow[];
        totalRows: ParsedUnitRow[];
      }
    >();
    const ensure = (p: string) => {
      let cur = map.get(p);
      if (!cur) {
        cur = { project: p, doneRows: [], notMentionedRows: [], crmTechRows: [], totalRows: [] };
        map.set(p, cur);
      }
      return cur;
    };
    PORTFOLIO_PROJECT_ORDER.forEach((p) => ensure(p));
    for (const r of doneRows) {
      const cur = ensure(r.project);
      cur.doneRows.push(r);
      cur.totalRows.push(r);
    }
    for (const r of pendingRows) {
      const cur = ensure(r.project);
      if (isTakenOverByCrmTech(r)) cur.crmTechRows.push(r);
      else cur.notMentionedRows.push(r);
      cur.totalRows.push(r);
    }
    return Array.from(map.values());
  }, [doneRows, pendingRows]);

  // Row 2 Left Table: Handover Details
  // Projects | Handover Done w/ Reg (Count) | HO Completed but Not Reg (Count | Balance) | Pending Handovers (Count | Balance)
  const handoverDetailsMatrix = React.useMemo(() => {
    const map = new Map<
      string,
      {
        project: string;
        doneWithRegRows: ParsedUnitRow[];
        doneNoRegRows: ParsedUnitRow[];
        doneNoRegBal: number;
        pendRows: ParsedUnitRow[];
        pendBal: number;
      }
    >();
    const ensure = (p: string) => {
      let cur = map.get(p);
      if (!cur) {
        cur = {
          project: p,
          doneWithRegRows: [],
          doneNoRegRows: [],
          doneNoRegBal: 0,
          pendRows: [],
          pendBal: 0,
        };
        map.set(p, cur);
      }
      return cur;
    };
    PORTFOLIO_PROJECT_ORDER.forEach((p) => ensure(p));
    for (const r of doneRows) {
      const cur = ensure(r.project);
      if (hasActualRegDate(r)) {
        cur.doneWithRegRows.push(r);
      } else {
        cur.doneNoRegRows.push(r);
        cur.doneNoRegBal += r.balanceAmount;
      }
    }
    for (const r of pendingRows) {
      const cur = ensure(r.project);
      cur.pendRows.push(r);
      cur.pendBal += r.balanceAmount;
    }
    return Array.from(map.values());
  }, [doneRows, pendingRows]);

  // Row 2 Right Chart: Handover Complete & Pending Cumulative with ONE Balance Line
  const cumulativeCombo = React.useMemo<ComboPoint[]>(() => {
    const startYear = getFyStartYear(effectiveFY);
    const now = new Date();
    const doneMonthly = new Array(12).fill(0);
    const pendMonthly = new Array(12).fill(0);
    const balMonthly = new Array(12).fill(0);

    for (const r of doneRows) {
      const d =
        parseAnyDate(r.details?.hoActualDate, r.hoDate) ??
        parseAnyDate(r.details?.actualRegDate, r.actualRegDate);
      if (!d) continue;
      if ((d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1) === startYear) {
        const idx = d.getMonth() >= 3 ? d.getMonth() - 3 : d.getMonth() + 9;
        doneMonthly[idx] += 1;
        balMonthly[idx] += r.balanceAmount;
      }
    }
    for (const r of pendingRows) {
      const d =
        parseAnyDate(r.details?.actualRegDate, r.actualRegDate) ??
        parseAnyDate(r.details?.expectedRegDate, r.expectedRegDate);
      if (!d) continue;
      if ((d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1) === startYear) {
        const idx = d.getMonth() >= 3 ? d.getMonth() - 3 : d.getMonth() + 9;
        pendMonthly[idx] += 1;
        balMonthly[idx] += r.balanceAmount;
      }
    }

    let cumDone = 0;
    let cumPend = 0;
    let cumBal = 0;
    return FY_MONTHS.map((mo, i) => {
      const moYear = mo.calMonth >= 3 ? startYear : startYear + 1;
      const isFuture =
        moYear > now.getFullYear() ||
        (moYear === now.getFullYear() && mo.calMonth > now.getMonth());
      cumDone += doneMonthly[i];
      cumPend += pendMonthly[i];
      cumBal += balMonthly[i];
      return {
        label: `${mo.label} '${String(moYear).slice(-2)}`,
        bottom: isFuture ? null : cumDone,
        top: isFuture ? null : cumPend,
        total: isFuture ? null : cumDone + cumPend,
        balPrimary: isFuture ? null : cumBal,
        isFuture,
      };
    });
  }, [doneRows, pendingRows, effectiveFY]);

  // Row 3 Left Table: Pending Handovers — Units Ready | Balance | Units Not Ready | Balance | Total Balance
  const pendingReadyMatrix = React.useMemo(() => {
    const map = new Map<
      string,
      {
        project: string;
        readyRows: ParsedUnitRow[];
        readyBal: number;
        notReadyRows: ParsedUnitRow[];
        notReadyBal: number;
      }
    >();
    const ensure = (p: string) => {
      let cur = map.get(p);
      if (!cur) {
        cur = { project: p, readyRows: [], readyBal: 0, notReadyRows: [], notReadyBal: 0 };
        map.set(p, cur);
      }
      return cur;
    };
    PORTFOLIO_PROJECT_ORDER.forEach((p) => ensure(p));
    for (const r of pendingRows) {
      const cur = ensure(r.project);
      if (isRowReady(r)) {
        cur.readyRows.push(r);
        cur.readyBal += r.balanceAmount;
      } else {
        cur.notReadyRows.push(r);
        cur.notReadyBal += r.balanceAmount;
      }
    }
    return Array.from(map.values());
  }, [pendingRows]);

  // Row 3 Right Chart: Pending Handovers — Ready & Not Ready Cumulative with Balance Lines
  const pendingReadyCombo = React.useMemo<ComboPoint[]>(() => {
    const startYear = getFyStartYear(effectiveFY);
    const now = new Date();
    const readyMonthly = new Array(12).fill(0);
    const notReadyMonthly = new Array(12).fill(0);
    const readyBalMonthly = new Array(12).fill(0);
    const notReadyBalMonthly = new Array(12).fill(0);

    for (const r of pendingRows) {
      const d =
        parseAnyDate(r.details?.actualRegDate, r.actualRegDate) ??
        parseAnyDate(r.details?.expectedRegDate, r.expectedRegDate);
      if (!d) continue;
      if ((d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1) === startYear) {
        const idx = d.getMonth() >= 3 ? d.getMonth() - 3 : d.getMonth() + 9;
        if (isRowReady(r)) {
          readyMonthly[idx] += 1;
          readyBalMonthly[idx] += r.balanceAmount;
        } else {
          notReadyMonthly[idx] += 1;
          notReadyBalMonthly[idx] += r.balanceAmount;
        }
      }
    }

    let cumR = 0;
    let cumNR = 0;
    let cumRB = 0;
    let cumNRB = 0;
    return FY_MONTHS.map((mo, i) => {
      const moYear = mo.calMonth >= 3 ? startYear : startYear + 1;
      const isFuture =
        moYear > now.getFullYear() ||
        (moYear === now.getFullYear() && mo.calMonth > now.getMonth());
      cumR += readyMonthly[i];
      cumNR += notReadyMonthly[i];
      cumRB += readyBalMonthly[i];
      cumNRB += notReadyBalMonthly[i];
      return {
        label: `${mo.label} '${String(moYear).slice(-2)}`,
        bottom: isFuture ? null : cumR,
        top: isFuture ? null : cumNR,
        total: isFuture ? null : cumR + cumNR,
        balPrimary: isFuture ? null : cumRB + cumNRB,
        balSecondary: isFuture ? null : cumRB,
        balTertiary: isFuture ? null : cumNRB,
        isFuture,
      };
    });
  }, [pendingRows, effectiveFY]);

  const openList = (title: string, subtitle: string, rows: ParsedUnitRow[]) => {
    if (rows.length === 0) return;
    setDrillDown({ title, subtitle, rows });
  };

  const handleExportCsv = () => {
    const rows =
      activeTab === 'done'
        ? doneRows.map((r) => ({ status: 'Done', r }))
        : activeTab === 'pending'
          ? pendingRows.map((r) => ({ status: 'Pending', r }))
          : [
              ...doneRows.map((r) => ({ status: 'Done', r })),
              ...pendingRows.map((r) => ({ status: 'Pending', r })),
            ];
    exportRowsToCsv(
      `handovers-${activeTab}-${selectedFY.replace(/\s+/g, '-')}.csv`,
      [
        'HO Status',
        'Source Sheet',
        'Project',
        'Unit Code',
        'Unit',
        'Customer',
        'Unit Type',
        'Readiness',
        'Reg. Date',
        'Handing Over Date',
        'Turnaround / Aging (Days)',
        'Balance',
        'Remarks',
      ],
      rows.map(({ status, r }) => {
        const d = r.details ?? {};
        const regD = parseAnyDate(d.actualRegDate, r.actualRegDate ?? r.colAVDate);
        const hoD = parseAnyDate(d.hoActualDate, r.hoDate);
        const days =
          status === 'Done'
            ? regD && hoD
              ? daysBetween(regD, hoD)
              : ''
            : regD
              ? Math.max(0, daysBetween(regD, today))
              : '';
        return [
          status,
          r.sourceSheet,
          r.project,
          d.unitCode || r.block,
          r.unit,
          r.customerName,
          getRowUnitType(r),
          r.unitReadiness,
          d.actualRegDate || r.actualRegDateRaw || '',
          d.hoActualDate || r.hoDateRaw || '',
          days,
          r.balanceAmount,
          d.hoActualRemarks || d.hoFinalRemarks || '',
        ];
      })
    );
  };

  if (isLoading && !dataset) {
    return (
      <div className="space-y-4">
        <div className="h-12 bg-[#0D1524] border border-[#1E2B42] rounded-xl animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[0, 1, 2, 3].map((i) => (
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
        title="Handovers"
        subtitle={`Handover status, CRM-Tech takeovers, unit type breakdown & pending readiness with balance trend · ${kpis.handoverDone.length} done · ${kpis.handoverPending.length} pending`}
        availableFinancialYears={dataset?.availableFinancialYears ?? []}
        selectedFY={selectedFY}
        onSelectFY={setSelectedFY}
        syncMode={syncMode}
        isRefreshing={isRefreshing}
        onRefresh={handleManualRefresh}
        onExportCsv={handleExportCsv}
        headerAction={headerAction}
      />

      {/* Filter Bar */}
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
          value={readinessFilter}
          onChange={(e) => setReadinessFilter(e.target.value)}
          aria-label="Filter by readiness"
          className="px-2.5 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">Readiness: All</option>
          <option value="READY" className="bg-[#0D1524]">Unit Ready</option>
          <option value="NOT_READY" className="bg-[#0D1524]">Unit Not Ready</option>
        </select>

        <select
          value={regStatusFilter}
          onChange={(e) => setRegStatusFilter(e.target.value)}
          aria-label="Filter by registration status"
          className="px-2.5 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">Reg. Status: All</option>
          <option value="REGISTERED" className="bg-[#0D1524]">Registered</option>
          <option value="NO_REG" className="bg-[#0D1524]">Without Reg. Date</option>
        </select>

        <div className="relative flex-1 min-w-[180px] sm:max-w-xs ml-auto">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search unit, customer, remarks..."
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

      {/* Top 4 KPI Cards matching screenshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => openList('Registered Units', selectedFY, kpis.registeredUnits)}
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-blue-400/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Register Units</div>
          <div className="mt-1 text-3xl font-semibold text-white font-mono-tabular">
            {kpis.registeredUnits.length.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Total registered in view
          </div>
        </button>

        <button
          type="button"
          onClick={() => openList('Handover Done', selectedFY, kpis.handoverDone)}
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-emerald-400/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Handover Done</div>
          <div className="mt-1 text-3xl font-semibold text-emerald-400 font-mono-tabular">
            {kpis.handoverDone.length.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {kpis.handoverDoneWithReg.length} with registration
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            openList('Handover Done without Registrations', selectedFY, kpis.handoverDoneWithoutReg)
          }
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-rose-500/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Handover Done w/o Reg.</div>
          <div className="mt-1 text-3xl font-semibold text-rose-400 font-mono-tabular">
            {kpis.handoverDoneWithoutReg.length.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Handed over, no reg. date
          </div>
        </button>

        <button
          type="button"
          onClick={() => openList('Handover Pending', selectedFY, kpis.handoverPending)}
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-amber-400/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Handover Pending</div>
          <div className="mt-1 text-3xl font-semibold text-amber-300 font-mono-tabular">
            {kpis.handoverPending.length.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Awaiting final handover
          </div>
        </button>
      </div>

      {/* View Switcher */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0D1524] border border-[#1E2B42] rounded-xl">
        {(
          [
            { id: 'analysis', label: 'Handover Summary' },
            { id: 'done', label: `Hand Over Done (${doneRows.length})` },
            { id: 'pending', label: `Hand Over Pending (${pendingRows.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap ${
              activeTab === tab.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'analysis' && (
        <div className="space-y-4">
          {/* ROW 1: Left Chart (Handover Done & Pending by Unit Type) | Right Table (Projects / HO Done / Pending Handovers (Not Mentioned | CRM-Tech) / Total) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-[#1A253A]">
                <h2 className="text-sm font-semibold text-white">
                  Handover Done &amp; Pending with Unit Type
                </h2>
                <p className="text-[11px] text-slate-400">
                  Builder, Landlord, AGPA &amp; Mortgage breakdown · Click any count to inspect units
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-semibold text-slate-200">
                      <th className="py-2.5 px-3 border-r border-[#162033]">Unit Type</th>
                      <th className="py-2.5 px-2.5 text-right border-r border-[#162033]">
                        Handover Done
                      </th>
                      <th className="py-2.5 px-2.5 text-right border-r border-[#162033]">
                        Done w/o Reg.
                      </th>
                      <th className="py-2.5 px-2.5 text-right border-r border-[#162033]">
                        Handover Pending
                      </th>
                      <th className="py-2.5 px-2.5 text-right border-r border-[#162033]">
                        Total
                      </th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] font-mono-tabular">
                    {byUnitType.map((u) => {
                      const doneNoRegRows = u.doneRows.filter((r) => !hasActualRegDate(r));
                      const combinedRows = [...u.doneRows, ...u.pendingRows];
                      const rowBalance = combinedRows.reduce((acc, r) => acc + r.balanceAmount, 0);
                      return (
                        <tr key={u.type} className="hover:bg-[#131E33]/60">
                          <td className="py-2.5 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: u.doneColor }}
                                aria-hidden="true"
                              />
                              {u.type}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 text-right border-r border-[#162033]">
                            {u.doneRows.length > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openList(`${u.type} — Handover Done`, selectedFY, u.doneRows)
                                }
                                className="text-emerald-400 font-semibold hover:underline cursor-pointer"
                              >
                                {u.doneRows.length}
                              </button>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right border-r border-[#162033]">
                            {doneNoRegRows.length > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openList(
                                    `${u.type} — Handover Done w/o Reg.`,
                                    selectedFY,
                                    doneNoRegRows
                                  )
                                }
                                className="text-rose-400 font-semibold hover:underline cursor-pointer"
                              >
                                {doneNoRegRows.length}
                              </button>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right border-r border-[#162033]">
                            {u.pendingRows.length > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openList(`${u.type} — Handover Pending`, selectedFY, u.pendingRows)
                                }
                                className="text-amber-300 font-semibold hover:underline cursor-pointer"
                              >
                                {u.pendingRows.length}
                              </button>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right border-r border-[#162033]">
                            {combinedRows.length > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openList(`${u.type} — All Handovers`, selectedFY, combinedRows)
                                }
                                className="text-white font-semibold hover:underline cursor-pointer"
                              >
                                {combinedRows.length}
                              </button>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right text-amber-300 whitespace-nowrap">
                            {formatCrores(rowBalance)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    {(() => {
                      const allDone = byUnitType.flatMap((u) => u.doneRows);
                      const allDoneNoReg = allDone.filter((r) => !hasActualRegDate(r));
                      const allPending = byUnitType.flatMap((u) => u.pendingRows);
                      const allCombined = [...allDone, ...allPending];
                      const totBal = allCombined.reduce((acc, r) => acc + r.balanceAmount, 0);
                      return (
                        <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                          <td className="py-2.5 px-3 font-sans border-r border-[#162033]">Total</td>
                          <td className="py-2.5 px-2.5 text-right text-emerald-400 border-r border-[#162033]">
                            {allDone.length}
                          </td>
                          <td className="py-2.5 px-2.5 text-right text-rose-400 border-r border-[#162033]">
                            {allDoneNoReg.length}
                          </td>
                          <td className="py-2.5 px-2.5 text-right text-amber-300 border-r border-[#162033]">
                            {allPending.length}
                          </td>
                          <td className="py-2.5 px-2.5 text-right border-r border-[#162033]">
                            {allCombined.length}
                          </td>
                          <td className="py-2.5 px-3 text-right text-amber-300 whitespace-nowrap">
                            {formatCrores(totBal)}
                          </td>
                        </tr>
                      );
                    })()}
                  </tfoot>
                </table>
              </div>
            </section>

            {/* Row 1 Right Table */}
            <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-[#1A253A]">
                <h2 className="text-sm font-semibold text-white">
                  Project Handover Summary
                </h2>
                <p className="text-[11px] text-slate-400">
                  Handover Done vs Pending (Not Mentioned &amp; Taken Over by CRM-Tech)
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-semibold text-slate-200">
                      <th rowSpan={2} className="py-2 px-3 border-r border-[#162033]">Projects</th>
                      <th rowSpan={2} className="py-2 px-2.5 text-right border-r border-[#162033]">
                        Handover Done
                      </th>
                      <th colSpan={2} className="py-1.5 px-2 text-center border-r border-[#162033]">
                        Pending Handovers (Not Mentioned)
                      </th>
                      <th rowSpan={2} className="py-2 px-3 text-right">Total</th>
                    </tr>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-400">
                      <th className="py-1 px-2 text-right">(Not Mentioned)</th>
                      <th className="py-1 px-2 text-right border-r border-[#162033]">
                        TAKEN OVER BY CRM-TECH
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] font-mono-tabular">
                    {statusMatrix.map((row) => (
                      <tr key={row.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap">
                          {row.project}
                        </td>
                        <td className="py-2 px-2.5 text-right border-r border-[#162033]">
                          {row.doneRows.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openList(`${row.project} — Handover Done`, selectedFY, row.doneRows)
                              }
                              className="text-emerald-400 font-semibold hover:underline cursor-pointer"
                            >
                              {row.doneRows.length}
                            </button>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right">
                          {row.notMentionedRows.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openList(
                                  `${row.project} — Pending (Not Mentioned)`,
                                  selectedFY,
                                  row.notMentionedRows
                                )
                              }
                              className="text-amber-300 font-semibold hover:underline cursor-pointer"
                            >
                              {row.notMentionedRows.length}
                            </button>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right border-r border-[#162033]">
                          {row.crmTechRows.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openList(
                                  `${row.project} — Taken Over by CRM-Tech`,
                                  selectedFY,
                                  row.crmTechRows
                                )
                              }
                              className="text-sky-400 font-semibold hover:underline cursor-pointer"
                            >
                              {row.crmTechRows.length}
                            </button>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {row.totalRows.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openList(`${row.project} — All Handover Pool`, selectedFY, row.totalRows)
                              }
                              className="text-white font-semibold hover:underline cursor-pointer"
                            >
                              {row.totalRows.length}
                            </button>
                          ) : (
                            <span className="text-slate-600">0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                      <td className="py-2 px-3 font-sans border-r border-[#162033]">Total</td>
                      <td className="py-2 px-2.5 text-right text-emerald-400 border-r border-[#162033]">
                        {statusMatrix.reduce((a, r) => a + r.doneRows.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-amber-300">
                        {statusMatrix.reduce((a, r) => a + r.notMentionedRows.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-sky-400 border-r border-[#162033]">
                        {statusMatrix.reduce((a, r) => a + r.crmTechRows.length, 0)}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {statusMatrix.reduce((a, r) => a + r.totalRows.length, 0)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>

          {/* ROW 2: Left Table (Handover Details) | Right Chart (Handover Complete & Pending Cumulative + One Balance Line) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-[#1A253A]">
                <h2 className="text-sm font-semibold text-white">Handover Details</h2>
                <p className="text-[11px] text-slate-400">
                  Registered handover done, completed without registration &amp; pending handovers with balance
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs min-w-[520px]">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-semibold text-slate-200">
                      <th rowSpan={3} className="py-2 px-3 border-r border-[#162033]">Projects</th>
                      <th colSpan={3} className="py-1.5 px-2 text-center border-r border-[#162033]">
                        Handover Details
                      </th>
                      <th colSpan={2} rowSpan={2} className="py-1.5 px-2 text-center">
                        Pending Handovers
                      </th>
                    </tr>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-300">
                      <th className="py-1 px-2 text-center border-r border-[#162033]">
                        Handover Done w/ Reg.
                      </th>
                      <th colSpan={2} className="py-1 px-2 text-center border-r border-[#162033]">
                        Handover Completed (No Reg.)
                      </th>
                    </tr>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-400">
                      <th className="py-1 px-2 text-right border-r border-[#162033]">Count</th>
                      <th className="py-1 px-2 text-right">Count</th>
                      <th className="py-1 px-2 text-right border-r border-[#162033]">Balance</th>
                      <th className="py-1 px-2 text-right">Count</th>
                      <th className="py-1 px-2 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] font-mono-tabular">
                    {handoverDetailsMatrix.map((row) => (
                      <tr key={row.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap">
                          {row.project}
                        </td>
                        <td className="py-2 px-2 text-right border-r border-[#162033]">
                          {row.doneWithRegRows.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openList(
                                  `${row.project} — HO Done w/ Registration`,
                                  selectedFY,
                                  row.doneWithRegRows
                                )
                              }
                              className="text-emerald-400 font-semibold hover:underline cursor-pointer"
                            >
                              {row.doneWithRegRows.length}
                            </button>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right">
                          {row.doneNoRegRows.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openList(
                                  `${row.project} — HO Completed (No Reg.)`,
                                  selectedFY,
                                  row.doneNoRegRows
                                )
                              }
                              className="text-rose-400 font-semibold hover:underline cursor-pointer"
                            >
                              {row.doneNoRegRows.length}
                            </button>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300 border-r border-[#162033] whitespace-nowrap">
                          {formatCrores(row.doneNoRegBal)}
                        </td>
                        <td className="py-2 px-2 text-right">
                          {row.pendRows.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openList(
                                  `${row.project} — Pending Handovers`,
                                  selectedFY,
                                  row.pendRows
                                )
                              }
                              className="text-amber-300 font-semibold hover:underline cursor-pointer"
                            >
                              {row.pendRows.length}
                            </button>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300 whitespace-nowrap">
                          {formatCrores(row.pendBal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                      <td className="py-2 px-3 font-sans border-r border-[#162033]">Total</td>
                      <td className="py-2 px-2 text-right text-emerald-400 border-r border-[#162033]">
                        {handoverDetailsMatrix.reduce((a, r) => a + r.doneWithRegRows.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-rose-400">
                        {handoverDetailsMatrix.reduce((a, r) => a + r.doneNoRegRows.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right border-r border-[#162033] whitespace-nowrap">
                        {formatCrores(handoverDetailsMatrix.reduce((a, r) => a + r.doneNoRegBal, 0))}
                      </td>
                      <td className="py-2 px-2 text-right text-amber-300">
                        {handoverDetailsMatrix.reduce((a, r) => a + r.pendRows.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right whitespace-nowrap">
                        {formatCrores(handoverDetailsMatrix.reduce((a, r) => a + r.pendBal, 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            <div className="xl:col-span-6 flex flex-col">
              <CumulativeComboChart
                title="Handover Complete & Pending (Cumulative)"
                subtitle={`Cumulative monthly counts with single Balance line (${effectiveFY})`}
                bottomLabel="Done"
                topLabel="Pending"
                bottomColor="#10B981"
                topColor="#475569"
                balPrimaryLabel="Balance"
                balPrimaryColor="#F59E0B"
                points={cumulativeCombo}
                fillHeight
              />
            </div>
          </div>

          {/* ROW 3: Left Table (Pending Handovers: Ready vs Not Ready) | Right Chart (Pending Handovers Ready & Not Ready Cumulative + Balance Lines) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-[#1A253A]">
                <h2 className="text-sm font-semibold text-white">Pending Handovers</h2>
                <p className="text-[11px] text-slate-400">
                  Units Ready vs Units Not Ready counts and pending balances
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs min-w-[480px]">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-semibold text-slate-200">
                      <th className="py-2 px-3 border-r border-[#162033]">Projects</th>
                      <th className="py-2 px-2 text-right text-emerald-300">Units Ready</th>
                      <th className="py-2 px-2 text-right border-r border-[#162033]">Balance</th>
                      <th className="py-2 px-2 text-right text-rose-300">Units Not Ready</th>
                      <th className="py-2 px-2 text-right border-r border-[#162033]">Balance</th>
                      <th className="py-2 px-3 text-right">Total Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] font-mono-tabular">
                    {pendingReadyMatrix.map((row) => (
                      <tr key={row.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap">
                          {row.project}
                        </td>
                        <td className="py-2 px-2 text-right">
                          {row.readyRows.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openList(
                                  `${row.project} — Pending HO (Units Ready)`,
                                  selectedFY,
                                  row.readyRows
                                )
                              }
                              className="text-emerald-400 font-semibold hover:underline cursor-pointer"
                            >
                              {row.readyRows.length}
                            </button>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300 border-r border-[#162033] whitespace-nowrap">
                          {formatCrores(row.readyBal)}
                        </td>
                        <td className="py-2 px-2 text-right">
                          {row.notReadyRows.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openList(
                                  `${row.project} — Pending HO (Not Ready)`,
                                  selectedFY,
                                  row.notReadyRows
                                )
                              }
                              className="text-rose-400 font-semibold hover:underline cursor-pointer"
                            >
                              {row.notReadyRows.length}
                            </button>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300 border-r border-[#162033] whitespace-nowrap">
                          {formatCrores(row.notReadyBal)}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-amber-300 whitespace-nowrap">
                          {formatCrores(row.readyBal + row.notReadyBal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                      <td className="py-2 px-3 font-sans border-r border-[#162033]">Total</td>
                      <td className="py-2 px-2 text-right text-emerald-400">
                        {pendingReadyMatrix.reduce((a, r) => a + r.readyRows.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right border-r border-[#162033] whitespace-nowrap">
                        {formatCrores(pendingReadyMatrix.reduce((a, r) => a + r.readyBal, 0))}
                      </td>
                      <td className="py-2 px-2 text-right text-rose-400">
                        {pendingReadyMatrix.reduce((a, r) => a + r.notReadyRows.length, 0)}
                      </td>
                      <td className="py-2 px-2 text-right border-r border-[#162033] whitespace-nowrap">
                        {formatCrores(pendingReadyMatrix.reduce((a, r) => a + r.notReadyBal, 0))}
                      </td>
                      <td className="py-2 px-3 text-right text-amber-300 whitespace-nowrap">
                        {formatCrores(
                          pendingReadyMatrix.reduce((a, r) => a + r.readyBal + r.notReadyBal, 0)
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            <div className="xl:col-span-6 flex flex-col">
              <CumulativeComboChart
                title="Pending Handovers — Ready & Not Ready Status"
                subtitle={`Cumulative monthly counts with balance lines (${effectiveFY})`}
                bottomLabel="Ready"
                topLabel="Not Ready"
                bottomColor="#10B981"
                topColor="#475569"
                balPrimaryLabel="Total Bal."
                balPrimaryColor="#F59E0B"
                balSecondaryLabel="Ready Bal."
                balSecondaryColor="#38BDF8"
                balTertiaryLabel="Not Ready Bal."
                balTertiaryColor="#FB7185"
                points={pendingReadyCombo}
              />
            </div>
          </div>
        </div>
      )}

      {/* DONE & PENDING UNIT LISTS */}
      {(activeTab === 'done' || activeTab === 'pending') && (
        <section className="bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1A253A]">
            <h2 className="text-base font-semibold text-white">
              {activeTab === 'done' ? 'Hand Over Done Units' : 'Hand Over Pending Units'}
            </h2>
            <p className="text-xs text-slate-400">
              Source: {activeTab === 'done' ? 'H.O. (Done)' : 'H.O. (Pending)'} sheet · Click any row for full unit details
            </p>
          </div>
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-left border-collapse min-w-[1100px] text-xs">
              <thead className="sticky top-0 z-10 bg-[#0A111D]">
                <tr className="border-b border-[#1A253A] text-[10.5px] font-medium text-slate-300">
                  <th className="py-2.5 px-3 sticky left-0 bg-[#0A111D] border-r border-[#162033]">Project</th>
                  <th className="py-2.5 px-2.5">Unit</th>
                  <th className="py-2.5 px-2.5">Customer</th>
                  <th className="py-2.5 px-2">Type</th>
                  <th className="py-2.5 px-2">Readiness</th>
                  <th className="py-2.5 px-2">Reg. Date</th>
                  <th className="py-2.5 px-2">HO Docs Prep</th>
                  <th className="py-2.5 px-2">Validated</th>
                  <th className="py-2.5 px-2">Approved</th>
                  <th className="py-2.5 px-2">{activeTab === 'done' ? 'HO Date' : 'Planned Date'}</th>
                  <th className="py-2.5 px-2 text-right">{activeTab === 'done' ? 'Reg→HO Days' : 'Aging Days'}</th>
                  <th className="py-2.5 px-2 text-right">Balance</th>
                  <th className="py-2.5 px-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033]">
                {(activeTab === 'done' ? doneRows : pendingRows).map((r) => {
                  const d = r.details ?? {};
                  const regD = parseAnyDate(d.actualRegDate, r.actualRegDate ?? r.colAVDate);
                  const hoD = parseAnyDate(d.hoActualDate, r.hoDate);
                  const dayCount =
                    activeTab === 'done'
                      ? regD && hoD
                        ? daysBetween(regD, hoD)
                        : null
                      : regD
                        ? Math.max(0, daysBetween(regD, today))
                        : null;
                  return (
                    <tr
                      key={`${r.sourceSheet}-${r.rowNumber}`}
                      onClick={() => setSelectedUnit(r)}
                      className="hover:bg-[#131E33]/75 cursor-pointer"
                    >
                      <td className="py-2 px-3 font-semibold text-white whitespace-nowrap sticky left-0 bg-[#0D1524] border-r border-[#162033]">{r.project}</td>
                      <td className="py-2 px-2.5 font-mono-tabular text-amber-300 whitespace-nowrap">{r.unit || d.unitCode || r.block || '—'}</td>
                      <td className="py-2 px-2.5 text-slate-200 max-w-[180px] truncate" title={r.customerName}>{r.customerName || '—'}</td>
                      <td className="py-2 px-2 text-slate-300 whitespace-nowrap">{getRowUnitType(r)}</td>
                      <td className={`py-2 px-2 whitespace-nowrap ${isRowReady(r) ? 'text-emerald-400' : 'text-amber-300'}`}>{r.unitReadiness || '—'}</td>
                      <td className="py-2 px-2 font-mono-tabular text-slate-300 whitespace-nowrap">{formatShortDate(d.actualRegDate, r.actualRegDate)}</td>
                      <td className="py-2 px-2 font-mono-tabular text-slate-300 whitespace-nowrap">{formatShortDate(d.hoDocPrepDate)}</td>
                      <td className="py-2 px-2 font-mono-tabular text-slate-300 whitespace-nowrap">{formatShortDate(d.hoValidationDate)}</td>
                      <td className="py-2 px-2 font-mono-tabular text-slate-300 whitespace-nowrap">{formatShortDate(d.hoFinalApprovalDate)}</td>
                      <td className={`py-2 px-2 font-mono-tabular whitespace-nowrap ${activeTab === 'done' ? 'text-emerald-400' : 'text-slate-300'}`}>
                        {activeTab === 'done'
                          ? formatShortDate(d.hoActualDate, r.hoDate)
                          : formatShortDate(d.hoPlannedDate)}
                      </td>
                      <td className={`py-2 px-2 text-right font-mono-tabular whitespace-nowrap ${dayCount !== null && dayCount > 90 ? 'text-rose-400 font-semibold' : 'text-slate-300'}`}>
                        {dayCount !== null ? `${dayCount}d` : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-amber-300 whitespace-nowrap">{formatRupeesCompact(r.balanceAmount)}</td>
                      <td className="py-2 px-3 text-slate-400 max-w-[200px] truncate" title={d.hoActualRemarks || d.hoFinalRemarks}>
                        {d.hoActualRemarks || d.hoFinalRemarks || '—'}
                      </td>
                    </tr>
                  );
                })}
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
