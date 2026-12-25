import React from 'react';
import { Calendar, RefreshCw, Download } from 'lucide-react';
import { SyncMode } from '../../hooks/useOverviewDataset';

interface PageToolbarProps {
  title: string;
  subtitle: string;
  availableFinancialYears: string[];
  selectedFY: string;
  onSelectFY: (fy: string) => void;
  syncMode: SyncMode;
  isRefreshing: boolean;
  onRefresh: () => void;
  onExportCsv?: () => void;
  exportLabel?: string;
  headerAction?: React.ReactNode;
}

export const PageToolbar: React.FC<PageToolbarProps> = ({
  title,
  subtitle,
  availableFinancialYears,
  selectedFY,
  onSelectFY,
  syncMode,
  isRefreshing,
  onRefresh,
  onExportCsv,
  exportLabel = 'Export CSV',
  headerAction,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
          {title}
        </h1>
        <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
          {subtitle}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0D1524] border border-[#1E2B42]">
          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <select
            value={selectedFY}
            onChange={(e) => onSelectFY(e.target.value)}
            aria-label="Filter by financial year"
            className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none cursor-pointer pr-1"
          >
            <option value="ALL" className="bg-[#0D1524] text-slate-100">
              All Years
            </option>
            {availableFinancialYears.map((fy) => (
              <option key={fy} value={fy} className="bg-[#0D1524] text-slate-100">
                {fy}
              </option>
            ))}
          </select>
        </div>

        {onExportCsv && (
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0D1524] border border-[#1E2B42] hover:border-[#2E4266] text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{exportLabel}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Refresh Google Sheet data"
          title={
            syncMode === 'public-live' || syncMode === 'oauth-live'
              ? 'Refresh live sheet'
              : 'Retry sync'
          }
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0D1524] border border-[#1E2B42] hover:border-[#2E4266] text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>

        {headerAction}
      </div>
    </div>
  );
};
