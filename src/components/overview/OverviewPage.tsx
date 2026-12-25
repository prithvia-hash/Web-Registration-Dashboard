import React from 'react';
import {
  RefreshCw,
  Calendar,
  LogOut,
  AlertCircle,
} from 'lucide-react';
import {
  computeExpectedBucketRanges,
  computeOverviewMetrics,
  formatCrores,
  getFinancialYearLabel,
  getLatestInProgressStage,
} from '../../services/googleSheetsOverview';
import {
  ExpectedBucketKey,
  HorizontalTypeBarRow,
  ParsedUnitRow,
} from '../../types/overview';
import { BarInBarChart } from './BarInBarChart';
import { HorizontalStackedChart } from './HorizontalStackedChart';
import { RegisteredComboChart } from './RegisteredComboChart';
import {
  DrillDownModal,
  HandOverWithoutRegModal,
  OnHoldModal,
} from './OverviewModals';
import { OverviewDatasetState } from '../../hooks/useOverviewDataset';

interface DrillDownState {
  title: string;
  subtitle?: string;
  rows: ParsedUnitRow[];
}

interface OverviewPageProps {
  data: OverviewDatasetState;
  headerAction?: React.ReactNode;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ data, headerAction }) => {
  const {
    dataset,
    syncMode,
    isLoading,
    isRefreshing,
    fetchError,
    requiresPublicSharing,
    autoRefreshEnabled,
    setAutoRefreshEnabled,
    selectedFY,
    setSelectedFY,
    token,
    isSigningIn,
    authNotice,
    handleManualRefresh,
    handleSignIn,
    handleSignOut,
  } = data;

  const [drillDown, setDrillDown] = React.useState<DrillDownState | null>(null);
  const [showOnHoldModal, setShowOnHoldModal] = React.useState(false);
  const [showWithoutRegModal, setShowWithoutRegModal] = React.useState(false);

  const computed = React.useMemo(() => {
    if (!dataset) return null;
    const effectiveChartFy =
      selectedFY === 'ALL'
        ? dataset.availableFinancialYears[0] || 'April 2026–March 2027 FY'
        : selectedFY;
    return computeOverviewMetrics(
      dataset,
      selectedFY,
      effectiveChartFy,
      effectiveChartFy
    );
  }, [dataset, selectedFY]);

  const inProgressStageShares = React.useMemo(() => {
    const empty = {
      fssPrepared: '0%',
      crmManager: '0%',
      accountsApproved: '0%',
      cfoSigned: '0%',
      validation: '0%',
      clientApproval: '0%',
      provisionalNocAndFinalDeed: '0%',
      readyForReg: '0%',
      sumLabel: '0%',
    };
    if (!computed || computed.inProgressTotal.totalCount === 0) return empty;

    const t = computed.inProgressTotal;
    const total = t.totalCount;
    const keys = [
      'fssPrepared',
      'crmManager',
      'accountsApproved',
      'cfoSigned',
      'validation',
      'clientApproval',
      'provisionalNocAndFinalDeed',
      'readyForReg',
    ] as const;
    const counts = [
      t.fssPrepared,
      t.crmManager,
      t.accountsApproved,
      t.cfoSigned,
      t.validation,
      t.clientApproval,
      t.provisionalNocAndFinalDeed,
      t.readyCount,
    ];

    // Work in tenths of a percent so small buckets (e.g. 1 / 201 = 0.5%) never hide as 0%
    const rawTenths = counts.map((c) => (c / total) * 1000);
    const floors = rawTenths.map((v) => Math.floor(v));
    const countSum = counts.reduce((acc, v) => acc + v, 0);

    if (countSum === total) {
      let remainder = 1000 - floors.reduce((acc, v) => acc + v, 0);
      const order = rawTenths
        .map((v, idx) => ({ idx, frac: v - floors[idx] }))
        .sort((a, b) => b.frac - a.frac);
      for (let i = 0; i < order.length && remainder > 0; i += 1) {
        floors[order[i].idx] += 1;
        remainder -= 1;
      }
    }

    const fmt = (tenths: number) =>
      tenths % 10 === 0 ? `${tenths / 10}%` : `${(tenths / 10).toFixed(1)}%`;

    const result = { ...empty };
    keys.forEach((k, idx) => {
      result[k] = fmt(floors[idx]);
    });
    const sumTenths = floors.reduce((acc, v) => acc + v, 0);
    result.sumLabel = fmt(sumTenths);
    return result;
  }, [computed]);

  const chartFyOptions = React.useMemo(() => {
    const base = ['April 2026–March 2027 FY', 'April 2025–March 2026 FY'];
    if (!dataset) return base;
    return Array.from(new Set([...dataset.availableFinancialYears, ...base]));
  }, [dataset]);

  const pct = (part: number, total: number): string =>
    total > 0 ? `${Math.round((part / total) * 100)}%` : '0%';

  const liveBuckets = React.useMemo(() => computeExpectedBucketRanges(new Date()), []);

  const openExpectedDrill = (
    project: string,
    bucketKey: ExpectedBucketKey | 'total',
    readiness: 'ready' | 'notReady' | 'all'
  ) => {
    if (!computed) return;
    const range = liveBuckets.find((r) => r.key === bucketKey);
    const matches = computed.drillDownPool.expected.filter((row) => {
      if (project !== 'Total' && row.project !== project) return false;
      if (readiness !== 'all') {
        const isExplicitNotReady =
          row.isUnitNotReady !== undefined
            ? row.isUnitNotReady
            : /^no\b|^not\s*ready\b/i.test((row.unitReadiness || '').trim());
        if (readiness === 'ready' && !row.isUnitReady) return false;
        if (readiness === 'notReady' && !isExplicitNotReady) return false;
      }
      if (bucketKey !== 'total' && range) {
        if (range.start.getTime() > range.end.getTime()) return false;
        const d = row.colSDate ?? row.expectedRegDate;
        if (!d) return false;
        const t = new Date(
          d.getFullYear(),
          d.getMonth(),
          d.getDate()
        ).getTime();
        if (t < range.start.getTime() || t > range.end.getTime()) return false;
      }
      return true;
    });
    setDrillDown({
      title: `Expected Registrations — ${project}`,
      subtitle: `${range ? range.label : 'All Active Units'} · ${
        readiness === 'ready'
          ? 'Unit Ready'
          : readiness === 'notReady'
            ? 'Not Ready'
            : 'All Statuses'
      }`,
      rows: matches,
    });
  };

  const openTypeDrill = (
    type: HorizontalTypeBarRow['type'],
    timeframe: ExpectedBucketKey | 'all'
  ) => {
    if (!dataset) return;
    const activeRanges =
      timeframe === 'all'
        ? liveBuckets.filter((r) => r.start.getTime() <= r.end.getTime())
        : liveBuckets.filter(
            (r) => r.key === timeframe && r.start.getTime() <= r.end.getTime()
          );
    const pool = [...dataset.rawInProgressRows, ...dataset.rawCompletedRows];
    const matches =
      activeRanges.length === 0
        ? []
        : pool.filter((row) => {
            if (selectedFY !== 'ALL') {
              if (!row.colSDate) return false;
              if (getFinancialYearLabel(row.colSDate) !== selectedFY) return false;
            }
            if (row.colPRegType !== type) return false;
            if (!row.colSDate) return false;
            const t = new Date(
              row.colSDate.getFullYear(),
              row.colSDate.getMonth(),
              row.colSDate.getDate()
            ).getTime();
            return activeRanges.some(
              (range) => t >= range.start.getTime() && t <= range.end.getTime()
            );
          });
    const selectedRange =
      timeframe === 'all'
        ? undefined
        : liveBuckets.find((r) => r.key === timeframe);
    setDrillDown({
      title: `Expected by Registration Type — ${type}`,
      subtitle:
        timeframe === 'all'
          ? 'All Upcoming Periods'
          : `${selectedRange?.label ?? timeframe} (${selectedRange?.rangeLabel ?? ''})`,
      rows: matches,
    });
  };

  const openKpiDrill = (
    kind: 'booked' | 'inProgress' | 'registered' | 'handOver'
  ) => {
    if (!computed) return;
    const fySubtitle = selectedFY === 'ALL' ? 'All financial years' : selectedFY;
    if (kind === 'booked') {
      setDrillDown({
        title: 'Total Booked Units',
        subtitle: `In Progress + Registered · ${fySubtitle}`,
        rows: [
          ...computed.drillDownPool.inProgress,
          ...computed.drillDownPool.registered,
        ],
      });
    } else if (kind === 'inProgress') {
      setDrillDown({
        title: 'In Progress Units',
        subtitle: `Active pipeline units · ${fySubtitle}`,
        rows: computed.drillDownPool.inProgress,
      });
    } else if (kind === 'registered') {
      setDrillDown({
        title: 'Registered Units',
        subtitle: fySubtitle,
        rows: computed.drillDownPool.registered,
      });
    } else {
      setDrillDown({
        title: 'Hand Over Units',
        subtitle: `Completed handovers · ${fySubtitle}`,
        rows: computed.drillDownPool.handOver,
      });
    }
  };

  const openInProgressDrill = (
    project: string,
    label: string,
    predicate: (r: ParsedUnitRow) => boolean
  ) => {
    if (!computed) return;
    const rows = computed.drillDownPool.inProgress.filter(
      (r) =>
        (project === 'Portfolio Total' || project === 'Total' || r.project === project) &&
        predicate(r)
    );
    setDrillDown({
      title: `${project} — ${label}`,
      subtitle: 'In Progress',
      rows,
    });
  };

  const openRegisteredDrill = (
    project: string,
    label: string,
    predicate: (r: ParsedUnitRow) => boolean
  ) => {
    if (!computed) return;
    const rows = computed.drillDownPool.registered.filter(
      (r) =>
        (project === 'Total' || project === 'Portfolio Total' || r.project === project) &&
        predicate(r)
    );
    setDrillDown({
      title: `${project} — ${label}`,
      subtitle: 'Registered Units',
      rows,
    });
  };

  const openHandOverDrill = (
    project: string,
    label: string,
    predicate: (r: ParsedUnitRow) => boolean,
    source: 'done' | 'pending' | 'all' = 'done'
  ) => {
    if (!computed) return;
    const pool =
      source === 'pending'
        ? computed.drillDownPool.handOverPending ?? []
        : source === 'all'
          ? [
              ...computed.drillDownPool.handOver,
              ...(computed.drillDownPool.handOverPending ?? []),
            ]
          : computed.drillDownPool.handOver;
    const rows = pool.filter(
      (r) =>
        (project === 'Portfolio Total' || project === 'Total' || r.project === project) &&
        predicate(r)
    );
    setDrillDown({
      title: `${project} — ${label}`,
      subtitle:
        source === 'pending'
          ? 'H.O. (Pending)'
          : source === 'all'
            ? 'H.O. (Done) + H.O. (Pending)'
            : 'H.O. (Done)',
      rows,
    });
  };

  const openUnitTypeAllDrill = (project: string) => {
    if (!computed) return;
    const matchesProject = (r: ParsedUnitRow) =>
      project === 'Total' || r.project === project;
    setDrillDown({
      title: `${project} — Total Units`,
      subtitle: 'In Progress + Registered',
      rows: [
        ...computed.drillDownPool.inProgress.filter(matchesProject),
        ...computed.drillDownPool.registered.filter(matchesProject),
      ],
    });
  };

  const matchesMonthKey = (d: Date | null, monthKey: string): boolean => {
    if (!d) return false;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return key === monthKey;
  };

  const openMonthlyExpectedVsActualDrill = (
    monthKey: string,
    monthLabel: string,
    series: 'outer' | 'inner'
  ) => {
    if (!dataset) return;
    const rows =
      series === 'outer'
        ? dataset.rawInProgressRows.filter((r) =>
            matchesMonthKey(r.expectedRegDate, monthKey)
          )
        : [...dataset.rawInProgressRows, ...dataset.rawCompletedRows].filter((r) =>
            matchesMonthKey(r.actualRegDate, monthKey)
          );
    setDrillDown({
      title:
        series === 'outer'
          ? `Expected Reg Date — ${monthLabel}`
          : `Actual Registrations — ${monthLabel}`,
      subtitle:
        series === 'outer'
          ? 'Expected Reg Date (Col S)'
          : 'Actual Reg Date (Col AV)',
      rows,
    });
  };

  const openMonthlyRegVsHoDrill = (
    monthKey: string,
    monthLabel: string,
    series: 'outer' | 'inner'
  ) => {
    if (!dataset) return;
    const rows =
      series === 'outer'
        ? [...dataset.rawInProgressRows, ...dataset.rawCompletedRows].filter((r) =>
            matchesMonthKey(r.actualRegDate, monthKey)
          )
        : dataset.rawHandOverRows.filter((r) =>
            matchesMonthKey(r.hoDate, monthKey)
          );
    setDrillDown({
      title:
        series === 'outer'
          ? `Registrations — ${monthLabel}`
          : `Hand Overs — ${monthLabel}`,
      subtitle:
        series === 'outer'
          ? 'Registrations by Reg Date (Col AV)'
          : 'Hand Overs by HO Date (Col BR)',
      rows,
    });
  };

  const openCumulativeRegisteredMonthDrill = (
    monthKey: string,
    monthLabel: string,
    filter: 'all' | 'ready' | 'notReady'
  ) => {
    if (!computed) return;
    const rows = computed.drillDownPool.registered.filter((r) => {
      if (filter === 'ready' && !r.isUnitReady) return false;
      if (filter === 'notReady' && r.isUnitReady) return false;
      const d = r.actualRegDate ?? r.colAVDate ?? r.colSDate;
      if (!d) return false;
      const dt = d instanceof Date ? d : new Date(String(d));
      if (Number.isNaN(dt.getTime())) return false;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      return key <= monthKey;
    });
    const filterLabel =
      filter === 'ready'
        ? 'Unit Ready'
        : filter === 'notReady'
          ? 'Unit Not Ready'
          : 'Total Registered';
    setDrillDown({
      title: `Cumulative Registered — ${filterLabel}`,
      subtitle: `Through ${monthLabel}`,
      rows,
    });
  };

  // --- First Load (checking public live feed, no login prompt) ---
  if (syncMode === 'checking' && !dataset) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 bg-[#0D1524] border border-[#1E2B42] rounded-xl"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-4 h-72 bg-[#0D1524] border border-[#1E2B42] rounded-xl" />
          <div className="xl:col-span-8 h-72 bg-[#0D1524] border border-[#1E2B42] rounded-xl" />
        </div>
        <div className="h-80 bg-[#0D1524] border border-[#1E2B42] rounded-xl" />
      </div>
    );
  }

  // --- Only shown when the sheet is restricted AND no snapshot exists yet ---
  if (!dataset && syncMode === 'needs-access') {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4">
        {authNotice && (
          <div className="px-4 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 max-w-md text-center">
            {authNotice}
          </div>
        )}

        <button
          type="button"
          onClick={handleSignIn}
          disabled={isSigningIn}
          className="gsi-material-button"
        >
          <div className="gsi-material-button-state" />
          <div className="gsi-material-button-content-wrapper">
            <div className="gsi-material-button-icon">
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="block w-5 h-5"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
                <path fill="none" d="M0 0h48v48H0z" />
              </svg>
            </div>
            <span className="gsi-material-button-contents">
              {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
            </span>
          </div>
        </button>

        {requiresPublicSharing && (
          <p className="text-xs text-slate-400 text-center max-w-md">
            Tip: Set your Google Sheet sharing to <strong className="text-slate-200">Anyone with the link (Viewer)</strong> so everyone can view live auto-updated data with no sign-in.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* FY Dropdown (Default April 2026–March 2027 FY) */}
          <label className="relative inline-flex items-center">
            <Calendar
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <select
              aria-label="Filter by Financial Year"
              value={selectedFY}
              onChange={(e) => setSelectedFY(e.target.value)}
              className="pl-8 pr-7 py-2 text-xs font-medium bg-[#0D1524] border border-[#1E2B42] hover:border-[#2E4266] rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
            >
              <option value="ALL" className="bg-[#0D1524]">
                All Years
              </option>
              {chartFyOptions.map((fy) => (
                <option key={fy} value={fy} className="bg-[#0D1524]">
                  {fy}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setAutoRefreshEnabled((p) => !p)}
            className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoRefreshEnabled
                ? 'bg-[#122638] border-sky-500/40 text-sky-200'
                : 'bg-[#0D1524] border-[#1E2B42] text-slate-400 hover:text-white'
            }`}
          >
            Auto-sync: {autoRefreshEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing || isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0D1524] border border-[#1E2B42] hover:border-[#2E4266] text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-400' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          {syncMode === 'cached' && requiresPublicSharing && !token && (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 text-amber-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isSigningIn ? 'Syncing...' : 'Sync Sheet'}</span>
            </button>
          )}

          {token && syncMode === 'oauth-live' && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0D1524] border border-[#1E2B42] hover:border-rose-500/50 text-slate-300 hover:text-rose-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Disconnect Google account"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          )}
        </div>

        {headerAction && (
          <div className="shrink-0 flex items-center gap-2 ml-auto">
            {headerAction}
          </div>
        )}
      </div>

      {/* Inline error only when a sync actually fails */}
      {(fetchError || authNotice) && (
        <div className="bg-rose-500/10 border border-rose-500/35 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-rose-200">
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-rose-400"
              aria-hidden="true"
            />
            <span>{fetchError ?? authNotice}</span>
          </div>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="px-3 py-1.5 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Live Populated Dashboard */}
      {computed && dataset && (
        <div className="space-y-3.5">
          <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
            Registration Dashboard
          </h1>

          {/* 1. Four Top KPI Cards (A+B, A, B, Hand Over) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => openKpiDrill('booked')}
              className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-slate-500 hover:bg-[#111B2E] rounded-xl px-5 py-4 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <div className="text-xs text-slate-400">Total Booked Units</div>
              <div className="mt-1.5 text-2xl sm:text-3xl font-bold text-white font-mono-tabular">
                {computed.kpis.totalBookedUnits.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                In Progress + Registered
              </div>
            </button>

            <button
              type="button"
              onClick={() => openKpiDrill('inProgress')}
              className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-amber-400/50 hover:bg-[#111B2E] rounded-xl px-5 py-4 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <div className="text-xs text-slate-400">In Progress</div>
              <div className="mt-1.5 text-2xl sm:text-3xl font-bold text-amber-300 font-mono-tabular">
                {computed.kpis.inProgressUnits.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                Active pipeline units
              </div>
            </button>

            <button
              type="button"
              onClick={() => openKpiDrill('registered')}
              className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-sky-400/50 hover:bg-[#111B2E] rounded-xl px-5 py-4 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <div className="text-xs text-slate-400">Registered Units</div>
              <div className="mt-1.5 text-2xl sm:text-3xl font-bold text-sky-300 font-mono-tabular">
                {computed.kpis.registeredUnits.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {selectedFY === 'ALL' ? 'All financial years' : selectedFY}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openKpiDrill('handOver')}
              className="text-left bg-[#0D1524] border border-[#1E2B42] hover:border-emerald-400/50 hover:bg-[#111B2E] rounded-xl px-5 py-4 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <div className="text-xs text-slate-400">Hand Over Units</div>
              <div className="mt-1.5 text-2xl sm:text-3xl font-bold text-emerald-300 font-mono-tabular">
                {computed.kpis.handOverUnits.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                Completed handovers
              </div>
            </button>
          </div>

          {/* 2. Expected Registrations: Horizontal Stacked Chart + Table */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
            <div className="xl:col-span-4 flex flex-col">
              <HorizontalStackedChart
                data={computed.expectedByType}
                onSelectType={openTypeDrill}
              />
            </div>

            <section className="xl:col-span-8 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-[#1A253A] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white tracking-tight">
                    Expected Registrations
                  </h2>
                  <p className="text-xs text-slate-400">
                    Click any count to inspect unit readiness and stage reached
                  </p>
                </div>
                <span className="text-xs text-slate-400 font-mono-tabular">
                  {computed.expectedTotal.total.ready + computed.expectedTotal.total.notReady}{' '}
                  units
                </span>
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse min-w-[760px]">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[11px] font-medium text-slate-300">
                      <th rowSpan={2} className="py-2.5 px-3 border-r border-[#162033]">
                        Project
                      </th>
                      {liveBuckets.map((b) => (
                        <th
                          key={b.key}
                          colSpan={2}
                          className="py-2 px-2 text-center border-r border-[#162033]"
                        >
                          <div>{b.label}</div>
                          <div className="text-[10px] font-normal text-slate-500">
                            {b.rangeLabel}
                          </div>
                        </th>
                      ))}
                      <th colSpan={2} className="py-2 px-2 text-center">
                        Total
                      </th>
                    </tr>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-400">
                      {liveBuckets.map((b) => (
                        <React.Fragment key={`${b.key}-sub`}>
                          <th className="py-1.5 px-2 text-right text-emerald-300/90">
                            Unit Ready
                          </th>
                          <th className="py-1.5 px-2 text-right border-r border-[#162033] text-amber-300/90">
                            Not Ready
                          </th>
                        </React.Fragment>
                      ))}
                      <th className="py-1.5 px-2 text-right text-emerald-300/90">
                        Unit Ready
                      </th>
                      <th className="py-1.5 px-2 text-right text-amber-300/90">
                        Not Ready
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] text-xs tabular-nums">
                    {computed.expectedRows.map((row) => (
                      <tr key={row.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2.5 px-3 font-semibold text-white whitespace-nowrap border-r border-[#162033]">
                          <button
                            type="button"
                            onClick={() => openExpectedDrill(row.project, 'total', 'all')}
                            className="hover:underline text-left cursor-pointer disabled:no-underline disabled:cursor-default"
                            disabled={row.total.ready + row.total.notReady === 0}
                          >
                            {row.project}
                          </button>
                        </td>
                        {liveBuckets.map((b) => (
                          <React.Fragment key={`${row.project}-${b.key}`}>
                            <td className="py-2 px-2 text-right font-mono-tabular">
                              <button
                                type="button"
                                onClick={() =>
                                  openExpectedDrill(row.project, b.key, 'ready')
                                }
                                className="hover:underline text-emerald-300 cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                                disabled={row[b.key].ready === 0}
                              >
                                {row[b.key].ready}
                              </button>
                            </td>
                            <td className="py-2 px-2 text-right font-mono-tabular border-r border-[#162033]">
                              <button
                                type="button"
                                onClick={() =>
                                  openExpectedDrill(row.project, b.key, 'notReady')
                                }
                                className="hover:underline text-amber-300 cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                                disabled={row[b.key].notReady === 0}
                              >
                                {row[b.key].notReady}
                              </button>
                            </td>
                          </React.Fragment>
                        ))}
                        <td className="py-2 px-2 text-right font-mono-tabular font-semibold text-emerald-300">
                          <button
                            type="button"
                            onClick={() =>
                              openExpectedDrill(row.project, 'total', 'ready')
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600"
                            disabled={row.total.ready === 0}
                          >
                            {row.total.ready}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular font-semibold text-amber-300">
                          <button
                            type="button"
                            onClick={() =>
                              openExpectedDrill(row.project, 'total', 'notReady')
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600"
                            disabled={row.total.notReady === 0}
                          >
                            {row.total.notReady}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold text-white tabular-nums">
                      <td className="py-2.5 px-3 border-r border-[#162033]">
                        <button
                          type="button"
                          onClick={() => openExpectedDrill('Total', 'total', 'all')}
                          className="hover:underline cursor-pointer"
                        >
                          Total
                        </button>
                      </td>
                      {liveBuckets.map((b) => (
                        <React.Fragment key={`total-${b.key}`}>
                          <td className="py-2.5 px-2 text-right font-mono-tabular text-emerald-300">
                            <button
                              type="button"
                              disabled={computed.expectedTotal[b.key].ready === 0}
                              onClick={() => openExpectedDrill('Total', b.key, 'ready')}
                              className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                            >
                              {computed.expectedTotal[b.key].ready}
                            </button>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-tabular text-amber-300 border-r border-[#162033]">
                            <button
                              type="button"
                              disabled={computed.expectedTotal[b.key].notReady === 0}
                              onClick={() => openExpectedDrill('Total', b.key, 'notReady')}
                              className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                            >
                              {computed.expectedTotal[b.key].notReady}
                            </button>
                          </td>
                        </React.Fragment>
                      ))}
                      <td className="py-2.5 px-2 text-right font-mono-tabular text-emerald-300">
                        <button
                          type="button"
                          disabled={computed.expectedTotal.total.ready === 0}
                          onClick={() => openExpectedDrill('Total', 'total', 'ready')}
                          className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                        >
                          {computed.expectedTotal.total.ready}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular text-amber-300">
                        <button
                          type="button"
                          disabled={computed.expectedTotal.total.notReady === 0}
                          onClick={() => openExpectedDrill('Total', 'total', 'notReady')}
                          className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                        >
                          {computed.expectedTotal.total.notReady}
                        </button>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>

          {/* 3. Unified Partitioned Table: Inprogress units - Under Approval/Stages | -> Units Ready for Registration */}
          <section className="bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-[#1A253A] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white tracking-tight">
                  Inprogress units - Under Approval/Stages &amp; Units Ready for Registration
                </h2>
                <p className="text-xs text-slate-400">
                  Units completing Stamp Duty (Col AR) move across the divider into Units Ready for Registration
                </p>
              </div>
              <div className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                <span>Under Approval/Stages</span>
                <span className="mx-1.5 text-slate-400 font-bold" aria-hidden="true">
                  →
                </span>
                <span className="text-slate-200 font-semibold">
                  Units Ready for Registration
                </span>
              </div>
            </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse min-w-[1080px]">
                <thead>
                  {/* Row 1: Clear Section Partition Band */}
                  <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[11px] font-semibold tracking-wide text-slate-200">
                    <th colSpan={10} className="py-2 px-3 text-left">
                      Inprogress units - Under Approval/Stages
                    </th>
                    <th
                      colSpan={3}
                      className="py-2 px-3 text-center border-l-2 border-emerald-500/60"
                    >
                      Units Ready for Registration
                    </th>
                  </tr>
                  {/* Row 2: Stage Groups */}
                  <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-medium text-slate-300">
                    <th rowSpan={2} className="py-2 px-3 border-r border-[#162033]">
                      Project
                    </th>
                    <th
                      rowSpan={2}
                      className="py-2 px-2 text-right border-r border-[#162033]"
                    >
                      Total Count
                    </th>
                    <th
                      colSpan={4}
                      className="py-1.5 px-2 text-center border-r border-[#162033]"
                    >
                      Final Summary Sheet
                    </th>
                    <th
                      colSpan={2}
                      className="py-1.5 px-2 text-center border-r border-[#162033]"
                    >
                      Draft Sale Deed
                    </th>
                    <th
                      rowSpan={2}
                      className="py-2 px-2 text-center border-r border-[#162033]"
                    >
                      Provisional NOC &amp; Final Sale Deed
                    </th>
                    <th rowSpan={2} className="py-2 px-2 text-center">
                      Stamp Duty Paid
                    </th>
                    <th
                      rowSpan={2}
                      className="py-2 px-2.5 text-right border-l-2 border-emerald-500/60"
                    >
                      Ready Count
                    </th>
                    <th rowSpan={2} className="py-2 px-2.5 text-right">
                      % Ready
                    </th>
                    <th rowSpan={2} className="py-2 px-3 text-right">
                      Balance
                    </th>
                  </tr>
                  {/* Row 3: Individual Stage Columns */}
                  <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-400">
                    <th className="py-1.5 px-2 text-right">FSS Prepared</th>
                    <th className="py-1.5 px-2 text-right">CRM Manager</th>
                    <th className="py-1.5 px-2 text-right">Accounts Approved</th>
                    <th className="py-1.5 px-2 text-right border-r border-[#162033]">
                      CEO Signed
                    </th>
                    <th className="py-1.5 px-2 text-right">Validation</th>
                    <th className="py-1.5 px-2 text-right border-r border-[#162033]">
                      Client Approval
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#162033] text-xs tabular-nums">
                  {computed.inProgressRows.map((row) => {
                    const rowReadyPct =
                      row.totalCount > 0
                        ? `${((row.readyCount / row.totalCount) * 100)
                            .toFixed(1)
                            .replace(/\.0$/, '')}%`
                        : '0%';
                    return (
                      <tr key={row.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2.5 px-3 font-semibold text-white whitespace-nowrap border-r border-[#162033]">
                          <button
                            type="button"
                            disabled={row.totalCount === 0}
                            onClick={() =>
                              openInProgressDrill(row.project, 'All In Progress', () => true)
                            }
                            className="hover:underline text-left cursor-pointer disabled:cursor-default disabled:no-underline"
                          >
                            {row.project}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular font-semibold text-white border-r border-[#162033]">
                          <button
                            type="button"
                            disabled={row.totalCount === 0}
                            onClick={() =>
                              openInProgressDrill(row.project, 'All In Progress', () => true)
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600"
                          >
                            {row.totalCount}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300">
                          {row.fssPrepared ? (
                            <button
                              type="button"
                              onClick={() =>
                                openInProgressDrill(row.project, 'FSS Prepared', (r) => getLatestInProgressStage(r) === 'fssPrepared')
                              }
                              className="hover:underline hover:text-white cursor-pointer"
                            >
                              {row.fssPrepared}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300">
                          {row.crmManager ? (
                            <button
                              type="button"
                              onClick={() =>
                                openInProgressDrill(row.project, 'CRM Manager', (r) => getLatestInProgressStage(r) === 'crmManager')
                              }
                              className="hover:underline hover:text-white cursor-pointer"
                            >
                              {row.crmManager}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300">
                          {row.accountsApproved ? (
                            <button
                              type="button"
                              onClick={() =>
                                openInProgressDrill(row.project, 'Accounts Approved', (r) => getLatestInProgressStage(r) === 'accountsApproved')
                              }
                              className="hover:underline hover:text-white cursor-pointer"
                            >
                              {row.accountsApproved}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300 border-r border-[#162033]">
                          {row.cfoSigned ? (
                            <button
                              type="button"
                              onClick={() =>
                                openInProgressDrill(row.project, 'Approved by CEO Signature', (r) => getLatestInProgressStage(r) === 'cfoSigned')
                              }
                              className="hover:underline hover:text-white cursor-pointer"
                            >
                              {row.cfoSigned}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300">
                          {row.validation ? (
                            <button
                              type="button"
                              onClick={() =>
                                openInProgressDrill(row.project, 'Validation', (r) => getLatestInProgressStage(r) === 'validation')
                              }
                              className="hover:underline hover:text-white cursor-pointer"
                            >
                              {row.validation}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300 border-r border-[#162033]">
                          {row.clientApproval ? (
                            <button
                              type="button"
                              onClick={() =>
                                openInProgressDrill(row.project, 'Client Approval', (r) => getLatestInProgressStage(r) === 'clientApproval')
                              }
                              className="hover:underline hover:text-white cursor-pointer"
                            >
                              {row.clientApproval}
                            </button>
                          ) : ''}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300 border-r border-[#162033]">
                          {row.provisionalNocAndFinalDeed ? (
                            <button
                              type="button"
                              onClick={() =>
                                openInProgressDrill(row.project, 'Provisional NOC & Final Sale Deed', (r) => getLatestInProgressStage(r) === 'provisionalNocAndFinalDeed')
                              }
                              className="hover:underline hover:text-white cursor-pointer"
                            >
                              {row.provisionalNocAndFinalDeed}
                            </button>
                          ) : ''}
                        </td>
                        <td
                          className="py-2 px-2 text-right font-mono-tabular text-slate-500"
                          title="Completed Stamp Duty units are counted in Ready Count"
                        />
                        {/* Partitioned Right Half: Units Ready for Registration */}
                        <td className="py-2 px-2.5 text-right font-mono-tabular text-slate-300 border-l-2 border-emerald-500/60">
                          <button
                            type="button"
                            disabled={row.readyCount === 0}
                            onClick={() =>
                              openInProgressDrill(
                                row.project,
                                'Ready for Registration',
                                (r) => getLatestInProgressStage(r) === 'stampDutyPaid'
                              )
                            }
                            className="hover:underline hover:text-white cursor-pointer disabled:text-slate-600 disabled:cursor-default disabled:hover:text-slate-600"
                          >
                            {row.readyCount}
                          </button>
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono-tabular text-slate-300">
                          <button
                            type="button"
                            disabled={row.readyCount === 0}
                            onClick={() =>
                              openInProgressDrill(
                                row.project,
                                'Ready for Registration',
                                (r) => getLatestInProgressStage(r) === 'stampDutyPaid'
                              )
                            }
                            className="hover:underline hover:text-white cursor-pointer disabled:text-slate-600 disabled:cursor-default disabled:no-underline"
                          >
                            {rowReadyPct}
                          </button>
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-slate-300 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={row.readyCount === 0}
                            onClick={() =>
                              openInProgressDrill(
                                row.project,
                                'Ready for Registration',
                                (r) => getLatestInProgressStage(r) === 'stampDutyPaid'
                              )
                            }
                            className="hover:underline hover:text-white cursor-pointer disabled:text-slate-600 disabled:cursor-default disabled:no-underline"
                          >
                            {formatCrores(row.readyBalance)}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold text-white tabular-nums">
                    <td className="py-2.5 px-3 border-r border-[#162033]">
                      <button
                        type="button"
                        onClick={() =>
                          openInProgressDrill('Total', 'All In Progress', () => true)
                        }
                        className="hover:underline cursor-pointer"
                      >
                        Total
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular border-r border-[#162033]">
                      <button
                        type="button"
                        disabled={computed.inProgressTotal.totalCount === 0}
                        onClick={() =>
                          openInProgressDrill('Total', 'All In Progress', () => true)
                        }
                        className="hover:underline cursor-pointer disabled:text-slate-600"
                      >
                        {computed.inProgressTotal.totalCount}
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular">
                      <button
                        type="button"
                        disabled={computed.inProgressTotal.fssPrepared === 0}
                        onClick={() =>
                          openInProgressDrill('Total', 'FSS Prepared', (r) => getLatestInProgressStage(r) === 'fssPrepared')
                        }
                        className="hover:underline cursor-pointer disabled:text-slate-600"
                      >
                        {computed.inProgressTotal.fssPrepared}
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular">
                      <button
                        type="button"
                        disabled={computed.inProgressTotal.crmManager === 0}
                        onClick={() =>
                          openInProgressDrill('Total', 'CRM Manager', (r) => getLatestInProgressStage(r) === 'crmManager')
                        }
                        className="hover:underline cursor-pointer disabled:text-slate-600"
                      >
                        {computed.inProgressTotal.crmManager}
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular">
                      <button
                        type="button"
                        disabled={computed.inProgressTotal.accountsApproved === 0}
                        onClick={() =>
                          openInProgressDrill('Total', 'Accounts Approved', (r) => getLatestInProgressStage(r) === 'accountsApproved')
                        }
                        className="hover:underline cursor-pointer disabled:text-slate-600"
                      >
                        {computed.inProgressTotal.accountsApproved}
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular border-r border-[#162033]">
                      <button
                        type="button"
                        disabled={computed.inProgressTotal.cfoSigned === 0}
                        onClick={() =>
                          openInProgressDrill('Total', 'Approved by CEO Signature', (r) => getLatestInProgressStage(r) === 'cfoSigned')
                        }
                        className="hover:underline cursor-pointer disabled:text-slate-600"
                      >
                        {computed.inProgressTotal.cfoSigned}
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular">
                      <button
                        type="button"
                        disabled={computed.inProgressTotal.validation === 0}
                        onClick={() =>
                          openInProgressDrill('Total', 'Validation', (r) => getLatestInProgressStage(r) === 'validation')
                        }
                        className="hover:underline cursor-pointer disabled:text-slate-600"
                      >
                        {computed.inProgressTotal.validation}
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular border-r border-[#162033]">
                      <button
                        type="button"
                        disabled={computed.inProgressTotal.clientApproval === 0}
                        onClick={() =>
                          openInProgressDrill('Total', 'Client Approval', (r) => getLatestInProgressStage(r) === 'clientApproval')
                        }
                        className="hover:underline cursor-pointer disabled:text-slate-600"
                      >
                        {computed.inProgressTotal.clientApproval}
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular border-r border-[#162033]">
                      <button
                        type="button"
                        disabled={computed.inProgressTotal.provisionalNocAndFinalDeed === 0}
                        onClick={() =>
                          openInProgressDrill('Total', 'Provisional NOC & Final Sale Deed', (r) => getLatestInProgressStage(r) === 'provisionalNocAndFinalDeed')
                        }
                        className="hover:underline cursor-pointer disabled:text-slate-600"
                      >
                        {computed.inProgressTotal.provisionalNocAndFinalDeed}
                      </button>
                    </td>
                    <td
                      className="py-2.5 px-2 text-right font-mono-tabular text-slate-500"
                      title="Completed Stamp Duty units are counted in Ready Count"
                    >
                      0
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono-tabular border-l-2 border-emerald-500/60">
                      <button
                        type="button"
                        disabled={computed.inProgressTotal.readyCount === 0}
                        onClick={() =>
                          openInProgressDrill(
                            'Total',
                            'Ready for Registration',
                            (r) => getLatestInProgressStage(r) === 'stampDutyPaid'
                          )
                        }
                        className="hover:underline cursor-pointer disabled:text-slate-600"
                      >
                        {computed.inProgressTotal.readyCount}
                      </button>
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono-tabular">
                      {inProgressStageShares.readyForReg}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular whitespace-nowrap">
                      <button
                        type="button"
                        disabled={computed.inProgressTotal.readyCount === 0}
                        onClick={() =>
                          openInProgressDrill(
                            'Total',
                            'Ready for Registration',
                            (r) => getLatestInProgressStage(r) === 'stampDutyPaid'
                          )
                        }
                        className="hover:underline cursor-pointer disabled:text-slate-600"
                      >
                        {formatCrores(computed.inProgressTotal.readyBalance)}
                      </button>
                    </td>
                  </tr>
                  <tr className="bg-[#080D17] border-t border-[#162033] text-[11px] text-amber-300 font-mono-tabular">
                    <td className="py-1.5 px-3 font-sans text-slate-400 border-r border-[#162033]">
                      % Share
                    </td>
                    <td className="py-1.5 px-2 text-right font-semibold text-white border-r border-[#162033]">
                      100%
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      {inProgressStageShares.fssPrepared}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      {inProgressStageShares.crmManager}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      {inProgressStageShares.accountsApproved}
                    </td>
                    <td className="py-1.5 px-2 text-right border-r border-[#162033]">
                      {inProgressStageShares.cfoSigned}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      {inProgressStageShares.validation}
                    </td>
                    <td className="py-1.5 px-2 text-right border-r border-[#162033]">
                      {inProgressStageShares.clientApproval}
                    </td>
                    <td className="py-1.5 px-2 text-right border-r border-[#162033]">
                      {inProgressStageShares.provisionalNocAndFinalDeed}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      0%
                    </td>
                    <td
                      colSpan={2}
                      className="py-1.5 px-2.5 text-right border-l-2 border-emerald-500/60"
                    >
                      {inProgressStageShares.readyForReg}
                    </td>
                    <td className="py-1.5 px-3 text-right font-sans text-[10.5px] font-semibold text-white whitespace-nowrap">
                      Total: {inProgressStageShares.sumLabel}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="px-4 py-2.5 border-t border-[#1A253A] bg-[#080D17]">
              <button
                type="button"
                onClick={() => setShowOnHoldModal(true)}
                className="text-xs font-semibold text-amber-300 hover:text-amber-200 hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                On Hold List
              </button>
            </div>
          </section>

          {/* 4. Registration Unit breakdown + Monthly Expected vs Actual Registrations */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
            <section className="xl:col-span-5 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-[#1A253A]">
                <h2 className="text-base font-semibold text-white tracking-tight">
                  Registration Unit breakdown
                </h2>
                <p className="text-xs text-slate-400">
                  Completed registrations vs. In Progress approvals &amp; readiness
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse min-w-[460px]">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-medium text-slate-300">
                      <th rowSpan={2} className="py-2 px-3 border-r border-[#162033]">
                        Project Name
                      </th>
                      <th
                        rowSpan={2}
                        className="py-2 px-2 text-right border-r border-[#162033]"
                      >
                        Total Count
                      </th>
                      <th
                        colSpan={2}
                        className="py-1.5 px-2 text-center border-r border-[#162033]"
                      >
                        Registrations
                      </th>
                      <th colSpan={2} className="py-1.5 px-2 text-center">
                        In Progress
                      </th>
                    </tr>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-400">
                      <th className="py-1.5 px-2 text-right">Count</th>
                      <th className="py-1.5 px-3 text-right border-r border-[#162033]">
                        Balance
                      </th>
                      <th className="py-1.5 px-2 text-right">Under Approvals</th>
                      <th className="py-1.5 px-2 text-right">Ready for Reg.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] text-xs tabular-nums">
                    {computed.unitTypeRows.map((row) => (
                      <tr key={row.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2.5 px-3 font-medium text-white whitespace-nowrap border-r border-[#162033]">
                          <button
                            type="button"
                            disabled={row.totalCount === 0}
                            onClick={() => openUnitTypeAllDrill(row.project)}
                            className="hover:underline text-left cursor-pointer disabled:cursor-default disabled:no-underline"
                          >
                            {row.project}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-white border-r border-[#162033]">
                          <button
                            type="button"
                            disabled={row.totalCount === 0}
                            onClick={() => openUnitTypeAllDrill(row.project)}
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.totalCount}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-sky-300">
                          <button
                            type="button"
                            disabled={row.registeredCount === 0}
                            onClick={() =>
                              openRegisteredDrill(row.project, 'Registered', () => true)
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.registeredCount}
                          </button>
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-slate-200 whitespace-nowrap border-r border-[#162033]">
                          <button
                            type="button"
                            disabled={row.registeredCount === 0}
                            onClick={() =>
                              openRegisteredDrill(row.project, 'Registered Balance', () => true)
                            }
                            className="hover:underline cursor-pointer disabled:cursor-default disabled:no-underline"
                          >
                            {formatCrores(row.registeredBalance)}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-amber-300">
                          <button
                            type="button"
                            disabled={row.underApprovals === 0}
                            onClick={() =>
                              openInProgressDrill(
                                row.project,
                                'Under Approvals',
                                (r) => getLatestInProgressStage(r) !== 'stampDutyPaid'
                              )
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.underApprovals}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-emerald-300">
                          <button
                            type="button"
                            disabled={row.readyForRegistration === 0}
                            onClick={() =>
                              openInProgressDrill(
                                row.project,
                                'Ready for Registration',
                                (r) => getLatestInProgressStage(r) === 'stampDutyPaid'
                              )
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.readyForRegistration}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold text-white tabular-nums">
                      <td className="py-2.5 px-3 border-r border-[#162033]">
                        <button
                          type="button"
                          onClick={() => openUnitTypeAllDrill('Total')}
                          className="hover:underline cursor-pointer"
                        >
                          Total
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular border-r border-[#162033]">
                        <button
                          type="button"
                          onClick={() => openUnitTypeAllDrill('Total')}
                          className="hover:underline cursor-pointer"
                        >
                          {computed.unitTypeTotal.totalCount}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular text-sky-300">
                        <button
                          type="button"
                          disabled={computed.unitTypeTotal.registeredCount === 0}
                          onClick={() =>
                            openRegisteredDrill('Total', 'Registered', () => true)
                          }
                          className="hover:underline cursor-pointer disabled:text-slate-600"
                        >
                          {computed.unitTypeTotal.registeredCount}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-amber-300 whitespace-nowrap border-r border-[#162033]">
                        <button
                          type="button"
                          disabled={computed.unitTypeTotal.registeredCount === 0}
                          onClick={() =>
                            openRegisteredDrill('Total', 'Registered Balance', () => true)
                          }
                          className="hover:underline cursor-pointer"
                        >
                          {formatCrores(computed.unitTypeTotal.registeredBalance)}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular text-amber-300">
                        <button
                          type="button"
                          disabled={computed.unitTypeTotal.underApprovals === 0}
                          onClick={() =>
                            openInProgressDrill(
                              'Total',
                              'Under Approvals',
                              (r) => getLatestInProgressStage(r) !== 'stampDutyPaid'
                            )
                          }
                          className="hover:underline cursor-pointer disabled:text-slate-600"
                        >
                          {computed.unitTypeTotal.underApprovals}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular text-emerald-300">
                        <button
                          type="button"
                          disabled={computed.unitTypeTotal.readyForRegistration === 0}
                          onClick={() =>
                            openInProgressDrill(
                              'Total',
                              'Ready for Registration',
                              (r) => getLatestInProgressStage(r) === 'stampDutyPaid'
                            )
                          }
                          className="hover:underline cursor-pointer disabled:text-slate-600"
                        >
                          {computed.unitTypeTotal.readyForRegistration}
                        </button>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            <div className="xl:col-span-7 flex flex-col">
              <BarInBarChart
                title="Monthly Expected vs Actual Registrations"
                subtitle="Bar-in-Bar · Expected Reg Date (Col S) vs Actual Reg Date (Col AV)"
                outerLabel="Expected Reg Date (Outer Bar)"
                innerLabel="Actual Registrations (Inside Bar)"
                outerTotal={computed.monthlyExpectedTotal}
                innerTotal={computed.monthlyActualTotal}
                data={computed.monthlyExpectedVsActual}
                colorTheme="expected"
                onSelectMonth={openMonthlyExpectedVsActualDrill}
              />
            </div>
          </div>

          {/* 5. Registered Units Breakup Table + Combo Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
            <section className="xl:col-span-6 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-[#1A253A] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white tracking-tight">
                    Registered Units Breakup
                  </h2>
                  <p className="text-xs text-slate-400">
                    Readiness, balances, and handover status across registered units
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowWithoutRegModal(true)}
                  className="px-3 py-1.5 text-xs font-medium bg-[#17243C] hover:bg-[#1F3150] border border-[#2C4064] text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Handed Over Without Registration (
                  {computed.handedOverWithoutRegUnits.length})
                </button>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse min-w-[660px]">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-medium text-slate-300">
                      <th rowSpan={2} className="py-2 px-3 border-r border-[#162033]">
                        Project Name
                      </th>
                      <th
                        colSpan={2}
                        className="py-1.5 px-2 text-center border-r border-[#162033]"
                      >
                        Total Registered
                      </th>
                      <th
                        colSpan={2}
                        className="py-1.5 px-2 text-center border-r border-[#162033]"
                      >
                        Unit Ready
                      </th>
                      <th
                        colSpan={2}
                        className="py-1.5 px-2 text-center border-r border-[#162033]"
                      >
                        Unit Not Ready
                      </th>
                      <th rowSpan={2} className="py-2 px-2 text-right">
                        % Handed Over
                      </th>
                      <th rowSpan={2} className="py-2 px-3 text-right">
                        Ready for H.O
                      </th>
                    </tr>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10px] font-medium text-slate-400">
                      <th className="py-1.5 px-2 text-right">Count</th>
                      <th className="py-1.5 px-2 text-right border-r border-[#162033]">
                        Balance
                      </th>
                      <th className="py-1.5 px-2 text-right">Count</th>
                      <th className="py-1.5 px-2 text-right border-r border-[#162033]">
                        Balance
                      </th>
                      <th className="py-1.5 px-2 text-right">Count</th>
                      <th className="py-1.5 px-2 text-right border-r border-[#162033]">
                        Balance
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] text-xs tabular-nums">
                    {computed.registeredBreakupRows.map((row) => (
                      <tr key={row.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2.5 px-3 font-medium text-white whitespace-nowrap border-r border-[#162033]">
                          <button
                            type="button"
                            disabled={row.totalCount === 0}
                            onClick={() =>
                              openRegisteredDrill(row.project, 'Total Registered', () => true)
                            }
                            className="hover:underline text-left cursor-pointer disabled:cursor-default disabled:no-underline"
                          >
                            {row.project}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-white">
                          <button
                            type="button"
                            disabled={row.totalCount === 0}
                            onClick={() =>
                              openRegisteredDrill(row.project, 'Total Registered', () => true)
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.totalCount}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300 border-r border-[#162033] whitespace-nowrap">
                          <button
                            type="button"
                            disabled={row.totalCount === 0}
                            onClick={() =>
                              openRegisteredDrill(row.project, 'Total Registered', () => true)
                            }
                            className="hover:underline cursor-pointer disabled:cursor-default disabled:no-underline"
                          >
                            {formatCrores(row.totalBalance)}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-emerald-300">
                          <button
                            type="button"
                            disabled={row.readyCount === 0}
                            onClick={() =>
                              openRegisteredDrill(row.project, 'Unit Ready', (r) => r.isUnitReady)
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.readyCount}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300 border-r border-[#162033] whitespace-nowrap">
                          <button
                            type="button"
                            disabled={row.readyCount === 0}
                            onClick={() =>
                              openRegisteredDrill(row.project, 'Unit Ready', (r) => r.isUnitReady)
                            }
                            className="hover:underline cursor-pointer disabled:cursor-default disabled:no-underline"
                          >
                            {formatCrores(row.readyBalance)}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-amber-300">
                          <button
                            type="button"
                            disabled={row.notReadyCount === 0}
                            onClick={() =>
                              openRegisteredDrill(row.project, 'Unit Not Ready', (r) => !r.isUnitReady)
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.notReadyCount}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300 border-r border-[#162033] whitespace-nowrap">
                          <button
                            type="button"
                            disabled={row.notReadyCount === 0}
                            onClick={() =>
                              openRegisteredDrill(row.project, 'Unit Not Ready', (r) => !r.isUnitReady)
                            }
                            className="hover:underline cursor-pointer disabled:cursor-default disabled:no-underline"
                          >
                            {formatCrores(row.notReadyBalance)}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-300">
                          <button
                            type="button"
                            disabled={row.handedOverCount === 0}
                            onClick={() =>
                              openRegisteredDrill(row.project, 'Handed Over', (r) => r.isHandedOver)
                            }
                            className="hover:underline cursor-pointer disabled:cursor-default disabled:no-underline"
                          >
                            {row.handedOverPct}%
                          </button>
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-sky-300">
                          <button
                            type="button"
                            disabled={row.readyForHandOver === 0}
                            onClick={() =>
                              openRegisteredDrill(
                                row.project,
                                'Ready for H.O',
                                (r) => r.isUnitReady && !r.isHandedOver
                              )
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.readyForHandOver}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold text-white tabular-nums">
                      <td className="py-2.5 px-3 border-r border-[#162033]">
                        <button
                          type="button"
                          onClick={() =>
                            openRegisteredDrill('Total', 'Total Registered', () => true)
                          }
                          className="hover:underline cursor-pointer"
                        >
                          Total
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular">
                        <button
                          type="button"
                          onClick={() =>
                            openRegisteredDrill('Total', 'Total Registered', () => true)
                          }
                          className="hover:underline cursor-pointer"
                        >
                          {computed.registeredBreakupTotal.totalCount}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular border-r border-[#162033] whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            openRegisteredDrill('Total', 'Total Registered', () => true)
                          }
                          className="hover:underline cursor-pointer"
                        >
                          {formatCrores(computed.registeredBreakupTotal.totalBalance)}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular text-emerald-300">
                        <button
                          type="button"
                          disabled={computed.registeredBreakupTotal.readyCount === 0}
                          onClick={() =>
                            openRegisteredDrill('Total', 'Unit Ready', (r) => r.isUnitReady)
                          }
                          className="hover:underline cursor-pointer disabled:text-slate-600"
                        >
                          {computed.registeredBreakupTotal.readyCount}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular border-r border-[#162033] whitespace-nowrap">
                        <button
                          type="button"
                          disabled={computed.registeredBreakupTotal.readyCount === 0}
                          onClick={() =>
                            openRegisteredDrill('Total', 'Unit Ready', (r) => r.isUnitReady)
                          }
                          className="hover:underline cursor-pointer"
                        >
                          {formatCrores(computed.registeredBreakupTotal.readyBalance)}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular text-amber-300">
                        <button
                          type="button"
                          disabled={computed.registeredBreakupTotal.notReadyCount === 0}
                          onClick={() =>
                            openRegisteredDrill('Total', 'Unit Not Ready', (r) => !r.isUnitReady)
                          }
                          className="hover:underline cursor-pointer disabled:text-slate-600"
                        >
                          {computed.registeredBreakupTotal.notReadyCount}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular border-r border-[#162033] whitespace-nowrap">
                        <button
                          type="button"
                          disabled={computed.registeredBreakupTotal.notReadyCount === 0}
                          onClick={() =>
                            openRegisteredDrill('Total', 'Unit Not Ready', (r) => !r.isUnitReady)
                          }
                          className="hover:underline cursor-pointer"
                        >
                          {formatCrores(computed.registeredBreakupTotal.notReadyBalance)}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular">
                        <button
                          type="button"
                          disabled={computed.registeredBreakupTotal.handedOverCount === 0}
                          onClick={() =>
                            openRegisteredDrill('Total', 'Handed Over', (r) => r.isHandedOver)
                          }
                          className="hover:underline cursor-pointer"
                        >
                          {computed.registeredBreakupTotal.handedOverPct}%
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-sky-300">
                        <button
                          type="button"
                          disabled={computed.registeredBreakupTotal.readyForHandOver === 0}
                          onClick={() =>
                            openRegisteredDrill(
                              'Total',
                              'Ready for H.O',
                              (r) => r.isUnitReady && !r.isHandedOver
                            )
                          }
                          className="hover:underline cursor-pointer disabled:text-slate-600"
                        >
                          {computed.registeredBreakupTotal.readyForHandOver}
                        </button>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            <div className="xl:col-span-6 flex flex-col">
              <RegisteredComboChart
                rows={computed.drillDownPool.registered}
                selectedFY={selectedFY}
                onSelectMonth={openCumulativeRegisteredMonthDrill}
              />
            </div>
          </div>

          {/* 6. Handed Over Table + Monthly Registrations vs Hand Overs */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
            <section className="xl:col-span-5 bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-[#1A253A]">
                <h2 className="text-base font-semibold text-white tracking-tight">
                  Handed Over
                </h2>
                <p className="text-xs text-slate-400">
                  Completion status across all projects
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse min-w-[420px]">
                  <thead>
                    <tr className="bg-[#0A111D] border-b border-[#1A253A] text-[10.5px] font-medium text-slate-400">
                      <th className="py-2.5 px-3">Project</th>
                      <th className="py-2.5 px-2 text-right">Total</th>
                      <th className="py-2.5 px-2 text-right">Handover Completed</th>
                      <th className="py-2.5 px-2 text-right">Handover Pending</th>
                      <th className="py-2.5 px-3 text-right">Without Reg.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162033] text-xs tabular-nums">
                    {computed.handedOverRows.map((row) => (
                      <tr key={row.project} className="hover:bg-[#131E33]/60">
                        <td className="py-2.5 px-3 font-medium text-white whitespace-nowrap">
                          <button
                            type="button"
                            disabled={row.total === 0}
                            onClick={() => openHandOverDrill(row.project, 'All Handed Over & Pending', () => true, 'all')}
                            className="hover:underline text-left cursor-pointer disabled:cursor-default disabled:no-underline"
                          >
                            {row.project}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-white">
                          <button
                            type="button"
                            disabled={row.total === 0}
                            onClick={() => openHandOverDrill(row.project, 'All Handed Over & Pending', () => true, 'all')}
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.total}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-emerald-300">
                          <button
                            type="button"
                            disabled={row.completed === 0}
                            onClick={() =>
                              openHandOverDrill(row.project, 'Handover Completed', (r) => r.isHandedOver, 'done')
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.completed}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-amber-300">
                          <button
                            type="button"
                            disabled={row.pending === 0}
                            onClick={() =>
                              openHandOverDrill(row.project, 'Handover Pending', () => true, 'pending')
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.pending}
                          </button>
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-slate-300">
                          <button
                            type="button"
                            disabled={row.withoutRegistration === 0}
                            onClick={() =>
                              openHandOverDrill(row.project, 'Without Registration', (r) => !r.actualRegDate, 'done')
                            }
                            className="hover:underline cursor-pointer disabled:text-slate-600 disabled:cursor-default"
                          >
                            {row.withoutRegistration}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A111D] border-t border-[#24334D] text-xs font-semibold text-white tabular-nums">
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => openHandOverDrill('Portfolio Total', 'All Handed Over & Pending', () => true, 'all')}
                          className="hover:underline cursor-pointer"
                        >
                          Portfolio Total
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular">
                        <button
                          type="button"
                          disabled={computed.handedOverTotal.total === 0}
                          onClick={() => openHandOverDrill('Portfolio Total', 'All Handed Over & Pending', () => true, 'all')}
                          className="hover:underline cursor-pointer disabled:text-slate-600"
                        >
                          {computed.handedOverTotal.total}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular text-emerald-300">
                        <button
                          type="button"
                          disabled={computed.handedOverTotal.completed === 0}
                          onClick={() =>
                            openHandOverDrill('Portfolio Total', 'Handover Completed', (r) => r.isHandedOver, 'done')
                          }
                          className="hover:underline cursor-pointer disabled:text-slate-600"
                        >
                          {computed.handedOverTotal.completed}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tabular text-amber-300">
                        <button
                          type="button"
                          disabled={computed.handedOverTotal.pending === 0}
                          onClick={() =>
                            openHandOverDrill('Portfolio Total', 'Handover Pending', () => true, 'pending')
                          }
                          className="hover:underline cursor-pointer disabled:text-slate-600"
                        >
                          {computed.handedOverTotal.pending}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-300">
                        <button
                          type="button"
                          disabled={computed.handedOverTotal.withoutRegistration === 0}
                          onClick={() =>
                            openHandOverDrill('Portfolio Total', 'Without Registration', (r) => !r.actualRegDate, 'done')
                          }
                          className="hover:underline cursor-pointer disabled:text-slate-600"
                        >
                          {computed.handedOverTotal.withoutRegistration}
                        </button>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            <div className="xl:col-span-7 flex flex-col">
              <BarInBarChart
                title="Monthly Registrations vs Hand Overs"
                subtitle="Bar-in-Bar · Registrations by Reg Date vs Hand Overs by HO Date"
                outerLabel="Registrations (Outer Bar)"
                innerLabel="Hand Overs (Inside Bar)"
                outerTotal={computed.monthlyRegTotal}
                innerTotal={computed.monthlyHoTotal}
                data={computed.monthlyRegVsHandOver}
                colorTheme="handover"
                onSelectMonth={openMonthlyRegVsHoDrill}
              />
            </div>
          </div>
        </div>
      )}

      {/* Interactive Modals */}
      {drillDown && (
        <DrillDownModal
          title={drillDown.title}
          subtitle={drillDown.subtitle}
          rows={drillDown.rows}
          onClose={() => setDrillDown(null)}
        />
      )}

      {showOnHoldModal && computed && (
        <OnHoldModal
          rows={computed.onHoldUnits}
          onClose={() => setShowOnHoldModal(false)}
        />
      )}

      {showWithoutRegModal && computed && (
        <HandOverWithoutRegModal
          rows={computed.handedOverWithoutRegUnits}
          onClose={() => setShowWithoutRegModal(false)}
        />
      )}
    </div>
  );
};
