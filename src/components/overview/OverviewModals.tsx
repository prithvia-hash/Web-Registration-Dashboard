import React from 'react';
import { X, Search, ExternalLink, RefreshCw, ArrowLeft } from 'lucide-react';
import {
  OVERVIEW_SPREADSHEET_URL,
  ParsedUnitRow,
  SheetTabMeta,
  TabMapping,
} from '../../types/overview';
import { formatCrores } from '../../services/googleSheetsOverview';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-5xl',
}) => {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[88vh] flex flex-col bg-[#0D1524] border border-[#243452] rounded-xl overflow-hidden shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#1A253A] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-white tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-400 tabular-nums">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close window"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#172338] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
};

function formatDetailAmount(raw: string | undefined): string {
  if (!raw) return '';
  const cleaned = raw.trim();
  if (!cleaned) return '';
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const num = Number(cleaned);
    if (Number.isFinite(num)) {
      return num.toLocaleString('en-IN');
    }
  }
  return cleaned;
}

interface DetailField {
  label: string;
  value: string;
  mono?: boolean;
}

const DetailSectionCard: React.FC<{
  title?: string;
  fields: DetailField[];
}> = ({ title, fields }) => (
  <div className="space-y-1">
    {title && (
      <h3 className="text-[11px] font-semibold tracking-wide text-slate-300 px-0.5">
        {title}
      </h3>
    )}
    <div className="border border-[#243452] rounded-md overflow-hidden bg-[#080D17]">
      <table className="w-full border-collapse text-xs">
        <tbody className="divide-y divide-[#1A253A]">
          {fields.map((f) => (
            <tr key={f.label}>
              <td className="w-[44%] py-1.5 px-2.5 font-medium text-slate-400 bg-[#0A111D] border-r border-[#1A253A] align-top">
                {f.label}
              </td>
              <td
                className={`py-1.5 px-2.5 text-white break-words align-top ${
                  f.mono ? 'font-mono-tabular' : ''
                }`}
              >
                {f.value || <span className="text-slate-600">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

interface UnitDetailModalProps {
  row: ParsedUnitRow;
  onBack: () => void;
  onClose: () => void;
}

export const UnitDetailModal: React.FC<UnitDetailModalProps> = ({
  row,
  onBack,
  onClose,
}) => {
  const d = row.details ?? {};
  const val = (key: string, fallback = '') => d[key] || fallback;
  const displayUnitCode = val('unitCode', row.block || row.unit);
  const displayCustomer = val('applicantName', row.customerName);

  const leftSections: { title?: string; fields: DetailField[] }[] = [
    {
      fields: [
        { label: 'PROJECT', value: val('project', row.project) },
        { label: 'Unit Code', value: displayUnitCode, mono: true },
        { label: 'APPLICANT NAME', value: displayCustomer },
      ],
    },
    {
      title: 'Modification Details',
      fields: [
        { label: 'Cost', value: formatDetailAmount(val('modCost')), mono: true },
        { label: 'Received', value: formatDetailAmount(val('modReceived')), mono: true },
        { label: 'Pending', value: formatDetailAmount(val('modPending')), mono: true },
        { label: 'Date', value: val('modDate'), mono: true },
        { label: 'Status', value: val('modStatus', row.unitReadiness) },
        { label: 'Remarks', value: val('modRemarks') },
      ],
    },
    {
      title: 'Details',
      fields: [
        { label: 'APPROACHED ON Date', value: val('approachedOnDate'), mono: true },
        { label: 'TEAM MEMBER', value: val('teamMember') },
        { label: 'Sq. Ft.', value: formatDetailAmount(val('sqFt')), mono: true },
        {
          label: 'SALE DEED VALUE',
          value: formatDetailAmount(val('saleDeedValue')),
          mono: true,
        },
        { label: 'UNIT TYPE', value: val('unitType', row.colPRegTypeRaw || row.unitType) },
        { label: 'MARKET/ACTUAL', value: val('marketActual') },
        {
          label: 'REGISTRATION TYPE',
          value: val('registrationType', row.registrationTypeRaw || row.registrationType),
        },
        {
          label: 'Registration Date',
          value: val('expectedRegDate', row.expectedRegDateRaw),
          mono: true,
        },
      ],
    },
    {
      title: 'FINAL SUMMARY SHEET',
      fields: [
        { label: 'FSS Prepared', value: val('fssPrepared', row.stageValues.fss), mono: true },
        { label: 'CRM Manager', value: val('crmManager'), mono: true },
        { label: 'Accounts Approved', value: val('accountsApproved'), mono: true },
        { label: 'CEO Signed', value: val('ceoSigned'), mono: true },
      ],
    },
    {
      title: 'Validation & Approval (from Client)',
      fields: [
        { label: 'Documentation Team', value: val('docValidation'), mono: true },
        { label: 'CRM Executive', value: val('crmExecutive'), mono: true },
      ],
    },
    {
      title: 'BALANCE PAYMENT RELATED',
      fields: [
        { label: 'Mode', value: val('balMode') },
        { label: 'Status', value: val('balStatus') },
        { label: 'Bal. Amount', value: formatDetailAmount(val('balAmount')), mono: true },
        { label: 'REMARKS (in case of partial payment)', value: val('balRemarks') },
      ],
    },
  ];

  const rightSections: { title?: string; fields: DetailField[] }[] = [
    {
      title: 'PROVISIONAL NOC and FINAL SALE DEED',
      fields: [
        { label: 'Signed Date', value: val('nocSignedDate', row.stageValues.noc), mono: true },
      ],
    },
    {
      title: 'STAMP DUTY',
      fields: [
        { label: 'Status', value: val('stampDutyStatus', row.stageValues.stampDuty) },
        { label: 'Date', value: val('stampDutyDate', row.stageValues.stampDutyDate || ''), mono: true },
      ],
    },
    {
      title: 'TDS',
      fields: [
        { label: 'TDS Payment Type', value: val('tdsPaymentType') },
        { label: 'TDS Status', value: val('tdsStatus') },
      ],
    },
    {
      title: 'REGISTRATION (Actual)',
      fields: [
        { label: 'Reg. Date', value: val('actualRegDate', row.actualRegDateRaw), mono: true },
        { label: 'DOCUMENT NUMBER', value: val('documentNumber'), mono: true },
        { label: 'DOCUMENT STATUS', value: val('documentStatus') },
        { label: 'GENERAL REMARKS', value: val('generalRemarks') },
      ],
    },
    {
      title: "Signed 'Custodian of Sale Deed' Letter (from Bank) Taken & Scanned Copy Saved",
      fields: [
        { label: 'Date', value: val('custodianLetterDate'), mono: true },
      ],
    },
    {
      title: 'BALANCE PAYMENT STATUS (Accounts Dept.)',
      fields: [
        { label: 'Balance Payment', value: formatDetailAmount(val('accountsBalPayment')), mono: true },
        { label: 'Balance Payment Remarks', value: val('accountsBalRemarks') },
        { label: 'Initial Check Date', value: val('initialCheckDate'), mono: true },
      ],
    },
    {
      title:
        'FINAL POSSESSION (HANDING OVER DOCUMENTS: Possession Letter, Handing Over Key, Construction Agreement/Sale Deed)',
      fields: [
        { label: 'HO Document Preparation Date', value: val('hoDocPrepDate'), mono: true },
        { label: 'Validation Date', value: val('hoValidationDate'), mono: true },
        { label: 'Final Approval Date', value: val('hoFinalApprovalDate'), mono: true },
        { label: 'Final Remarks', value: val('hoFinalRemarks') },
      ],
    },
    {
      title: 'READY FOR INTERIOR/HANDOVER ?',
      fields: [{ label: 'Y/N', value: val('readyForInterior') }],
    },
    {
      title: 'DOCUMENT AND PD HANDOVER TO CLIENT AND FILED COMPLETED',
      fields: [{ label: 'Date', value: val('docPdHandoverDate'), mono: true }],
    },
    {
      title: 'Handing Over (Actual)',
      fields: [
        { label: 'Date', value: val('hoActualDate', row.hoDateRaw), mono: true },
        { label: 'Remarks', value: val('hoActualRemarks') },
      ],
    },
  ];

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onBack();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onBack]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px]"
      onClick={onBack}
      role="dialog"
      aria-modal="true"
      aria-label={`Unit Details — ${displayUnitCode}`}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#0D1524] border border-[#243452] rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#1A253A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#131F34] hover:bg-[#1C2C49] border border-[#243452] text-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white tracking-tight truncate">
                {displayUnitCode || `${row.project} ${row.unit}`}
                {displayCustomer ? ` — ${displayCustomer}` : ''}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {val('project', row.project)} · {row.sourceSheet} (Row {row.rowNumber})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close all windows"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#172338] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <div className="space-y-4">
              {leftSections.map((sec, i) => (
                <DetailSectionCard key={sec.title ?? `left-${i}`} {...sec} />
              ))}
            </div>
            <div className="space-y-4">
              {rightSections.map((sec, i) => (
                <DetailSectionCard key={sec.title ?? `right-${i}`} {...sec} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface DrillDownModalProps {
  title: string;
  subtitle?: string;
  rows: ParsedUnitRow[];
  onClose: () => void;
}

function formatPopupStageLabel(raw: string): string {
  const key = (raw || '').trim();
  const map: Record<string, string> = {
    'CFO Signed': 'Approved by CEO Signature',
    'CEO Signed': 'Approved by CEO Signature',
    'Accounts Approved': 'Approved by Accounts',
    'CRM Manager': 'Approved by CRM Manager',
    'Draft Validation': 'Validated by Documentation Team',
    Validation: 'Validated by Documentation Team',
    'Client Approval': 'Approved by Client',
    'Provisional NOC & Final Deed': 'Provisional NOC & Final Sale Deed Signed',
    'Provisional NOC & Final Deed Signed': 'Provisional NOC & Final Sale Deed Signed',
    TSR: 'TSR Completed',
  };
  return map[key] || key || 'Initiated';
}

export const DrillDownModal: React.FC<DrillDownModalProps> = ({
  title,
  subtitle,
  rows,
  onClose,
}) => {
  const [query, setQuery] = React.useState('');
  const [selectedRow, setSelectedRow] = React.useState<ParsedUnitRow | null>(null);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const stageDisplay = formatPopupStageLabel(r.currentStageLabel);
      return `${r.project} ${r.block} ${r.unit} ${r.customerName} ${r.unitType} ${r.currentStageLabel} ${stageDisplay}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, query]);

  return (
    <>
      <ModalShell
        title={title}
        subtitle={`${filtered.length.toLocaleString()} ${filtered.length === 1 ? 'unit' : 'units'}${subtitle ? ` · ${subtitle}` : ''} · Click any row for full details`}
        onClose={onClose}
      >
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter project, unit, customer..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              No matching units found in the connected sheet.
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#1A253A] rounded-lg">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="bg-[#0A111D] border-b border-[#1A253A] text-xs font-medium text-slate-400">
                    <th className="py-2.5 px-3">Project</th>
                    <th className="py-2.5 px-3">Block</th>
                    <th className="py-2.5 px-3">Unit</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Readiness</th>
                    <th className="py-2.5 px-3">Stage</th>
                    <th className="py-2.5 px-3">Expected Reg.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#162033] text-xs tabular-nums">
                  {filtered.map((r, i) => (
                    <tr
                      key={`${r.sourceSheet}-${r.rowNumber}-${i}`}
                      onClick={() => setSelectedRow(r)}
                      title="Click to view full unit details"
                      className="hover:bg-[#131E33]/80 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 font-medium text-white whitespace-nowrap">
                        {r.project}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{r.block || '—'}</td>
                      <td className="py-2.5 px-3 font-mono-tabular text-amber-200 whitespace-nowrap underline-offset-2 hover:underline">
                        {r.unit || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-200">
                        {r.customerName || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{r.unitType || '—'}</td>
                      <td
                        className={`py-2.5 px-3 whitespace-nowrap ${
                          r.isUnitReady ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {r.unitReadiness}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                        {formatPopupStageLabel(r.currentStageLabel)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-300 whitespace-nowrap">
                        {r.expectedRegDateRaw || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </ModalShell>

      {selectedRow && (
        <UnitDetailModal
          row={selectedRow}
          onBack={() => setSelectedRow(null)}
          onClose={() => {
            setSelectedRow(null);
            onClose();
          }}
        />
      )}
    </>
  );
};

interface OnHoldModalProps {
  rows: ParsedUnitRow[];
  onClose: () => void;
}

const SALEABLE_FILTERS = ['ALL', 'Yes', 'No', 'Clearing Pending'] as const;
const STATUS_FILTERS = [
  'ALL',
  'Within 1 month',
  'Within 1 - 3 month',
  'Greater than 3 months',
  'Date Exceeded',
  'Not Filled / No Confirmation',
] as const;

function formatExpectedRegStatus(row: ParsedUnitRow): string {
  if (row.expectedRegStatus === 'Date Exceeded' && row.expectedRegDate) {
    const target =
      row.expectedRegDate instanceof Date
        ? row.expectedRegDate
        : new Date(String(row.expectedRegDate));
    if (!Number.isNaN(target.getTime())) {
      const now = new Date();
      const todayMs = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
      ).getTime();
      const targetMs = new Date(
        target.getFullYear(),
        target.getMonth(),
        target.getDate()
      ).getTime();
      const exceededDays = Math.round((todayMs - targetMs) / 86400000);
      if (exceededDays > 0) {
        return `Date Exceeded (${exceededDays} ${exceededDays === 1 ? 'day' : 'days'})`;
      }
    }
  }
  return row.expectedRegStatus;
}

export const OnHoldModal: React.FC<OnHoldModalProps> = ({ rows, onClose }) => {
  const [query, setQuery] = React.useState('');
  const [saleableFilter, setSaleableFilter] = React.useState<string>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [selectedRow, setSelectedRow] = React.useState<ParsedUnitRow | null>(null);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (saleableFilter !== 'ALL') {
        const s = r.saleableAreaStatus.toLowerCase();
        if (saleableFilter === 'Yes' && !s.includes('yes')) return false;
        if (saleableFilter === 'No' && !/^no\b/.test(s)) return false;
        if (saleableFilter === 'Clearing Pending' && !s.includes('clearing') && !s.includes('pending')) {
          return false;
        }
      }
      if (statusFilter !== 'ALL' && r.expectedRegStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return `${r.project} ${r.block} ${r.unit} ${r.customerName} ${r.unitType} ${r.registrationTypeRaw}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, query, saleableFilter, statusFilter]);

  return (
    <>
      <ModalShell
        title="On Hold List"
        subtitle={`${filtered.length.toLocaleString()} ${filtered.length === 1 ? 'unit' : 'units'} shown · Click any row for full details`}
        onClose={onClose}
        maxWidthClass="max-w-6xl"
      >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search unit or customer..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>

          <select
            aria-label="Filter by Saleable Area"
            value={saleableFilter}
            onChange={(e) => setSaleableFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {SALEABLE_FILTERS.map((opt) => (
              <option key={opt} value={opt} className="bg-[#0D1524]">
                {opt === 'ALL' ? 'Saleable Area: All' : `Saleable Area: ${opt}`}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Expected Registration Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {STATUS_FILTERS.map((opt) => (
              <option key={opt} value={opt} className="bg-[#0D1524]">
                {opt === 'ALL' ? 'Reg. Status: All' : opt}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            No units currently match the On Hold filters.
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#1A253A] rounded-lg">
            <table className="w-full text-left border-collapse min-w-[980px]">
              <thead>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-xs font-medium text-slate-400">
                  <th className="py-2.5 px-3">Project</th>
                  <th className="py-2.5 px-3">Block</th>
                  <th className="py-2.5 px-3">Unit</th>
                  <th className="py-2.5 px-3">Customer Name</th>
                  <th className="py-2.5 px-3">Unit Type</th>
                  <th className="py-2.5 px-3">Unit Readiness</th>
                  <th className="py-2.5 px-3 text-right">Modification Balance</th>
                  <th className="py-2.5 px-3">Saleable Area</th>
                  <th className="py-2.5 px-3">Registration Type</th>
                  <th className="py-2.5 px-3">Expected Reg. Date</th>
                  <th className="py-2.5 px-3">Expected Reg. Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] text-xs tabular-nums">
                {filtered.map((r, i) => (
                  <tr
                    key={`${r.sourceSheet}-${r.rowNumber}-${i}`}
                    onClick={() => setSelectedRow(r)}
                    title="Click to view full unit details"
                    className="hover:bg-[#131E33]/80 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 font-medium text-white whitespace-nowrap">
                      {r.project}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{r.block || '—'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular text-amber-200 whitespace-nowrap underline-offset-2 hover:underline">
                      {r.unit || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-200">
                      {r.customerName || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{r.unitType || '—'}</td>
                    <td
                      className={`py-2.5 px-3 whitespace-nowrap ${
                        r.isUnitReady ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {r.unitReadiness}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-white whitespace-nowrap">
                      {r.modificationBalance > 0
                        ? formatCrores(r.modificationBalance)
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                      {r.saleableAreaStatus || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                      {r.registrationTypeRaw || r.registrationType}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-slate-300 whitespace-nowrap">
                      {r.expectedRegDateRaw || '—'}
                    </td>
                    <td
                      className={`py-2.5 px-3 whitespace-nowrap font-medium ${
                        r.expectedRegStatus === 'Date Exceeded'
                          ? 'text-rose-400'
                          : r.expectedRegStatus === 'Within 1 month'
                            ? 'text-emerald-300'
                            : r.expectedRegStatus === 'Within 1 - 3 month'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                      }`}
                    >
                      {formatExpectedRegStatus(r)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </ModalShell>

      {selectedRow && (
        <UnitDetailModal
          row={selectedRow}
          onBack={() => setSelectedRow(null)}
          onClose={() => {
            setSelectedRow(null);
            onClose();
          }}
        />
      )}
    </>
  );
};

interface HandOverWithoutRegModalProps {
  rows: ParsedUnitRow[];
  onClose: () => void;
}

export const HandOverWithoutRegModal: React.FC<HandOverWithoutRegModalProps> = ({
  rows,
  onClose,
}) => {
  const [selectedRow, setSelectedRow] = React.useState<ParsedUnitRow | null>(null);

  return (
    <>
      <ModalShell
        title="Handed Over Units Without Registration"
        subtitle={`${rows.length.toLocaleString()} ${rows.length === 1 ? 'unit' : 'units'} with handover recorded and no registration date · Click any row for full details`}
        onClose={onClose}
      >
        {rows.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            No handed-over units without registration were found in the connected sheet.
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#1A253A] rounded-lg">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#0A111D] border-b border-[#1A253A] text-xs font-medium text-slate-400">
                  <th className="py-2.5 px-3">Project</th>
                  <th className="py-2.5 px-3">Block</th>
                  <th className="py-2.5 px-3">Unit</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">FSS</th>
                  <th className="py-2.5 px-3">NOC</th>
                  <th className="py-2.5 px-3">Stamp Duty</th>
                  <th className="py-2.5 px-3">TSR</th>
                  <th className="py-2.5 px-3 text-right">Final Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] text-xs tabular-nums">
                {rows.map((r, i) => (
                  <tr
                    key={`${r.sourceSheet}-${r.rowNumber}-${i}`}
                    onClick={() => setSelectedRow(r)}
                    title="Click to view full unit details"
                    className="hover:bg-[#131E33]/80 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 font-medium text-white whitespace-nowrap">
                      {r.project}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{r.block || '—'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular text-amber-200 whitespace-nowrap underline-offset-2 hover:underline">
                      {r.unit || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-200">
                      {r.customerName || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{r.stageValues.fss || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-300">{r.stageValues.noc || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {r.stageValues.stampDuty || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{r.stageValues.tsr || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-white whitespace-nowrap">
                      {r.finalBalance > 0
                        ? formatCrores(r.finalBalance)
                        : r.balanceAmount > 0
                          ? formatCrores(r.balanceAmount)
                          : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ModalShell>

      {selectedRow && (
        <UnitDetailModal
          row={selectedRow}
          onBack={() => setSelectedRow(null)}
          onClose={() => {
            setSelectedRow(null);
            onClose();
          }}
        />
      )}
    </>
  );
};

interface SheetMappingModalProps {
  spreadsheetTitle: string;
  tabs: SheetTabMeta[];
  mapping: TabMapping;
  yellowHighlightCount: number;
  onApplyMapping: (next: TabMapping) => void;
  onClose: () => void;
}

export const SheetMappingModal: React.FC<SheetMappingModalProps> = ({
  spreadsheetTitle,
  tabs,
  mapping,
  yellowHighlightCount,
  onApplyMapping,
  onClose,
}) => {
  const [draft, setDraft] = React.useState<TabMapping>(mapping);

  const fields: { key: keyof TabMapping; label: string }[] = [
    { key: 'inProgress', label: 'In Progress Sheet' },
    { key: 'completed', label: 'Completed Sheet' },
    { key: 'expectedReg', label: 'REG. (Expected) Sheet' },
    { key: 'handOver', label: 'H.O (done) Sheet' },
    { key: 'handOverPending', label: 'H.O (Pending) Sheet' },
    { key: 'onHold', label: 'On Hold Sheet (Optional)' },
  ];

  return (
    <ModalShell
      title="Connected Sheet Tabs"
      subtitle={`${spreadsheetTitle} · ${tabs.length} tabs detected · ${yellowHighlightCount} yellow-highlighted rows in Column D`}
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <a
          href={OVERVIEW_SPREADSHEET_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200"
        >
          <span>Open Google Sheet</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>

        <div className="space-y-3">
          {fields.map((f) => (
            <div key={f.key} className="space-y-1">
              <label className="block text-xs font-medium text-slate-300">
                {f.label}
              </label>
              <select
                value={draft[f.key] ?? ''}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    [f.key]: e.target.value ? e.target.value : null,
                  }))
                }
                className="w-full px-3 py-2 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="" className="bg-[#0D1524]">
                  — None / Not mapped —
                </option>
                {tabs.map((t) => (
                  <option key={t.sheetId} value={t.title} className="bg-[#0D1524]">
                    {t.title} ({t.rowCount} rows)
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-[#1A253A] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#131F34] rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyMapping(draft);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Apply &amp; Sync</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
