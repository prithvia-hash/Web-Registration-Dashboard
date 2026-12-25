import React from 'react';
import { OverviewDatasetState } from '../../hooks/useOverviewDataset';
import {
  getFinancialYearLabel,
  getShortFyRange,
  PORTFOLIO_PROJECT_ORDER,
} from '../../services/googleSheetsOverview';
import { ParsedUnitRow } from '../../types/overview';
import { PageToolbar } from './PageToolbar';
import { DrillDownModal, UnitDetailModal } from './OverviewModals';
import { exportRowsToCsv, unitDedupeKey } from './analyticsUtils';

interface UnitReadinessPageProps {
  data: OverviewDatasetState;
  headerAction?: React.ReactNode;
}

type ReadinessBucket = 'ready' | 'cleaning' | 'not_ready' | 'not_mentioned';
type ReadinessFilterChip = 'ALL' | ReadinessBucket;
type GroupDimension = 'unitType' | 'project' | 'teamMember';
type OuterKind = 'unit_ready' | 'unit_not_ready' | 'not_mentioned';
type MidKind = 'ho_done' | 'ho_pending' | 'ho_without_reg' | 'ip_pending';
type InnerKind = 'inprogress' | 'registration';

interface ReadinessUnitRecord {
  key: string;
  row: ParsedUnitRow;
  project: string;
  unitType: 'Builder' | 'Landlord' | 'AGPA' | 'Mortgage' | 'Other';
  teamMember: string;
  inner: InnerKind;
  mid: MidKind;
  readiness: ReadinessBucket;
  outer: OuterKind;
  isHandedOver: boolean;
  isHandoverPending: boolean;
  isRegistered: boolean;
  isHoWithoutReg: boolean;
}

function classifyReadiness(row: ParsedUnitRow): ReadinessBucket {
  const raw = (row.unitReadiness || '').trim().toLowerCase();
  if (!raw || /^\d+(\.\d+)?$/.test(raw)) return 'not_mentioned';
  if (raw.includes('clean')) return 'cleaning';
  if (/^(yes|y|ready|unit\s*ready)\b/.test(raw)) return 'ready';
  if (/^(no|n|not\s*ready)\b/.test(raw)) return 'not_ready';
  return 'not_mentioned';
}

function getRowUnitType(
  row: ParsedUnitRow
): 'Builder' | 'Landlord' | 'AGPA' | 'Mortgage' | 'Other' {
  const candidates = [row.colPRegType, row.registrationType, row.colPRegTypeRaw, row.registrationTypeRaw];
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

function getTeamMember(row: ParsedUnitRow): string {
  const raw = (row.details?.teamMember || '').trim();
  return raw || 'Unassigned';
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeRingArc(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
): string {
  const clampedSweep = Math.min(359.98, Math.max(0, endDeg - startDeg));
  if (clampedSweep <= 0.01) return '';
  const a0 = startDeg;
  const a1 = startDeg + clampedSweep;
  const largeArc = clampedSweep > 180 ? 1 : 0;

  const p1 = polarToCartesian(cx, cy, rOuter, a0);
  const p2 = polarToCartesian(cx, cy, rOuter, a1);
  const p3 = polarToCartesian(cx, cy, rInner, a1);
  const p4 = polarToCartesian(cx, cy, rInner, a0);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

interface ArcSegment {
  id: string;
  ring: 1 | 2 | 3;
  label: string;
  pathLabel: string;
  count: number;
  startDeg: number;
  endDeg: number;
  rInner: number;
  rOuter: number;
  color: string;
  parentCount: number;
  rows: ParsedUnitRow[];
}

export const UnitReadinessPage: React.FC<UnitReadinessPageProps> = ({
  data,
  headerAction,
}) => {
  const { dataset, selectedFY, setSelectedFY } = data;

  const [projectFilter, setProjectFilter] = React.useState('ALL');
  const [unitTypeFilter, setUnitTypeFilter] = React.useState('ALL');
  const [teamFilter, setTeamFilter] = React.useState('ALL');
  const [readinessChip, setReadinessChip] = React.useState<ReadinessFilterChip>('ALL');
  const [groupBy, setGroupBy] = React.useState<GroupDimension>('project');
  const [hoveredArc, setHoveredArc] = React.useState<ArcSegment | null>(null);
  const [drillDown, setDrillDown] = React.useState<{
    title: string;
    subtitle: string;
    rows: ParsedUnitRow[];
  } | null>(null);
  const [selectedUnit, setSelectedUnit] = React.useState<ParsedUnitRow | null>(null);

  const effectiveFY = selectedFY || 'ALL';

  const matchesFy = React.useCallback(
    (row: ParsedUnitRow): boolean => {
      if (effectiveFY === 'ALL') return true;
      const d = row.colSDate ?? row.expectedRegDate ?? row.actualRegDate ?? row.hoDate;
      if (!d) return false;
      return getFinancialYearLabel(d) === effectiveFY;
    },
    [effectiveFY]
  );

  // Build unified, deduplicated lifecycle + readiness dataset
  const allRecords = React.useMemo<ReadinessUnitRecord[]>(() => {
    if (!dataset) return [];
    const map = new Map<
      string,
      {
        row: ParsedUnitRow;
        score: number;
        inYellowIp: boolean;
        hasReg: boolean;
        isHoDone: boolean;
        isHoPendingSheet: boolean;
        readiness: ReadinessBucket;
      }
    >();

    const ingest = (
      row: ParsedUnitRow,
      source: 'inProgress' | 'completed' | 'handOver' | 'handOverPending'
    ) => {
      if (!row.project || row.project === 'MALABAR GREENS' || row.project === 'HAND OVER COMPLETED UNITS') {
        return;
      }
      if (!matchesFy(row)) return;
      const key = unitDedupeKey(row);
      const isYellow = source === 'inProgress' && row.isYellowColD;
      const hasReg = Boolean(row.colAVDate || row.actualRegDate);
      const isHoDone = source === 'handOver' || Boolean(row.hoDate || row.details?.hoActualDate);
      const isHoPend = source === 'handOverPending';
      const rd = classifyReadiness(row);
      const score =
        (row.details ? Object.keys(row.details).length : 0) +
        (source === 'inProgress' ? 12 : 0) +
        (hasReg ? 6 : 0) +
        (isHoDone ? 4 : 0);

      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          row,
          score,
          inYellowIp: isYellow,
          hasReg,
          isHoDone,
          isHoPendingSheet: isHoPend,
          readiness: rd,
        });
        return;
      }
      if (score > existing.score) {
        existing.row = row;
        existing.score = score;
      }
      if (isYellow) existing.inYellowIp = true;
      if (hasReg) existing.hasReg = true;
      if (isHoDone) existing.isHoDone = true;
      if (isHoPend) existing.isHoPendingSheet = true;
      if (existing.readiness === 'not_mentioned' && rd !== 'not_mentioned') {
        existing.readiness = rd;
      }
    };

    const hasYellow = dataset.yellowHighlightCount > 0;
    for (const r of dataset.rawInProgressRows ?? []) {
      if (hasYellow ? r.isYellowColD || r.colAVDate : true) {
        ingest(r, 'inProgress');
      }
    }
    for (const r of dataset.rawCompletedRows ?? []) ingest(r, 'completed');
    for (const r of dataset.rawHandOverRows ?? []) ingest(r, 'handOver');
    for (const r of dataset.rawHandOverPendingRows ?? []) ingest(r, 'handOverPending');

    const records: ReadinessUnitRecord[] = [];
    for (const [key, acc] of map.entries()) {
      const isHoWithoutReg = acc.isHoDone && !acc.hasReg;
      const isRegistered = acc.hasReg;
      const inner: InnerKind = isRegistered ? 'registration' : 'inprogress';

      let mid: MidKind;
      if (isHoWithoutReg) {
        mid = 'ho_without_reg';
      } else if (acc.isHoDone) {
        mid = 'ho_done';
      } else if (isRegistered || acc.isHoPendingSheet) {
        mid = 'ho_pending';
      } else {
        mid = 'ip_pending';
      }

      const outer: OuterKind =
        acc.readiness === 'ready' || acc.readiness === 'cleaning'
          ? 'unit_ready'
          : acc.readiness === 'not_ready'
            ? 'unit_not_ready'
            : 'not_mentioned';

      records.push({
        key,
        row: acc.row,
        project: acc.row.project,
        unitType: getRowUnitType(acc.row),
        teamMember: getTeamMember(acc.row),
        inner,
        mid,
        readiness: acc.readiness,
        outer,
        isHandedOver: acc.isHoDone,
        isHandoverPending: mid === 'ho_pending' || mid === 'ip_pending',
        isRegistered,
        isHoWithoutReg,
      });
    }
    return records;
  }, [dataset, matchesFy]);

  // Dropdown filter options
  const projectOptions = React.useMemo(() => {
    const present = new Set(allRecords.map((r) => r.project));
    const ordered = PORTFOLIO_PROJECT_ORDER.filter((p) => present.has(p));
    const extras = [...present].filter(
      (p) => !(PORTFOLIO_PROJECT_ORDER as readonly string[]).includes(p)
    );
    return [...ordered, ...extras.sort()];
  }, [allRecords]);

  const teamOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const r of allRecords) {
      if (r.teamMember && r.teamMember !== 'Unassigned') set.add(r.teamMember);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [allRecords]);

  const filteredRecords = React.useMemo(() => {
    return allRecords.filter((r) => {
      if (projectFilter !== 'ALL' && r.project !== projectFilter) return false;
      if (unitTypeFilter !== 'ALL' && r.unitType !== unitTypeFilter) return false;
      if (teamFilter !== 'ALL' && r.teamMember !== teamFilter) return false;
      if (readinessChip !== 'ALL' && r.readiness !== readinessChip) return false;
      return true;
    });
  }, [allRecords, projectFilter, unitTypeFilter, teamFilter, readinessChip]);

  // Top 4 KPI summaries
  const kpis = React.useMemo(() => {
    const readyCleanRows: ParsedUnitRow[] = [];
    const cleaningRows: ParsedUnitRow[] = [];
    const notReadyRows: ParsedUnitRow[] = [];
    const hoDoneRows: ParsedUnitRow[] = [];
    const hoPendingRows: ParsedUnitRow[] = [];
    const hoNoRegRows: ParsedUnitRow[] = [];

    for (const r of filteredRecords) {
      if (r.readiness === 'ready') readyCleanRows.push(r.row);
      else if (r.readiness === 'cleaning') cleaningRows.push(r.row);
      else if (r.readiness === 'not_ready') notReadyRows.push(r.row);

      if (r.isHandedOver) hoDoneRows.push(r.row);
      else hoPendingRows.push(r.row);

      if (r.isHoWithoutReg) hoNoRegRows.push(r.row);
    }

    return {
      unitsReady: [...readyCleanRows, ...cleaningRows],
      readyCleanCount: readyCleanRows.length,
      cleaningCount: cleaningRows.length,
      notReady: notReadyRows,
      hoDone: hoDoneRows,
      hoPending: hoPendingRows,
      hoNoReg: hoNoRegRows,
    };
  }, [filteredRecords]);

  // Build 3-Ring Concentric Sunburst arcs
  // Ring 1 (Inner): Inprogress | Registration
  // Ring 2 (Middle): HO Pending / In Progress, Handover w/o Reg. (under Inprogress) | Handover Done, Handover Pending (under Registration)
  // Ring 3 (Outer): Unit Ready | Unit Not Ready | Not Mentioned (nested inside each Ring 2 arc)
  const sunburst = React.useMemo(() => {
    const total = filteredRecords.length;
    if (total === 0) return { arcs: [] as ArcSegment[], total: 0 };

    const cx = 210;
    const cy = 210;
    const r1In = 52;
    const r1Out = 92;
    const r2In = 95;
    const r2Out = 140;
    const r3In = 143;
    const r3Out = 188;

    const innerDefs: {
      key: InnerKind;
      label: string;
      color: string;
      mids: { key: MidKind; label: string; color: string }[];
    }[] = [
      {
        key: 'registration',
        label: 'Registration',
        color: '#1E40AF', // Deep Royal Blue
        mids: [
          { key: 'ho_done', label: 'Handover Done', color: '#0284C7' }, // Sky/Ocean Blue
          { key: 'ho_pending', label: 'Handover Pending', color: '#0369A1' }, // Deeper Blue
        ],
      },
      {
        key: 'inprogress',
        label: 'Inprogress',
        color: '#5B21B6', // Deep Violet
        mids: [
          { key: 'ip_pending', label: 'Inprogress (HO Pend.)', color: '#7C3AED' }, // Purple
          { key: 'ho_without_reg', label: 'Handover w/o Reg.', color: '#9F1239' }, // Deep Rose
        ],
      },
    ];

    const outerDefs: { key: OuterKind; label: string; color: string }[] = [
      { key: 'unit_ready', label: 'Unit Ready', color: '#10B981' },
      { key: 'unit_not_ready', label: 'Unit Not Ready', color: '#EF4444' },
      { key: 'not_mentioned', label: 'Not Mentioned', color: '#64748B' },
    ];

    const arcs: ArcSegment[] = [];
    let cursor1 = 0;

    for (const innerDef of innerDefs) {
      const innerRecs = filteredRecords.filter((r) => r.inner === innerDef.key);
      if (innerRecs.length === 0) continue;
      const sweep1 = (innerRecs.length / total) * 360;
      const start1 = cursor1;
      const end1 = start1 + sweep1;

      arcs.push({
        id: `r1-${innerDef.key}`,
        ring: 1,
        label: innerDef.label,
        pathLabel: innerDef.label,
        count: innerRecs.length,
        startDeg: start1,
        endDeg: end1,
        rInner: r1In,
        rOuter: r1Out,
        color: innerDef.color,
        parentCount: total,
        rows: innerRecs.map((r) => r.row),
      });

      let cursor2 = start1;
      for (const midDef of innerDef.mids) {
        const midRecs = innerRecs.filter((r) => r.mid === midDef.key);
        if (midRecs.length === 0) continue;
        const sweep2 = (midRecs.length / innerRecs.length) * sweep1;
        const start2 = cursor2;
        const end2 = start2 + sweep2;

        arcs.push({
          id: `r2-${innerDef.key}-${midDef.key}`,
          ring: 2,
          label: midDef.label,
          pathLabel: `${innerDef.label} → ${midDef.label}`,
          count: midRecs.length,
          startDeg: start2,
          endDeg: end2,
          rInner: r2In,
          rOuter: r2Out,
          color: midDef.color,
          parentCount: innerRecs.length,
          rows: midRecs.map((r) => r.row),
        });

        let cursor3 = start2;
        for (const outDef of outerDefs) {
          const outRecs = midRecs.filter((r) => r.outer === outDef.key);
          if (outRecs.length === 0) continue;
          const sweep3 = (outRecs.length / midRecs.length) * sweep2;
          const start3 = cursor3;
          const end3 = start3 + sweep3;

          arcs.push({
            id: `r3-${innerDef.key}-${midDef.key}-${outDef.key}`,
            ring: 3,
            label: outDef.label,
            pathLabel: `${innerDef.label} → ${midDef.label} → ${outDef.label}`,
            count: outRecs.length,
            startDeg: start3,
            endDeg: end3,
            rInner: r3In,
            rOuter: r3Out,
            color: outDef.color,
            parentCount: midRecs.length,
            rows: outRecs.map((r) => r.row),
          });

          cursor3 = end3;
        }
        cursor2 = end2;
      }
      cursor1 = end1;
    }

    return { arcs, total, cx, cy };
  }, [filteredRecords]);

  // Matrix table grouped by Project | Unit Type | Team Member
  const matrixData = React.useMemo(() => {
    interface Bucket {
      label: string;
      readyHoDone: ParsedUnitRow[];
      readyHoPend: ParsedUnitRow[];
      notReadyHoDone: ParsedUnitRow[];
      notReadyHoPend: ParsedUnitRow[];
      cleaningHoDone: ParsedUnitRow[];
      cleaningHoPend: ParsedUnitRow[];
      notMentioned: ParsedUnitRow[];
      all: ParsedUnitRow[];
    }

    const makeBucket = (label: string): Bucket => ({
      label,
      readyHoDone: [],
      readyHoPend: [],
      notReadyHoDone: [],
      notReadyHoPend: [],
      cleaningHoDone: [],
      cleaningHoPend: [],
      notMentioned: [],
      all: [],
    });

    const map = new Map<string, Bucket>();
    if (groupBy === 'project') {
      for (const p of PORTFOLIO_PROJECT_ORDER) map.set(p, makeBucket(p));
    } else if (groupBy === 'unitType') {
      for (const ut of ['Builder', 'Landlord', 'AGPA', 'Mortgage']) {
        map.set(ut, makeBucket(ut));
      }
    }

    const total = makeBucket('Total');

    for (const r of filteredRecords) {
      const key =
        groupBy === 'project'
          ? r.project
          : groupBy === 'unitType'
            ? r.unitType
            : r.teamMember;
      if (!map.has(key)) map.set(key, makeBucket(key));
      const b = map.get(key)!;

      b.all.push(r.row);
      total.all.push(r.row);

      if (r.readiness === 'ready') {
        if (r.isHandedOver) {
          b.readyHoDone.push(r.row);
          total.readyHoDone.push(r.row);
        } else {
          b.readyHoPend.push(r.row);
          total.readyHoPend.push(r.row);
        }
      } else if (r.readiness === 'not_ready') {
        if (r.isHandedOver) {
          b.notReadyHoDone.push(r.row);
          total.notReadyHoDone.push(r.row);
        } else {
          b.notReadyHoPend.push(r.row);
          total.notReadyHoPend.push(r.row);
        }
      } else if (r.readiness === 'cleaning') {
        if (r.isHandedOver) {
          b.cleaningHoDone.push(r.row);
          total.cleaningHoDone.push(r.row);
        } else {
          b.cleaningHoPend.push(r.row);
          total.cleaningHoPend.push(r.row);
        }
      } else {
        b.notMentioned.push(r.row);
        total.notMentioned.push(r.row);
      }
    }

    let rows = [...map.values()];
    if (groupBy === 'project' && projectFilter !== 'ALL') {
      rows = rows.filter((b) => b.label === projectFilter || b.all.length > 0);
    } else if (groupBy === 'teamMember') {
      rows.sort((a, b) => b.all.length - a.all.length);
    } else if (groupBy === 'unitType') {
      rows = rows.filter((b) => b.all.length > 0 || b.label !== 'Other');
    }

    return { rows, total };
  }, [filteredRecords, groupBy, projectFilter]);

  const handleExport = () => {
    const dimHeader =
      groupBy === 'project'
        ? 'Project'
        : groupBy === 'unitType'
          ? 'Unit Type'
          : 'Team Member';
    const headers = [
      dimHeader,
      'Unit Ready - Handover Completed',
      'Unit Ready - Handover Pending',
      'Units Not Ready - Handover Completed',
      'Units Not Ready - Handover Pending',
      'Ready & Cleaning Req. - Handover Completed',
      'Ready & Cleaning Req. - Handover Pending',
      'Not Mentioned',
      'Total',
    ];
    const body = [...matrixData.rows, matrixData.total].map((b) => [
      b.label,
      b.readyHoDone.length,
      b.readyHoPend.length,
      b.notReadyHoDone.length,
      b.notReadyHoPend.length,
      b.cleaningHoDone.length,
      b.cleaningHoPend.length,
      b.notMentioned.length,
      b.all.length,
    ]);
    exportRowsToCsv(`unit-readiness-${groupBy}.csv`, headers, body);
  };

  const openList = (title: string, subtitle: string, rows: ParsedUnitRow[]) => {
    if (rows.length === 0) return;
    setDrillDown({ title, subtitle, rows });
  };

  const fyOptions = dataset?.availableFinancialYears ?? [];
  const fyLabelText =
    effectiveFY === 'ALL'
      ? 'All Financial Years'
      : (() => {
          const r = getShortFyRange(effectiveFY);
          return r ? `FY ${r.startYear}–${String(r.endYear).slice(-2)}` : effectiveFY;
        })();

  const renderClickableCell = (
    rows: ParsedUnitRow[],
    label: string,
    rowLabel: string,
    colorClass: string,
    extraClass = ''
  ) => (
    <td className={`py-2 px-2.5 text-right ${extraClass}`}>
      {rows.length > 0 ? (
        <button
          type="button"
          onClick={() => openList(`${rowLabel} — ${label}`, fyLabelText, rows)}
          className={`font-semibold hover:underline cursor-pointer ${colorClass}`}
        >
          {rows.length}
        </button>
      ) : (
        <span className="text-slate-600">—</span>
      )}
    </td>
  );

  return (
    <div className="space-y-4">
      <PageToolbar
        title="Unit Readiness"
        subtitle={`Three-ring lifecycle breakdown & handover readiness matrix · ${fyLabelText}`}
        availableFinancialYears={fyOptions}
        selectedFY={effectiveFY}
        onSelectFY={setSelectedFY}
        syncMode={data.syncMode}
        isRefreshing={data.isRefreshing}
        onRefresh={data.handleManualRefresh}
        onExportCsv={handleExport}
        headerAction={headerAction}
      />

      {/* Compact Filter Strip */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          aria-label="Filter by Project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="bg-[#0D1524] border border-[#1E2B42] text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">
            All Projects
          </option>
          {projectOptions.map((p) => (
            <option key={p} value={p} className="bg-[#0D1524]">
              {p}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Unit Type"
          value={unitTypeFilter}
          onChange={(e) => setUnitTypeFilter(e.target.value)}
          className="bg-[#0D1524] border border-[#1E2B42] text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">
            All Unit Types
          </option>
          {(['Builder', 'Landlord', 'AGPA', 'Mortgage'] as const).map((ut) => (
            <option key={ut} value={ut} className="bg-[#0D1524]">
              {ut}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Team Member"
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="bg-[#0D1524] border border-[#1E2B42] text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
        >
          <option value="ALL" className="bg-[#0D1524]">
            All Team Members
          </option>
          {teamOptions.map((tm) => (
            <option key={tm} value={tm} className="bg-[#0D1524]">
              {tm}
            </option>
          ))}
        </select>

        {(projectFilter !== 'ALL' || unitTypeFilter !== 'ALL' || teamFilter !== 'ALL' || readinessChip !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setProjectFilter('ALL');
              setUnitTypeFilter('ALL');
              setTeamFilter('ALL');
              setReadinessChip('ALL');
            }}
            className="text-xs text-amber-300 hover:underline cursor-pointer px-1"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => openList('Units Ready', fyLabelText, kpis.unitsReady)}
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-emerald-400/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Units Ready</div>
          <div className="mt-1 text-3xl font-semibold text-emerald-400 font-mono-tabular">
            {kpis.unitsReady.length.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {kpis.readyCleanCount} ready · {kpis.cleaningCount} cleaning req.
          </div>
        </button>

        <button
          type="button"
          onClick={() => openList('Units Not Ready', fyLabelText, kpis.notReady)}
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-rose-500/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Units Not Ready</div>
          <div className="mt-1 text-3xl font-semibold text-rose-400 font-mono-tabular">
            {kpis.notReady.length.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {filteredRecords.length > 0
              ? `${Math.round((kpis.notReady.length / filteredRecords.length) * 100)}% of tracked units`
              : '0% of tracked units'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => openList('Handover Completed', fyLabelText, kpis.hoDone)}
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-sky-400/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Handover Completed</div>
          <div className="mt-1 text-3xl font-semibold text-sky-400 font-mono-tabular">
            {kpis.hoDone.length.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Includes {kpis.hoNoReg.length} w/o registration
          </div>
        </button>

        <button
          type="button"
          onClick={() => openList('Handover Pending', fyLabelText, kpis.hoPending)}
          className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-amber-400/50 rounded-xl px-5 py-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">Handover Pending</div>
          <div className="mt-1 text-3xl font-semibold text-amber-300 font-mono-tabular">
            {kpis.hoPending.length.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {filteredRecords.length > 0
              ? `${Math.round((kpis.hoPending.length / filteredRecords.length) * 100)}% awaiting handover`
              : '0% awaiting handover'}
          </div>
        </button>
      </div>

      {/* Main Content: Left 3-Ring Concentric Donut | Right Grouped Readiness Matrix Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: 3-Ring Concentric Donut / Sunburst Chart */}
        <section className="xl:col-span-5 bg-[#0D1524] border border-[#1E2B42] rounded-xl p-4 flex flex-col gap-3">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-white">
              3-Stage Readiness Donut
            </h2>
            <p className="text-[11px] text-slate-400">
              Inner: Inprogress &amp; Registration · Mid: Handover Status · Outer: Unit Ready / Not Ready
            </p>
          </div>

          {/* Quick Readiness Filter Chips */}
          <div className="flex flex-wrap items-center gap-1 p-0.5 bg-[#080D17] border border-[#1E2B42] rounded-lg text-[11px]">
            {(
              [
                { key: 'ALL', label: 'All' },
                { key: 'ready', label: 'Unit Ready' },
                { key: 'not_ready', label: 'Unit Not Ready' },
                { key: 'cleaning', label: 'Cleaning Req.' },
                { key: 'not_mentioned', label: 'Not Mentioned' },
              ] as const
            ).map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setReadinessChip(chip.key)}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  readinessChip === chip.key
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Interactive SVG Sunburst */}
          <div className="relative flex items-center justify-center">
            {sunburst.total === 0 ? (
              <div className="py-16 text-xs text-slate-400 text-center">
                No matching units found for the selected filters.
              </div>
            ) : (
              <svg
                viewBox="0 0 420 420"
                className="w-full max-w-[400px] h-auto select-none"
                role="img"
                aria-label="Three-ring concentric donut chart for Inprogress and Registration, Handover status, and Unit Readiness"
              >
                {sunburst.arcs.map((arc) => {
                  const d = describeRingArc(
                    210,
                    210,
                    arc.rInner,
                    arc.rOuter,
                    arc.startDeg,
                    arc.endDeg
                  );
                  const sweep = arc.endDeg - arc.startDeg;
                  const midAngle = (arc.startDeg + arc.endDeg) / 2;
                  const labelRadius = (arc.rInner + arc.rOuter) / 2;
                  const lp = polarToCartesian(210, 210, labelRadius, midAngle);
                  const isHovered = hoveredArc?.id === arc.id;
                  const showCount = sweep >= 14;
                  const showInnerText = arc.ring === 1 && sweep >= 36;

                  return (
                    <g
                      key={arc.id}
                      onMouseEnter={() => setHoveredArc(arc)}
                      onMouseLeave={() => setHoveredArc(null)}
                      onClick={() =>
                        openList(arc.pathLabel, `${arc.count} units · ${fyLabelText}`, arc.rows)
                      }
                      className="cursor-pointer transition-opacity duration-150"
                      style={{ opacity: hoveredArc && !isHovered ? 0.52 : 1 }}
                    >
                      <path
                        d={d}
                        fill={arc.color}
                        stroke="#0D1524"
                        strokeWidth={isHovered ? 2.5 : 1.5}
                      />
                      {showInnerText ? (
                        <text
                          x={lp.x}
                          y={lp.y}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="#FFFFFF"
                          fontSize="9.5"
                          fontWeight="600"
                          className="pointer-events-none"
                        >
                          <tspan x={lp.x} dy="-4">
                            {arc.label === 'Registration' ? 'REG' : 'IN PROG'}
                          </tspan>
                          <tspan x={lp.x} dy="11" fontFamily="JetBrains Mono, monospace" fontSize="10">
                            {arc.count}
                          </tspan>
                        </text>
                      ) : showCount ? (
                        <text
                          x={lp.x}
                          y={lp.y}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="#FFFFFF"
                          fontSize={arc.ring === 3 ? '10' : '9.5'}
                          fontWeight="600"
                          fontFamily="JetBrains Mono, monospace"
                          className="pointer-events-none"
                        >
                          {arc.count}
                        </text>
                      ) : null}
                    </g>
                  );
                })}

                {/* Center summary readout */}
                <g className="pointer-events-none">
                  <text
                    x="210"
                    y="204"
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="20"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {hoveredArc ? hoveredArc.count.toLocaleString() : sunburst.total.toLocaleString()}
                  </text>
                  <text
                    x="210"
                    y="222"
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="9.5"
                    fontWeight="500"
                  >
                    {hoveredArc
                      ? `${((hoveredArc.count / sunburst.total) * 100).toFixed(1)}% of total`
                      : 'Total Units'}
                  </text>
                </g>
              </svg>
            )}

            {/* Hover detail readout */}
            {hoveredArc && (
              <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 rounded-lg bg-[#080D17] border border-[#243452] px-3 py-1.5 text-[11px] shadow-xl whitespace-nowrap">
                <div className="font-semibold text-white">{hoveredArc.pathLabel}</div>
                <div className="text-slate-300 font-mono-tabular">
                  {hoveredArc.count} units ·{' '}
                  {((hoveredArc.count / Math.max(1, hoveredArc.parentCount)) * 100).toFixed(1)}% of parent · Click to inspect
                </div>
              </div>
            )}
          </div>

          {/* Structured 3-Ring Legend */}
          <div className="pt-2.5 border-t border-[#162033] space-y-1.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-slate-500 font-semibold w-12 shrink-0">Inner:</span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#1E40AF]" /> Registration
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#5B21B6]" /> Inprogress
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-slate-500 font-semibold w-12 shrink-0">Middle:</span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0284C7]" /> Handover Done
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0369A1]" /> Handover Pending
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#7C3AED]" /> Inprogress (HO Pend.)
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#9F1239]" /> HO w/o Reg.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-slate-500 font-semibold w-12 shrink-0">Outer:</span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#10B981]" /> Unit Ready
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#EF4444]" /> Unit Not Ready
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#64748B]" /> Not Mentioned
              </span>
            </div>
          </div>
        </section>

        {/* Right: Readiness × Handover Matrix Table with Unit Type / Project / Team Member toggles */}
        <section className="xl:col-span-7 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#1A253A] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Readiness vs Handover Matrix
              </h2>
              <p className="text-[11px] text-slate-400">
                Click any count to inspect matching units and full sheet details
              </p>
            </div>

            <div
              className="inline-flex items-center gap-1 p-0.5 bg-[#080D17] border border-[#1E2B42] rounded-lg text-[11px]"
              role="group"
              aria-label="Group readiness matrix by"
            >
              {(
                [
                  { key: 'unitType', label: 'UNIT TYPE' },
                  { key: 'project', label: 'PROJECT' },
                  { key: 'teamMember', label: 'TEAM MEMBER' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setGroupBy(tab.key)}
                  className={`px-2.5 py-1 rounded-md font-semibold tracking-wide transition-colors whitespace-nowrap cursor-pointer ${
                    groupBy === tab.key
                      ? 'bg-rose-700 text-white keep-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[740px]">
              <thead>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-semibold text-slate-200">
                  <th rowSpan={2} className="py-2.5 px-3 border-r border-[#162033]">
                    {groupBy === 'project'
                      ? 'Projects'
                      : groupBy === 'unitType'
                        ? 'Unit Type'
                        : 'Team Member'}
                  </th>
                  <th
                    colSpan={2}
                    className="py-1.5 px-2 text-center border-r border-[#162033] text-emerald-300"
                  >
                    Unit Ready
                  </th>
                  <th
                    colSpan={2}
                    className="py-1.5 px-2 text-center border-r border-[#162033] text-rose-300"
                  >
                    Units Not Ready
                  </th>
                  <th
                    colSpan={2}
                    className="py-1.5 px-2 text-center border-r border-[#162033] text-amber-300"
                  >
                    Ready &amp; Cleaning Required
                  </th>
                  <th rowSpan={2} className="py-2 px-2.5 text-right border-r border-[#162033]">
                    Not Mentioned
                  </th>
                  <th rowSpan={2} className="py-2 px-3 text-right">
                    Total
                  </th>
                </tr>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-400">
                  <th className="py-1.5 px-2 text-right">Handover Completed</th>
                  <th className="py-1.5 px-2 text-right border-r border-[#162033]">
                    Handover Pending
                  </th>
                  <th className="py-1.5 px-2 text-right">Handover Completed</th>
                  <th className="py-1.5 px-2 text-right border-r border-[#162033]">
                    Handover Pending
                  </th>
                  <th className="py-1.5 px-2 text-right">Handover Completed</th>
                  <th className="py-1.5 px-2 text-right border-r border-[#162033]">
                    Handover Pending
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] font-mono-tabular">
                {matrixData.rows.map((row) => (
                  <tr key={row.label} className="hover:bg-[#131E33]/60">
                    <td className="py-2 px-3 font-sans font-semibold text-white border-r border-[#162033] whitespace-nowrap">
                      {row.label}
                    </td>
                    {renderClickableCell(
                      row.readyHoDone,
                      'Unit Ready · HO Completed',
                      row.label,
                      'text-emerald-400'
                    )}
                    {renderClickableCell(
                      row.readyHoPend,
                      'Unit Ready · HO Pending',
                      row.label,
                      'text-emerald-300',
                      'border-r border-[#162033]'
                    )}
                    {renderClickableCell(
                      row.notReadyHoDone,
                      'Not Ready · HO Completed',
                      row.label,
                      'text-rose-400'
                    )}
                    {renderClickableCell(
                      row.notReadyHoPend,
                      'Not Ready · HO Pending',
                      row.label,
                      'text-rose-300',
                      'border-r border-[#162033]'
                    )}
                    {renderClickableCell(
                      row.cleaningHoDone,
                      'Cleaning Req. · HO Completed',
                      row.label,
                      'text-amber-300'
                    )}
                    {renderClickableCell(
                      row.cleaningHoPend,
                      'Cleaning Req. · HO Pending',
                      row.label,
                      'text-amber-200',
                      'border-r border-[#162033]'
                    )}
                    {renderClickableCell(
                      row.notMentioned,
                      'Not Mentioned',
                      row.label,
                      'text-slate-300',
                      'border-r border-[#162033]'
                    )}
                    {renderClickableCell(row.all, 'All Units', row.label, 'text-white')}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold font-mono-tabular text-white">
                  <td className="py-2.5 px-3 font-sans border-r border-[#162033]">Total</td>
                  {renderClickableCell(
                    matrixData.total.readyHoDone,
                    'Unit Ready · HO Completed',
                    'All',
                    'text-emerald-400'
                  )}
                  {renderClickableCell(
                    matrixData.total.readyHoPend,
                    'Unit Ready · HO Pending',
                    'All',
                    'text-emerald-300',
                    'border-r border-[#162033]'
                  )}
                  {renderClickableCell(
                    matrixData.total.notReadyHoDone,
                    'Not Ready · HO Completed',
                    'All',
                    'text-rose-400'
                  )}
                  {renderClickableCell(
                    matrixData.total.notReadyHoPend,
                    'Not Ready · HO Pending',
                    'All',
                    'text-rose-300',
                    'border-r border-[#162033]'
                  )}
                  {renderClickableCell(
                    matrixData.total.cleaningHoDone,
                    'Cleaning Req. · HO Completed',
                    'All',
                    'text-amber-300'
                  )}
                  {renderClickableCell(
                    matrixData.total.cleaningHoPend,
                    'Cleaning Req. · HO Pending',
                    'All',
                    'text-amber-200',
                    'border-r border-[#162033]'
                  )}
                  {renderClickableCell(
                    matrixData.total.notMentioned,
                    'Not Mentioned',
                    'All',
                    'text-slate-300',
                    'border-r border-[#162033]'
                  )}
                  {renderClickableCell(
                    matrixData.total.all,
                    'All Units',
                    'All',
                    'text-white'
                  )}
                </tr>
              </tfoot>
            </table>
          </div>

          {kpis.hoNoReg.length > 0 && (
            <div className="px-4 py-2.5 bg-[#0A111D] border-t border-[#162033] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-400">
                Includes{' '}
                <strong className="text-rose-300 font-mono-tabular">
                  {kpis.hoNoReg.length}
                </strong>{' '}
                units handed over without registration date (shown in the middle ring of the donut chart).
              </span>
              <button
                type="button"
                onClick={() =>
                  openList('Handover Without Registration', fyLabelText, kpis.hoNoReg)
                }
                className="text-rose-300 hover:underline font-medium cursor-pointer"
              >
                View {kpis.hoNoReg.length} units
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Overview-style Drill Down & Unit Detail Modals */}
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
