import { OVERVIEW_SPREADSHEET_GID, OVERVIEW_SPREADSHEET_ID } from '../types/overview.ts';
import type {
  ComputedOverview,
  ExpectedBucketKey,
  ExpectedBucketRange,
  ExpectedProjectRow,
  HandedOverProjectRow,
  HorizontalTypeBarRow,
  InProgressProjectRow,
  MonthlyBarInBarPoint,
  OverviewDataset,
  ParsedUnitRow,
  RegisteredBreakupRow,
  SheetTabMeta,
  TabMapping,
  UnitTypeBreakdownRow,
} from '../types/overview.ts';

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

export const PORTFOLIO_PROJECT_ORDER = [
  'GALLAXY',
  'PRITHVI',
  'SKY PARK',
  'HEIGHTS',
  'GLORY',
  'BRILLIANCE',
  'DELIGHT',
  'SIGNET',
  'GRAND',
] as const;

export const EXPECTED_PROJECT_ORDER = PORTFOLIO_PROJECT_ORDER;

const EXCLUDED_IN_PROGRESS_PROJECTS = new Set<string>([
  'HAND OVER COMPLETED UNITS',
  'MALABAR GREENS',
]);

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

export interface GoogleColor {
  red?: number;
  green?: number;
  blue?: number;
  alpha?: number;
}

export interface GoogleCellData {
  formattedValue?: string;
  effectiveValue?: {
    stringValue?: string;
    numberValue?: number;
    boolValue?: boolean;
  };
  effectiveFormat?: {
    backgroundColor?: GoogleColor;
    backgroundColorStyle?: { rgbColor?: GoogleColor };
  };
  userEnteredFormat?: {
    backgroundColor?: GoogleColor;
    backgroundColorStyle?: { rgbColor?: GoogleColor };
  };
}

export interface GoogleRowData {
  values?: GoogleCellData[];
}

interface GoogleGridResponse {
  properties?: { title?: string };
  sheets?: {
    properties?: {
      sheetId?: number;
      title?: string;
      gridProperties?: { rowCount?: number; columnCount?: number };
    };
    data?: {
      rowData?: GoogleRowData[];
    }[];
  }[];
}

function getCellText(cell: GoogleCellData | undefined): string {
  if (!cell) return '';
  let text = '';
  if (typeof cell.formattedValue === 'string') {
    text = cell.formattedValue.trim();
  } else if (cell.effectiveValue?.stringValue !== undefined) {
    text = String(cell.effectiveValue.stringValue).trim();
  } else if (cell.effectiveValue?.numberValue !== undefined) {
    text = String(cell.effectiveValue.numberValue);
  } else if (cell.effectiveValue?.boolValue !== undefined) {
    text = cell.effectiveValue.boolValue ? 'TRUE' : 'FALSE';
  }
  return text === '[object Object]' ? '' : text;
}

/**
 * Detects yellow-highlighted cells across Google Sheets standard yellow palette,
 * pastel yellow fills (#FFF2CC, #FFE599, #FFD966, #FEF08A, #FFFF00, etc.),
 * and conditional formatting highlights.
 */
export function isYellowColor(color: GoogleColor | undefined): boolean {
  if (!color) return false;
  const r = color.red ?? 0;
  const g = color.green ?? 0;
  const b = color.blue ?? 0;
  // Exclude white/near-white, transparent-default, and dark colors
  if (r > 0.96 && g > 0.96 && b > 0.9) return false;
  if (r < 0.72 || g < 0.62) return false;
  // Yellow has high R & G and noticeably lower B
  return r - b >= 0.16 && g - b >= 0.1 && Math.abs(r - g) <= 0.3;
}

function isCellYellow(cell: GoogleCellData | undefined): boolean {
  if (!cell) return false;
  const c1 = cell.effectiveFormat?.backgroundColor;
  const c2 = cell.effectiveFormat?.backgroundColorStyle?.rgbColor;
  const c3 = cell.userEnteredFormat?.backgroundColor;
  const c4 = cell.userEnteredFormat?.backgroundColorStyle?.rgbColor;
  return isYellowColor(c1) || isYellowColor(c2) || isYellowColor(c3) || isYellowColor(c4);
}

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function isValidDate(d: Date): boolean {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return false;
  const y = d.getFullYear();
  return y >= 2015 && y <= 2035;
}

function parseExcelSerial(serial: number): Date | null {
  if (!Number.isFinite(serial) || serial < 40000 || serial > 60000) return null;
  const epoch = Date.UTC(1899, 11, 30);
  const d = new Date(epoch + Math.round(serial) * 86400000);
  const local = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return isValidDate(local) ? local : null;
}

export function parseSheetDate(cell: GoogleCellData | undefined): Date | null {
  if (!cell) return null;
  if (typeof cell.effectiveValue?.numberValue === 'number') {
    const fromSerial = parseExcelSerial(cell.effectiveValue.numberValue);
    if (fromSerial) return fromSerial;
  }
  const raw = getCellText(cell);
  if (!raw) return null;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (/^(na|n\/a|nil|-|tbd|pending|no|yes|done)$/i.test(cleaned)) return null;

  // ISO yyyy-mm-dd
  let m = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (isValidDate(d)) return d;
  }

  // DD/MM/YYYY or DD-MM-YYYY (Indian convention default)
  m = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    const day = a > 12 ? a : b > 12 ? b : a;
    const month = a > 12 ? b - 1 : b > 12 ? a - 1 : b - 1;
    const d = new Date(y, month, day);
    if (isValidDate(d)) return d;
  }

  // DD MMM YYYY / DD-MMM-YY
  m = cleaned.match(/^(\d{1,2})[\s-/]+([A-Za-z]+)[\s-/,]+(\d{2,4})/);
  if (m) {
    const day = Number(m[1]);
    const mon = MONTH_MAP[m[2].toLowerCase()];
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    if (mon !== undefined) {
      const d = new Date(y, mon, day);
      if (isValidDate(d)) return d;
    }
  }

  // MMM DD, YYYY
  m = cleaned.match(/^([A-Za-z]+)[\s-/]+(\d{1,2})[\s-/,]+(\d{2,4})/);
  if (m) {
    const mon = MONTH_MAP[m[1].toLowerCase()];
    const day = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    if (mon !== undefined) {
      const d = new Date(y, mon, day);
      if (isValidDate(d)) return d;
    }
  }

  const parsed = new Date(cleaned);
  return isValidDate(parsed) ? parsed : null;
}

export function parseCurrencyRupees(cell: GoogleCellData | undefined): number {
  if (!cell) return 0;
  if (typeof cell.effectiveValue?.numberValue === 'number') {
    const v = cell.effectiveValue.numberValue;
    return Number.isFinite(v) && v >= 0 ? v : 0;
  }
  const raw = getCellText(cell);
  if (!raw) return 0;
  const lower = raw.toLowerCase().replace(/[,₹\s]/g, '');
  if (!lower || /^(na|n\/a|nil|-|none)$/.test(lower)) return 0;
  const numMatch = lower.match(/-?\d+(\.\d+)?/);
  if (!numMatch) return 0;
  const num = Number(numMatch[0]);
  if (!Number.isFinite(num) || num < 0) return 0;
  if (lower.includes('cr')) return num * 10000000;
  if (lower.includes('lac') || lower.includes('lakh') || /l$/.test(lower)) {
    return num * 100000;
  }
  return num;
}

export function formatCrores(rupees: number): string {
  if (!Number.isFinite(rupees) || rupees <= 0) return '₹0.00 Cr';
  const cr = rupees / 10000000;
  return `₹${cr.toFixed(2)} Cr`;
}

export function normalizeProjectName(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return '';
  if (cleaned.includes('GALLAX') || cleaned.includes('GALAX')) return 'GALLAXY';
  if (cleaned.includes('PRITHVI')) return 'PRITHVI';
  if (cleaned.includes('SKY PARK') || cleaned.includes('SKYPARK')) return 'SKY PARK';
  if (cleaned.includes('HEIGHT')) return 'HEIGHTS';
  if (cleaned.includes('GLORY')) return 'GLORY';
  if (cleaned.includes('BRILLIAN')) return 'BRILLIANCE';
  if (cleaned.includes('SIGNET')) return 'SIGNET';
  if (cleaned.includes('DELIGHT')) return 'DELIGHT';
  if (cleaned.includes('GRAND')) return 'GRAND';
  return cleaned.replace(/^OM\s+SREE\s+/i, '').trim();
}

function normalizeRegType(
  raw: string
): 'Builder' | 'Landlord' | 'AGPA' | 'Mortgage' | 'Other' {
  const lower = raw.trim().toLowerCase();
  if (!lower) return 'Other';
  if (lower.includes('agpa')) return 'AGPA';
  if (lower.includes('mortgage') || lower.includes('mort') || lower.includes('loan')) {
    return 'Mortgage';
  }
  if (
    lower.includes('landlord') ||
    lower.includes('land lord') ||
    lower.includes('land owner') ||
    lower.includes('landowner') ||
    /\bll\b/.test(lower)
  ) {
    return 'Landlord';
  }
  if (
    lower.includes('builder') ||
    lower.includes('developer') ||
    /\bdev\b/.test(lower) ||
    lower.includes('company')
  ) {
    return 'Builder';
  }
  return 'Other';
}

function isPositiveStage(val: string): boolean {
  const cleaned = val.trim().toLowerCase();
  if (!cleaned) return false;
  if (
    /^(no|n|na|n\/a|nil|pending|not\s*done|not\s*paid|not\s*signed|not\s*ready|not\s*approved|hold|on\s*hold|-|0|false)$/i.test(
      cleaned
    )
  ) {
    return false;
  }
  return true;
}

export function getFinancialYearLabel(date: Date): string {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0=Jan..11=Dec
  const startYear = month >= 3 ? year : year - 1;
  const endYear = startYear + 1;
  return `April ${startYear}–March ${endYear} FY`;
}

export function getShortFyRange(fyLabel: string): {
  startYear: number;
  endYear: number;
  shortLabel: string;
} {
  const match = fyLabel.match(/(\d{4})/);
  const startYear = match ? Number(match[1]) : new Date().getFullYear();
  const endYear = startYear + 1;
  return {
    startYear,
    endYear,
    shortLabel: `Apr ${startYear}–Mar ${String(endYear).slice(-2)}`,
  };
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatShortDayMonth(d: Date): string {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]}`;
}

export function computeExpectedBucketRanges(now = new Date()): ExpectedBucketRange[] {
  const today = startOfDay(now);
  // 1. This Week: Monday to Saturday of the current week
  const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const daysFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const thisWeekStart = new Date(today);
  thisWeekStart.setDate(today.getDate() - daysFromMonday);
  const thisWeekEnd = new Date(thisWeekStart);
  thisWeekEnd.setDate(thisWeekStart.getDate() + 5); // Saturday

  // 2. Next Week: Next Monday to Saturday
  const nextWeekStart = new Date(thisWeekStart);
  nextWeekStart.setDate(thisWeekStart.getDate() + 7);
  const nextWeekEnd = new Date(nextWeekStart);
  nextWeekEnd.setDate(nextWeekStart.getDate() + 5); // Saturday

  // 3. Next Week to Month End: Third week Monday through end of current month
  const thirdWeekStart = new Date(thisWeekStart);
  thirdWeekStart.setDate(thisWeekStart.getDate() + 14);
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  // 4. Next Month: Full next calendar month (e.g. December -> full January)
  const nextMonthStart = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const nextMonthEnd = new Date(today.getFullYear(), today.getMonth() + 2, 0);

  return [
    {
      key: 'thisWeek',
      label: 'This Week',
      rangeLabel: `${formatShortDayMonth(thisWeekStart)} to ${formatShortDayMonth(thisWeekEnd)}`,
      start: thisWeekStart,
      end: thisWeekEnd,
    },
    {
      key: 'nextWeek',
      label: 'Next Week',
      rangeLabel: `${formatShortDayMonth(nextWeekStart)} to ${formatShortDayMonth(nextWeekEnd)}`,
      start: nextWeekStart,
      end: nextWeekEnd,
    },
    {
      key: 'nextWeekToMonthEnd',
      label: 'Next Week to Month End',
      rangeLabel:
        thirdWeekStart <= monthEnd
          ? `${formatShortDayMonth(thirdWeekStart)} to ${formatShortDayMonth(monthEnd)}`
          : '—',
      start: thirdWeekStart,
      end: monthEnd,
    },
    {
      key: 'nextMonth',
      label: 'Next Month',
      rangeLabel: `${formatShortDayMonth(nextMonthStart)} to ${formatShortDayMonth(nextMonthEnd)}`,
      start: nextMonthStart,
      end: nextMonthEnd,
    },
  ];
}

function classifyExpectedBuckets(
  date: Date | null,
  ranges: ExpectedBucketRange[]
): ExpectedBucketKey[] {
  if (!date) return [];
  const d = startOfDay(date).getTime();
  const matched: ExpectedBucketKey[] = [];
  for (const r of ranges) {
    if (r.start.getTime() <= r.end.getTime() && d >= r.start.getTime() && d <= r.end.getTime()) {
      matched.push(r.key);
    }
  }
  return matched;
}

function classifyExpectedStatus(
  expectedDate: Date | null,
  now = new Date()
): ParsedUnitRow['expectedRegStatus'] {
  if (!expectedDate) return 'Not Filled / No Confirmation';
  const today = startOfDay(now).getTime();
  const target = startOfDay(expectedDate).getTime();
  const diffDays = Math.round((target - today) / 86400000);
  if (diffDays < 0) return 'Date Exceeded';
  if (diffDays <= 30) return 'Within 1 month';
  if (diffDays <= 90) return 'Within 1 - 3 month';
  return 'Greater than 3 months';
}

function findHeaderRowIndex(rows: GoogleRowData[]): number {
  let bestIdx = 0;
  let bestScore = -1;
  const limit = Math.min(rows.length, 6);
  for (let i = 0; i < limit; i++) {
    const vals = (rows[i]?.values ?? []).map((c) => getCellText(c).toLowerCase().trim());
    const seen = new Set<string>();
    let score = 0;
    for (const v of vals) {
      if (!v || isBannerHeaderText(v) || seen.has(v)) continue;
      seen.add(v);
      if (
        v.includes('project') ||
        v.includes('unit') ||
        v.includes('flat') ||
        v.includes('block') ||
        v.includes('customer') ||
        v.includes('applicant') ||
        v.includes('client') ||
        v.includes('reg') ||
        v.includes('balance') ||
        v.includes('fss') ||
        v.includes('stamp') ||
        v.includes('tsr') ||
        v.includes('sale deed')
      ) {
        score += 2;
      } else if (v.length >= 2 && v.length <= 32) {
        score += 0.35;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function findCol(
  headers: string[],
  patterns: RegExp[],
  fallbackIdx?: number
): number {
  for (const pat of patterns) {
    const idx = headers.findIndex((h) => h && pat.test(h));
    if (idx !== -1) return idx;
  }
  return fallbackIdx !== undefined && fallbackIdx >= 0 ? fallbackIdx : -1;
}

function isBannerHeaderText(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!t) return true;
  if (t.length > 55) return true;
  return (
    t.startsWith('note:') ||
    t.includes('following units') ||
    t.includes('on hold unit list') ||
    t.includes('where expected registration date')
  );
}

function buildCombinedHeaders(rows: GoogleRowData[], headerIdx: number): string[] {
  const mainRow = rows[headerIdx]?.values ?? [];
  const prevRow = headerIdx > 0 ? rows[headerIdx - 1]?.values ?? [] : [];
  const prevPrevRow = headerIdx > 1 ? rows[headerIdx - 2]?.values ?? [] : [];
  const maxCols = Math.max(mainRow.length, prevRow.length, prevPrevRow.length);
  const result: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    const rawGroup1 = getCellText(prevPrevRow[c]);
    const rawGroup2 = getCellText(prevRow[c]);
    const group1 = isBannerHeaderText(rawGroup1) ? '' : rawGroup1;
    const group2 = isBannerHeaderText(rawGroup2) ? '' : rawGroup2;
    const leaf = getCellText(mainRow[c]);
    const parts: string[] = [];
    for (const p of [group1, group2, leaf]) {
      if (p && !parts.some((existing) => existing.toLowerCase() === p.toLowerCase())) {
        parts.push(p);
      }
    }
    result.push(parts.join(' ').trim().toLowerCase());
  }
  return result;
}

function parseRowsFromSheet(
  sheetTitle: string,
  rows: GoogleRowData[],
  sourceKind: 'inProgress' | 'completed' | 'expectedReg' | 'handOver' | 'handOverPending' | 'onHold'
): { parsed: ParsedUnitRow[]; yellowCount: number } {
  if (!rows || rows.length === 0) return { parsed: [], yellowCount: 0 };

  const headerIdx = findHeaderRowIndex(rows);
  const headers = buildCombinedHeaders(rows, headerIdx);

  const projectCol = findCol(
    headers,
    [/^project/, /project\s*name/, /\bproj\b/],
    0
  );
  const blockCol = findCol(headers, [/^block/, /\bblock\b/, /\btower\b/, /\bwing\b/, /unit\s*code/], 1);
  const unitCol = findCol(headers, [/unit\s*no/, /flat\s*no/, /^unit$/, /^flat$/, /\bapt\b/], 2);
  const customerCol = findCol(
    headers,
    [/customer/, /applicant\s*name/, /\bapplicant\b/, /client\s*name/, /allottee/, /buyer/, /owner/, /^name$/],
    3
  );
  const unitTypeCol = findCol(headers, [/unit\s*type/, /\bbhk\b/, /config/, /flat\s*type/]);
  const sampleRows = rows.slice(headerIdx + 1, Math.min(rows.length, headerIdx + 40));
  const maxSampleCols = headers.length;

  const detectColBySample = (
    scorer: (cell: GoogleCellData | undefined, text: string) => number
  ): number => {
    let bestCol = -1;
    let bestScore = 0;
    for (let c = 0; c < maxSampleCols; c++) {
      let score = 0;
      for (const sRow of sampleRows) {
        const cell = sRow?.values?.[c];
        const text = getCellText(cell);
        if (!text) continue;
        score += scorer(cell, text);
      }
      if (score > bestScore && score >= 3) {
        bestScore = score;
        bestCol = c;
      }
    }
    return bestCol;
  };

  let readinessCol = findCol(headers, [
    /unit\s*readiness/,
    /readiness/,
    /ready\s*status/,
    /flat\s*ready/,
    /unit\s*status/,
    /\bready\b/,
  ]);
  if (readinessCol === -1) {
    readinessCol = detectColBySample((_, text) =>
      /^(unit\s*ready|not\s*ready|ready|ready\s*for\s*reg|ready\s*for\s*ho|under\s*construction)$/i.test(
        text.trim()
      )
        ? 1
        : 0
    );
  }

  let regTypeCol = findCol(headers, [
    /registration\s*type/,
    /reg\.?\s*type/,
    /sale\s*type/,
    /allotment\s*type/,
    /ownership/,
    /\bshare\b/,
    /category/,
    /builder\s*\/\s*landlord/,
  ]);
  if (regTypeCol === -1) {
    regTypeCol = detectColBySample((_, text) =>
      /\b(builder|landlord|land\s*owner|agpa|mortgage)\b/i.test(text) ? 1 : 0
    );
  }

  const saleableCol = findCol(headers, [/saleable/, /cleaning/, /area\s*status/]);
  const modBalCol = findCol(headers, [/modification.*pending/, /modif.*bal/], 6);
  const finalBalCol = findCol(
    headers,
    [/bal\.?\s*amount/, /balance\s*payment\s*related.*bal/, /final\s*bal/, /total\s*bal/, /pending\s*bal/],
    32
  );

  // Explicit column indices in Dashboard RG (0-based):
  // Col D  = 3  (Applicant Name / yellow highlight conditional format: A!="" & AV="" & BP="")
  // Col I  = 8  (Unit Ready?: Yes / YES / YES (CLEANING REQD.) / No / NO)
  // Col P  = 15 (Unit Type: BUILDER / LANDLORD / AGPA / MORTGAGE)
  // Col S  = 18 (Expected Registration Date)
  // Col U  = 20 (FSS Prepared)
  // Col V  = 21 (CRM Manager - FSS)
  // Col W  = 22 (Accounts Approved - FSS)
  // Col X  = 23 (CEO Signed - FSS; NOT Registration Date)
  // Col AB = 27 (Draft Sale Deed Validation / Documentation Team)
  // Col AC = 28 (Draft Sale Deed Approval from Client / CRM Executive)
  // Col AG = 32 (Balance Amount)
  // Col AP = 41 (Provisional NOC & Final Sale Deed Signed Date)
  // Col AQ = 42 (Stamp Duty Status: PAID / PENDING)
  // Col AR = 43 (Stamp Duty Date)
  // Col AV = 47 (Actual Registration Date)
  // Col BP = 67 (Interior Hand Over Date)
  // Col BR = 69 (Handing Over Actual Date)
  const expectedDateCol = findCol(
    headers,
    [
      /expected\s*registration\s*date/,
      /expected\s*reg/,
      /exp\.?\s*reg/,
      /tentative\s*reg/,
      /planned\s*reg/,
      /expected\s*date/,
      /target\s*date/,
      /proposed\s*date/,
      /sch\.?\s*date/,
    ],
    headers.length > 18 ? 18 : -1
  );

  const actualDateCol = findCol(
    headers,
    [
      /registration\s*\(actual\).*reg\.?\s*date/,
      /actual\s*reg/,
      /reg\.?\s*date/,
      /date\s*of\s*reg/,
      /registered\s*date/,
    ],
    headers.length > 47 ? 47 : -1
  );

  const hoDateCol = findCol(
    headers,
    [
      /handing\s*over\s*\(actual\).*handing\s*over\s*date/,
      /handing\s*over\s*date/,
      /h\.?\s*o\.?\s*date/,
      /hand\s*over\s*date/,
      /handover\s*date/,
      /possession\s*date/,
    ],
    headers.length > 69 ? 69 : -1
  );

  const hoStatusCol = findCol(headers, [
    /h\.?\s*o\.?\s*status/,
    /hand\s*over\s*status/,
    /handover\s*status/,
    /ready\s*for\s*interior/,
  ]);

  const holdStatusCol = findCol(headers, [/\bhold\b/, /on\s*hold/, /general\s*remarks/, /remarks/]);

  // Stage columns aligned with Dashboard RG headers
  const fssCol = findCol(headers, [/fss\s*prepared/, /\bfss\b/], headers.length > 20 ? 20 : -1);
  const crmCol = findCol(
    headers,
    [/final\s*summary\s*sheet.*crm\s*manager/, /crm\s*manager/],
    headers.length > 21 ? 21 : -1
  );
  const accountsCol = findCol(
    headers,
    [/accounts?\s*approved/, /final\s*summary\s*sheet.*accounts/],
    headers.length > 22 ? 22 : -1
  );
  const cfoCol = findCol(
    headers,
    [/final\s*summary\s*sheet.*ceo\s*signed/, /cfo\s*signed/, /ceo\s*signed/],
    headers.length > 23 ? 23 : -1
  );
  const validationCol = findCol(
    headers,
    [/documentation\s*team/, /draft\s*sale\s*deed.*validation.*documentation/],
    headers.length > 27 ? 27 : -1
  );
  const clientApprovalCol = findCol(
    headers,
    [/approval\s*\(from\s*client\)/, /crm\s*executive/],
    headers.length > 28 ? 28 : -1
  );
  const nocCol = findCol(
    headers,
    [/provisional\s*noc.*final\s*sale\s*deed/, /provisional.*noc/, /\bnoc\b/],
    headers.length > 41 ? 41 : -1
  );
  const stampDutyCol = findCol(
    headers,
    [/stamp\s*duty.*status/, /stamp\s*duty/],
    headers.length > 42 ? 42 : -1
  );
  const stampDutyDateCol = findCol(
    headers,
    [/stamp\s*duty.*date/],
    headers.length > 43 ? 43 : -1
  );
  const tsrCol = findCol(headers, [/\btsr\b/]);

  const parsed: ParsedUnitRow[] = [];
  let directYellowCount = 0;
  let lastProject = '';

  const colIIndex = 8;
  const colPIndex = 15;
  const colSIndex = 18;
  const colAGIndex = 32;
  const colAVIndex = 47;
  const colBPIndex = 67;
  const colBRIndex = 69;

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const cells = rows[r]?.values ?? [];
    if (cells.length === 0) continue;

    const nonEmptyCount = cells.reduce(
      (acc, c) => (getCellText(c) ? acc + 1 : acc),
      0
    );
    if (nonEmptyCount === 0) continue;
    if (sourceKind !== 'handOver' && nonEmptyCount < 2) continue;

    const rawProject = projectCol >= 0 ? getCellText(cells[projectCol]) : '';
    const rawUnit = unitCol >= 0 ? getCellText(cells[unitCol]) : '';
    const rawBlock = blockCol >= 0 ? getCellText(cells[blockCol]) : '';
    const customerName = customerCol >= 0 ? getCellText(cells[customerCol]) : '';

    // Skip repeated header rows or summary total rows
    const projLower = rawProject.toLowerCase().trim();
    const blockLower = rawBlock.toLowerCase().trim();
    const unitLower = rawUnit.toLowerCase().trim();
    if (
      /\b(grand\s+)?total\b/.test(projLower) ||
      /\b(grand\s+)?total\b/.test(blockLower) ||
      projLower === 'project' ||
      projLower === 'project name' ||
      projLower.includes('registration and hand over') ||
      projLower.includes('registration expected') ||
      projLower.includes('on hold unit list') ||
      projLower.includes('hand over completed units') ||
      projLower.includes('hand over pending units') ||
      projLower.startsWith('note:') ||
      unitLower === 'unit' ||
      unitLower === 'unit no' ||
      unitLower === 'unit no.'
    ) {
      continue;
    }

    let project = normalizeProjectName(rawProject);
    if (project) {
      lastProject = project;
    } else if (
      (sourceKind === 'handOver' || sourceKind === 'handOverPending') &&
      (rawUnit || customerName || nonEmptyCount >= 2)
    ) {
      project = lastProject || 'UNSPECIFIED';
    }
    if (!project) continue;

    // Check yellow highlight specifically on Column D (index 3)
    const isDirectYellow = isCellYellow(cells[3]);
    if (isDirectYellow) directYellowCount += 1;

    const unitType = unitTypeCol >= 0 ? getCellText(cells[unitTypeCol]) : '';
    const colIReadinessRaw = cells.length > colIIndex ? getCellText(cells[colIIndex]) : '';
    const colILower = colIReadinessRaw.trim().toLowerCase();
    const detectedReadinessRaw = readinessCol >= 0 ? getCellText(cells[readinessCol]) : '';
    const rawReadinessCombined = colIReadinessRaw || detectedReadinessRaw;
    const readinessRaw =
      rawReadinessCombined.trim() === '0' ? '' : rawReadinessCombined;

    // Strictly classify Column I readiness:
    // "Yes" / "YES" / "YES (CLEANING REQD.)" => Unit Ready
    // "No" / "NO" => Not Ready
    // Blanks, "0", or invalid/object cells are neither.
    let isUnitReady = false;
    let isUnitNotReady = false;
    if (/^(yes\b|unit\s*ready|ready\b)/i.test(colILower)) {
      isUnitReady = true;
    } else if (/^(no\b|not\s*ready\b)/i.test(colILower)) {
      isUnitNotReady = true;
    } else if (!colILower && detectedReadinessRaw) {
      const detLower = detectedReadinessRaw.trim().toLowerCase();
      if (/^(yes\b|unit\s*ready|ready\b)/i.test(detLower)) {
        isUnitReady = true;
      } else if (/^(no\b|not\s*ready\b)/i.test(detLower)) {
        isUnitNotReady = true;
      }
    }

    const colPRegTypeRaw = cells.length > colPIndex ? getCellText(cells[colPIndex]) : '';
    const colPRegType = normalizeRegType(colPRegTypeRaw);

    const registrationTypeRaw =
      (regTypeCol >= 0 ? getCellText(cells[regTypeCol]) : '') || colPRegTypeRaw;
    const registrationType = normalizeRegType(registrationTypeRaw);

    const saleableAreaStatus =
      saleableCol >= 0 ? getCellText(cells[saleableCol]) : '';

    const modificationBalance =
      modBalCol >= 0 ? parseCurrencyRupees(cells[modBalCol]) : 0;
    const colAGBalance =
      cells.length > colAGIndex ? parseCurrencyRupees(cells[colAGIndex]) : 0;
    const detectedFinalBalance =
      finalBalCol >= 0 ? parseCurrencyRupees(cells[finalBalCol]) : 0;
    const finalBalance = colAGBalance || detectedFinalBalance;
    const balanceAmount = finalBalance || modificationBalance;

    const colSDate = cells.length > colSIndex ? parseSheetDate(cells[colSIndex]) : null;
    const colSDateRaw = cells.length > colSIndex ? getCellText(cells[colSIndex]) : '';

    const colAVDate = cells.length > colAVIndex ? parseSheetDate(cells[colAVIndex]) : null;
    const colAVDateRaw = cells.length > colAVIndex ? getCellText(cells[colAVIndex]) : '';

    const colBPDate = cells.length > colBPIndex ? parseSheetDate(cells[colBPIndex]) : null;
    const colBRDate = cells.length > colBRIndex ? parseSheetDate(cells[colBRIndex]) : null;
    const colBRDateRaw = cells.length > colBRIndex ? getCellText(cells[colBRIndex]) : '';

    const detectedExpectedDate =
      expectedDateCol >= 0 ? parseSheetDate(cells[expectedDateCol]) : null;
    const detectedExpectedRaw =
      expectedDateCol >= 0 ? getCellText(cells[expectedDateCol]) : '';
    const expectedRegDate = colSDate ?? detectedExpectedDate;
    const expectedRegDateRaw = colSDate ? colSDateRaw : detectedExpectedRaw;

    // Actual Registration Date is strictly Column AV (Reg. Date); Column X is CEO Signed.
    const detectedActualDate =
      actualDateCol >= 0 ? parseSheetDate(cells[actualDateCol]) : null;
    const detectedActualRaw =
      actualDateCol >= 0 ? getCellText(cells[actualDateCol]) : '';

    const actualRegDate = colAVDate ?? detectedActualDate;
    const actualRegDateRaw = colAVDate ? colAVDateRaw : detectedActualRaw;

    const detectedHoDate = hoDateCol >= 0 ? parseSheetDate(cells[hoDateCol]) : null;
    const detectedHoRaw = hoDateCol >= 0 ? getCellText(cells[hoDateCol]) : '';
    const hoDate = colBRDate ?? detectedHoDate;
    const hoDateRaw = colBRDate ? colBRDateRaw : detectedHoRaw;
    const hoStatusText = hoStatusCol >= 0 ? getCellText(cells[hoStatusCol]) : '';

    const isHandedOver =
      sourceKind === 'handOver' ||
      Boolean(hoDate) ||
      /\bhanded\s*over\b/i.test(hoStatusText);

    // Exact conditional formatting rule from Inprogress sheet A4:J1597:
    // IF(A4="","",IF(AND($AV4="",$BP4=""),1,"")) -> yellow (#FFFF00)
    const isYellowColD = isDirectYellow || (sourceKind === 'inProgress' && !colAVDate && !colBPDate);

    const holdText = holdStatusCol >= 0 ? getCellText(cells[holdStatusCol]) : '';
    const isOnHold =
      sourceKind === 'onHold' || /\bon\s*hold\b/i.test(holdText);

    const fssVal = fssCol >= 0 ? getCellText(cells[fssCol]) : '';
    const crmVal = crmCol >= 0 ? getCellText(cells[crmCol]) : '';
    const accVal = accountsCol >= 0 ? getCellText(cells[accountsCol]) : '';
    const cfoVal = cfoCol >= 0 ? getCellText(cells[cfoCol]) : '';
    const validVal = validationCol >= 0 ? getCellText(cells[validationCol]) : '';
    const clientAppVal =
      clientApprovalCol >= 0 ? getCellText(cells[clientApprovalCol]) : '';
    const nocVal = nocCol >= 0 ? getCellText(cells[nocCol]) : '';
    const stampVal = stampDutyCol >= 0 ? getCellText(cells[stampDutyCol]) : '';
    const stampDateCell = stampDutyDateCol >= 0 ? cells[stampDutyDateCol] : undefined;
    const stampDateParsed = parseSheetDate(stampDateCell);
    const stampDateVal = stampDateParsed
      ? getCellText(stampDateCell) || stampDateParsed.toISOString().slice(0, 10)
      : '';
    const tsrVal = tsrCol >= 0 ? getCellText(cells[tsrCol]) : '';

    const stages = {
      fssPrepared: isPositiveStage(fssVal),
      crmManager: isPositiveStage(crmVal),
      accountsApproved: isPositiveStage(accVal),
      cfoSigned: isPositiveStage(cfoVal),
      validation: isPositiveStage(validVal),
      clientApproval: isPositiveStage(clientAppVal),
      provisionalNocAndFinalDeed: isPositiveStage(nocVal),
      stampDutyPaid: isPositiveStage(stampVal),
      stampDutyDate: Boolean(stampDateParsed),
      tsr: isPositiveStage(tsrVal),
    };

    const currentStageLabel = stages.tsr
      ? 'TSR Completed'
      : stages.stampDutyDate
        ? 'Stamp Duty Paid'
        : stages.provisionalNocAndFinalDeed
          ? 'Provisional NOC & Final Sale Deed Signed'
          : stages.clientApproval
            ? 'Approved by Client'
            : stages.validation
              ? 'Validated by Documentation Team'
              : stages.cfoSigned
                ? 'Approved by CEO Signature'
                : stages.accountsApproved
                  ? 'Approved by Accounts'
                  : stages.crmManager
                    ? 'Approved by CRM Manager'
                    : stages.fssPrepared
                      ? 'FSS Prepared'
                      : 'Initiated';

    const isReadyForRegistration = Boolean(stampDateParsed);

    const isRegistered =
      sourceKind === 'completed' || Boolean(colAVDate) || Boolean(actualRegDate);

    // Compact map of individual sheet fields (only non-empty values stored)
    const detailPairs: [string, number][] = [
      ['project', 0],
      ['unitCode', 1],
      ['applicantName', 3],
      ['modCost', 4],
      ['modReceived', 5],
      ['modPending', 6],
      ['modDate', 7],
      ['modStatus', 8],
      ['modRemarks', 9],
      ['approachedOnDate', 10],
      ['approachedOnTime', 11],
      ['teamMember', 12],
      ['sqFt', 13],
      ['saleDeedValue', 14],
      ['unitType', 15],
      ['marketActual', 16],
      ['registrationType', 17],
      ['expectedRegDate', 18],
      ['fssPrepared', 20],
      ['crmManager', 21],
      ['accountsApproved', 22],
      ['ceoSigned', 23],
      ['ioruSharedDate', 24],
      ['draftDocPrep', 26],
      ['docValidation', 27],
      ['crmExecutive', 28],
      ['balMode', 30],
      ['balStatus', 31],
      ['balAmount', 32],
      ['balRemarks', 33],
      ['balLastPaymentDate', 34],
      ['finalDocCrmManager', 36],
      ['finalDocKishan', 37],
      ['finalDocCeoSigned', 38],
      ['finalDocHandoverDoc', 39],
      ['nocSignedDate', 41],
      ['stampDutyStatus', 42],
      ['stampDutyDate', 43],
      ['tdsPaymentType', 44],
      ['tdsStatus', 45],
      ['finalTdsDate', 46],
      ['actualRegDate', 47],
      ['documentNumber', 48],
      ['documentStatus', 49],
      ['generalRemarks', 50],
      ['custodianLetterDate', 51],
      ['accountsBalPayment', 52],
      ['accountsBalRemarks', 53],
      ['initialCheckDate', 54],
      ['hoDocPrepDate', 55],
      ['hoValidationDate', 56],
      ['hoFinalApprovalDate', 57],
      ['hoFinalRemarks', 58],
      ['readyForInterior', 60],
      ['iohoDate', 61],
      ['hoTentativeDate', 62],
      ['hoPlannedDate', 64],
      ['hoPlannedTime', 65],
      ['docPdHandoverDate', 66],
      ['interiorHoDate', 67],
      ['interiorHoTime', 68],
      ['hoActualDate', 69],
      ['hoActualTime', 70],
      ['hoActualRemarks', 71],
      ['recordMaintDate', 72],
    ];
    const details: Record<string, string> = {};
    for (const [key, colIdx] of detailPairs) {
      if (colIdx >= cells.length) continue;
      const val = getCellText(cells[colIdx]);
      if (val) details[key] = val;
    }

    parsed.push({
      sourceSheet: sheetTitle,
      rowNumber: r + 1,
      project,
      block: rawBlock,
      unit: rawUnit,
      customerName,
      unitType,
      unitReadiness: isUnitReady
        ? readinessRaw || 'Unit Ready'
        : isUnitNotReady
          ? readinessRaw || 'Not Ready'
          : readinessRaw,
      isUnitReady,
      isUnitNotReady,
      isYellowColD,
      registrationType,
      registrationTypeRaw,
      saleableAreaStatus,
      modificationBalance,
      finalBalance,
      balanceAmount,
      expectedRegDate,
      expectedRegDateRaw,
      actualRegDate,
      actualRegDateRaw,
      colPRegType,
      colPRegTypeRaw,
      colSDate,
      colSDateRaw,
      colAVDate,
      colAVDateRaw,
      hoDate,
      hoDateRaw,
      expectedRegStatus: classifyExpectedStatus(expectedRegDate),
      isOnHold,
      isHandedOver,
      stages,
      stageValues: {
        fss: fssVal,
        noc: nocVal,
        stampDuty: stampVal,
        stampDutyDate: stampDateVal,
        tsr: tsrVal,
      },
      currentStageLabel,
      isReadyForRegistration,
      isRegistered,
      details,
    });
  }

  // If direct cell fills were present, trust them; otherwise count the conditional-format active rows.
  const yellowCount =
    directYellowCount > 0
      ? directYellowCount
      : sourceKind === 'inProgress'
        ? parsed.filter((row) => row.isYellowColD).length
        : 0;

  return { parsed, yellowCount };
}

export function autoDetectTabMapping(tabs: SheetTabMeta[]): TabMapping {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  const findBy = (pred: (t: SheetTabMeta, n: string) => boolean): string | null => {
    const found = tabs.find((t) => pred(t, norm(t.title)));
    return found ? found.title : null;
  };

  const inProgress =
    findBy((_, n) => n.includes('inprogress') || n === 'progress') ??
    findBy((t) => t.sheetId === OVERVIEW_SPREADSHEET_GID) ??
    findBy((_, n) => n.includes('wip') || n.includes('pending'));

  const expectedReg = findBy(
    (_, n) =>
      n.includes('expected') ||
      (n.includes('reg') && n.includes('exp'))
  );

  const handOverPending =
    findBy((_, n) => n === 'hopending') ??
    findBy((_, n) => n.includes('hopending')) ??
    findBy((_, n) => n.includes('handover') && n.includes('pending'));

  const handOver =
    findBy((_, n) => n === 'hodone') ??
    findBy((_, n) => n.includes('hodone')) ??
    findBy((_, n) => n.includes('handover') && !n.includes('summary') && !n.includes('pending')) ??
    findBy((t, n) => t.title !== handOverPending && (n.startsWith('ho') || n.includes('possession')));

  const completed = findBy(
    (t, n) =>
      t.title !== handOver &&
      t.title !== handOverPending &&
      (n === 'completed' ||
        n.includes('completed') ||
        n.includes('complete') ||
        n.includes('registered') ||
        n === 'done')
  );

  const onHold = findBy((_, n) => n.includes('hold'));

  return { inProgress, completed, expectedReg, handOver, handOverPending, onHold };
}

async function fetchJsonWithAuth<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok) {
    let message = `Google Sheets request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // Ignore parse error
    }
    throw new SheetsApiError(message, res.status);
  }
  return (await res.json()) as T;
}

export function buildOverviewDatasetFromSheets(
  spreadsheetTitle: string,
  tabs: SheetTabMeta[],
  gridByTitle: Map<string, GoogleRowData[]>,
  customMapping?: Partial<TabMapping>
): OverviewDataset {
  const autoMapping = autoDetectTabMapping(tabs);
  const mapping: TabMapping = {
    inProgress:
      customMapping?.inProgress !== undefined
        ? customMapping.inProgress
        : autoMapping.inProgress,
    completed:
      customMapping?.completed !== undefined
        ? customMapping.completed
        : autoMapping.completed,
    expectedReg:
      customMapping?.expectedReg !== undefined
        ? customMapping.expectedReg
        : autoMapping.expectedReg,
    handOver:
      customMapping?.handOver !== undefined
        ? customMapping.handOver
        : autoMapping.handOver,
    handOverPending:
      customMapping?.handOverPending !== undefined
        ? customMapping.handOverPending
        : autoMapping.handOverPending,
    onHold:
      customMapping?.onHold !== undefined
        ? customMapping.onHold
        : autoMapping.onHold,
  };

  const inProgressResult = mapping.inProgress
    ? parseRowsFromSheet(
        mapping.inProgress,
        gridByTitle.get(mapping.inProgress) ?? [],
        'inProgress'
      )
    : { parsed: [], yellowCount: 0 };

  const completedResult = mapping.completed
    ? parseRowsFromSheet(
        mapping.completed,
        gridByTitle.get(mapping.completed) ?? [],
        'completed'
      )
    : { parsed: [], yellowCount: 0 };

  const expectedResult = mapping.expectedReg
    ? parseRowsFromSheet(
        mapping.expectedReg,
        gridByTitle.get(mapping.expectedReg) ?? [],
        'expectedReg'
      )
    : { parsed: [], yellowCount: 0 };

  const handOverResult = mapping.handOver
    ? parseRowsFromSheet(
        mapping.handOver,
        gridByTitle.get(mapping.handOver) ?? [],
        'handOver'
      )
    : { parsed: [], yellowCount: 0 };

  const handOverPendingResult = mapping.handOverPending
    ? parseRowsFromSheet(
        mapping.handOverPending,
        gridByTitle.get(mapping.handOverPending) ?? [],
        'handOverPending'
      )
    : { parsed: [], yellowCount: 0 };

  const onHoldResult = mapping.onHold
    ? parseRowsFromSheet(
        mapping.onHold,
        gridByTitle.get(mapping.onHold) ?? [],
        'onHold'
      )
    : { parsed: [], yellowCount: 0 };

  // Build Financial Year options from Column S across In Progress & Completed sheets
  const fySet = new Set<string>();
  const colSSources = [...inProgressResult.parsed, ...completedResult.parsed];
  for (const row of colSSources) {
    if (row.colSDate) fySet.add(getFinancialYearLabel(row.colSDate));
  }
  if (fySet.size === 0) {
    for (const row of [...colSSources, ...handOverResult.parsed]) {
      if (row.actualRegDate) fySet.add(getFinancialYearLabel(row.actualRegDate));
      if (row.expectedRegDate) fySet.add(getFinancialYearLabel(row.expectedRegDate));
      if (row.hoDate) fySet.add(getFinancialYearLabel(row.hoDate));
    }
  }
  const availableFinancialYears = Array.from(fySet).sort((a, b) => b.localeCompare(a));

  return {
    spreadsheetTitle,
    lastSyncedAt: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    tabs,
    mapping,
    yellowHighlightCount: inProgressResult.yellowCount,
    availableFinancialYears,
    rawInProgressRows: inProgressResult.parsed,
    rawCompletedRows: completedResult.parsed,
    rawExpectedRegRows: expectedResult.parsed,
    rawHandOverRows: handOverResult.parsed,
    rawHandOverPendingRows: handOverPendingResult.parsed,
    rawOnHoldRows: onHoldResult.parsed,
    bucketRanges: computeExpectedBucketRanges(),
  };
}

function toValidDateOrNull(v: unknown): Date | null {
  if (!v) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

function hydrateRowDates(row: ParsedUnitRow): ParsedUnitRow {
  return {
    ...row,
    expectedRegDate: toValidDateOrNull(row.expectedRegDate),
    actualRegDate: toValidDateOrNull(row.actualRegDate),
    colSDate: toValidDateOrNull(row.colSDate),
    colAVDate: toValidDateOrNull(row.colAVDate),
    hoDate: toValidDateOrNull(row.hoDate),
  };
}

export function hydrateDatasetDates(dataset: OverviewDataset): OverviewDataset {
  return {
    ...dataset,
    rawInProgressRows: (dataset.rawInProgressRows ?? []).map(hydrateRowDates),
    rawCompletedRows: (dataset.rawCompletedRows ?? []).map(hydrateRowDates),
    rawExpectedRegRows: (dataset.rawExpectedRegRows ?? []).map(hydrateRowDates),
    rawHandOverRows: (dataset.rawHandOverRows ?? []).map(hydrateRowDates),
    rawHandOverPendingRows: (dataset.rawHandOverPendingRows ?? []).map(hydrateRowDates),
    rawOnHoldRows: (dataset.rawOnHoldRows ?? []).map(hydrateRowDates),
    bucketRanges: computeExpectedBucketRanges(new Date()),
  };
}

export async function fetchOverviewDataset(
  accessToken: string,
  spreadsheetId = OVERVIEW_SPREADSHEET_ID,
  customMapping?: Partial<TabMapping>
): Promise<OverviewDataset> {
  const metaUrl = `${SHEETS_BASE_URL}/${spreadsheetId}?fields=properties.title,sheets.properties(sheetId,title,gridProperties)`;
  const meta = await fetchJsonWithAuth<GoogleGridResponse>(metaUrl, accessToken);

  const spreadsheetTitle = meta.properties?.title ?? 'Overview Spreadsheet';
  const tabs: SheetTabMeta[] = (meta.sheets ?? [])
    .map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title ?? '',
      rowCount: s.properties?.gridProperties?.rowCount ?? 0,
      columnCount: s.properties?.gridProperties?.columnCount ?? 0,
    }))
    .filter((t) => Boolean(t.title));

  const autoMapping = autoDetectTabMapping(tabs);
  const mapping: TabMapping = {
    inProgress:
      customMapping?.inProgress !== undefined
        ? customMapping.inProgress
        : autoMapping.inProgress,
    completed:
      customMapping?.completed !== undefined
        ? customMapping.completed
        : autoMapping.completed,
    expectedReg:
      customMapping?.expectedReg !== undefined
        ? customMapping.expectedReg
        : autoMapping.expectedReg,
    handOver:
      customMapping?.handOver !== undefined
        ? customMapping.handOver
        : autoMapping.handOver,
    handOverPending:
      customMapping?.handOverPending !== undefined
        ? customMapping.handOverPending
        : autoMapping.handOverPending,
    onHold:
      customMapping?.onHold !== undefined
        ? customMapping.onHold
        : autoMapping.onHold,
  };

  const targetTitles = Array.from(
    new Set(
      [
        mapping.inProgress,
        mapping.completed,
        mapping.expectedReg,
        mapping.handOver,
        mapping.handOverPending,
        mapping.onHold,
      ].filter((t): t is string => Boolean(t))
    )
  );

  const gridByTitle = new Map<string, GoogleRowData[]>();

  if (targetTitles.length > 0) {
    await Promise.all(
      targetTitles.map(async (title) => {
        const encodedRange = encodeURIComponent(`'${title.replace(/'/g, "''")}'!A1:BV5000`);
        const isInProgress = title === mapping.inProgress;
        const fields = isInProgress
          ? 'sheets.data.rowData.values(formattedValue,effectiveValue,effectiveFormat.backgroundColor,userEnteredFormat.backgroundColor)'
          : 'sheets.data.rowData.values(formattedValue,effectiveValue)';
        const url = `${SHEETS_BASE_URL}/${spreadsheetId}?ranges=${encodedRange}&includeGridData=true&fields=${encodeURIComponent(
          fields
        )}`;
        const resp = await fetchJsonWithAuth<GoogleGridResponse>(url, accessToken);
        const rows = resp.sheets?.[0]?.data?.[0]?.rowData ?? [];
        gridByTitle.set(title, rows);
      })
    );
  }

  return buildOverviewDatasetFromSheets(
    spreadsheetTitle,
    tabs,
    gridByTitle,
    customMapping
  );
}

function makeEmptyExpectedRow(project: string): ExpectedProjectRow {
  return {
    project,
    thisWeek: { ready: 0, notReady: 0 },
    nextWeek: { ready: 0, notReady: 0 },
    nextWeekToMonthEnd: { ready: 0, notReady: 0 },
    nextMonth: { ready: 0, notReady: 0 },
    total: { ready: 0, notReady: 0 },
  };
}

function getOrderedProjectNames(
  rows: ParsedUnitRow[],
  baseOrder: readonly string[]
): string[] {
  const seen = new Set<string>(baseOrder);
  const extras: string[] = [];
  for (const r of rows) {
    if (r.project && !seen.has(r.project)) {
      seen.add(r.project);
      extras.push(r.project);
    }
  }
  return [...baseOrder, ...extras.sort()];
}

function buildMonthlySeries(
  fyLabel: string,
  outerDates: Date[],
  innerDates: Date[]
): { points: MonthlyBarInBarPoint[]; outerTotal: number; innerTotal: number } {
  const monthsShort = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const { startYear, endYear } = getShortFyRange(fyLabel);
  const points: MonthlyBarInBarPoint[] = [];
  const monthIdxMap = new Map<string, number>();

  for (let i = 0; i < 12; i++) {
    const m = (3 + i) % 12; // Apr (3) .. Mar (2)
    const y = m >= 3 ? startYear : endYear;
    const key = `${y}-${String(m + 1).padStart(2, '0')}`;
    monthIdxMap.set(key, i);
    points.push({
      monthKey: key,
      monthLabel: `${monthsShort[m]} '${String(y).slice(-2)}`,
      outerValue: 0,
      innerValue: 0,
    });
  }

  let outerTotal = 0;
  let innerTotal = 0;

  for (const d of outerDates) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const idx = monthIdxMap.get(key);
    if (idx !== undefined) {
      points[idx].outerValue += 1;
      outerTotal += 1;
    }
  }

  for (const d of innerDates) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const idx = monthIdxMap.get(key);
    if (idx !== undefined) {
      points[idx].innerValue += 1;
      innerTotal += 1;
    }
  }

  return { points, outerTotal, innerTotal };
}

export type InProgressStageKey =
  | 'stampDutyPaid'
  | 'provisionalNocAndFinalDeed'
  | 'clientApproval'
  | 'validation'
  | 'cfoSigned'
  | 'accountsApproved'
  | 'crmManager'
  | 'fssPrepared'
  | 'none';

/**
 * Returns the single furthest completed stage (right-to-left) for an in-progress unit.
 * Stamp Duty Paid strictly checks Column AR (Date). If a later stage date is filled
 * while an earlier stage date was left blank, the unit still counts only at its latest stage.
 */
export function getLatestInProgressStage(row: ParsedUnitRow): InProgressStageKey {
  if (row.stages.stampDutyDate || Boolean(row.stageValues.stampDutyDate)) {
    return 'stampDutyPaid';
  }
  if (row.stages.provisionalNocAndFinalDeed) return 'provisionalNocAndFinalDeed';
  if (row.stages.clientApproval) return 'clientApproval';
  if (row.stages.validation) return 'validation';
  if (row.stages.cfoSigned) return 'cfoSigned';
  if (row.stages.accountsApproved) return 'accountsApproved';
  if (row.stages.crmManager) return 'crmManager';
  if (row.stages.fssPrepared) return 'fssPrepared';
  return 'none';
}

export function computeOverviewMetrics(
  dataset: OverviewDataset,
  selectedFY: string, // 'ALL' or FY label
  chartFyExpected: string,
  chartFyHandOver: string
): ComputedOverview {
  const matchesFy = (d: Date | null): boolean => {
    if (selectedFY === 'ALL') return true;
    if (!d) return false;
    return getFinancialYearLabel(d) === selectedFY;
  };

  // In Progress rows: filter to yellow-highlighted Col D rows when any yellow rows exist
  const hasYellowHighlights = dataset.yellowHighlightCount > 0;
  const activeInProgressAll = hasYellowHighlights
    ? dataset.rawInProgressRows.filter((r) => r.isYellowColD)
    : dataset.rawInProgressRows;

  const completedAll = dataset.rawCompletedRows;

  const filteredInProgress =
    selectedFY === 'ALL'
      ? activeInProgressAll
      : activeInProgressAll.filter((r) => matchesFy(r.colSDate));

  // Registered units: strictly from Completed + In Progress sheets where Column AV is filled with a valid date
  const registeredAll = [
    ...dataset.rawInProgressRows,
    ...completedAll,
  ].filter((r) => Boolean(r.colAVDate));
  const filteredRegistered =
    selectedFY === 'ALL'
      ? registeredAll
      : registeredAll.filter((r) => matchesFy(r.colSDate));

  // Handed over units strictly from H.O (Done) sheet
  const filteredHandOver =
    selectedFY === 'ALL'
      ? dataset.rawHandOverRows
      : dataset.rawHandOverRows.filter((r) => matchesFy(r.colSDate ?? r.hoDate));

  // Handover pending units strictly from H.O (Pending) sheet
  const handOverPendingAll = dataset.rawHandOverPendingRows ?? [];
  const filteredHandOverPending =
    selectedFY === 'ALL'
      ? handOverPendingAll
      : handOverPendingAll.filter((r) => matchesFy(r.colSDate ?? r.hoDate));

  // KPIs matching exact sheet rules:
  // In Progress = Yellow-highlighted rows in Col D of In Progress sheet
  // Registered Units = Completed + In Progress rows where Col AV has a valid date
  // Total Booked Units = In Progress + Registered Units
  // Hand Over Units = H.O (Done) sheet rows
  const inProgressUnits = filteredInProgress.length;
  const registeredUnits = filteredRegistered.length;
  const totalBookedUnits = inProgressUnits + registeredUnits;
  const handOverUnits = filteredHandOver.length;

  // Always compute live upcoming buckets starting from the current date
  const liveBuckets = computeExpectedBucketRanges(new Date());

  // 1. Expected Registrations Table
  // Source from active yellow In Progress rows (superset of REG. (Expected) without the row-825 formula cutoff),
  // classifying Column I strictly: Yes / YES (CLEANING REQD.) => Unit Ready, No => Not Ready.
  const expectedSourceRows =
    activeInProgressAll.length > 0
      ? activeInProgressAll
      : dataset.rawExpectedRegRows;
  const expectedProjectNames = getOrderedProjectNames(
    expectedSourceRows,
    EXPECTED_PROJECT_ORDER
  );
  const expectedMap = new Map<string, ExpectedProjectRow>();
  for (const name of expectedProjectNames) {
    expectedMap.set(name, makeEmptyExpectedRow(name));
  }
  const expectedTotal = makeEmptyExpectedRow('Total');

  for (const row of expectedSourceRows) {
    if (!expectedMap.has(row.project)) {
      expectedMap.set(row.project, makeEmptyExpectedRow(row.project));
    }
    const target = expectedMap.get(row.project)!;
    const isExplicitNotReady =
      row.isUnitNotReady !== undefined
        ? row.isUnitNotReady
        : /^no\b|^not\s*ready\b/i.test((row.unitReadiness || '').trim());
    const buckets = classifyExpectedBuckets(
      row.colSDate ?? row.expectedRegDate,
      liveBuckets
    );
    for (const bucket of buckets) {
      if (row.isUnitReady) {
        target[bucket].ready += 1;
        expectedTotal[bucket].ready += 1;
      } else if (isExplicitNotReady) {
        target[bucket].notReady += 1;
        expectedTotal[bucket].notReady += 1;
      }
    }
    if (row.isUnitReady) {
      target.total.ready += 1;
      expectedTotal.total.ready += 1;
    } else if (isExplicitNotReady) {
      target.total.notReady += 1;
      expectedTotal.total.notReady += 1;
    }
  }
  const expectedRows = Array.from(expectedMap.values());

  // 2. Horizontal Stacked Graph: Builder, Landlord, AGPA, Mortgage across time buckets
  const typeOrder: HorizontalTypeBarRow['type'][] = [
    'Builder',
    'Landlord',
    'AGPA',
    'Mortgage',
  ];
  const typeMap = new Map<HorizontalTypeBarRow['type'], HorizontalTypeBarRow>();
  for (const t of typeOrder) {
    typeMap.set(t, {
      type: t,
      thisWeek: 0,
      nextWeek: 0,
      nextWeekToMonthEnd: 0,
      nextMonth: 0,
      total: 0,
    });
  }
  // 2. Expected by Registration Type: strictly from Column P in Completed + In Progress sheets,
  // bucketed by upcoming Column S dates (This Week / Next Week / Next Week to Month End / Next Month)
  const typePool = [
    ...dataset.rawInProgressRows,
    ...dataset.rawCompletedRows,
  ];
  for (const row of typePool) {
    if (selectedFY !== 'ALL' && !matchesFy(row.colSDate)) continue;
    const regType = row.colPRegType;
    if (regType === 'Other') continue;
    const buckets = classifyExpectedBuckets(row.colSDate, liveBuckets);
    if (buckets.length === 0) continue;
    const entry = typeMap.get(regType)!;
    for (const bucket of buckets) {
      entry[bucket] += 1;
    }
    entry.total += 1;
  }
  const expectedByType = typeOrder.map((t) => typeMap.get(t)!);

  // 3. In Progress List & Units Ready for Registration
  const portfolioNames = getOrderedProjectNames(
    [
      ...filteredInProgress,
      ...filteredRegistered,
      ...filteredHandOver,
      ...filteredHandOverPending,
    ],
    PORTFOLIO_PROJECT_ORDER
  );

  const inProgressMap = new Map<string, InProgressProjectRow>();
  for (const name of portfolioNames) {
    inProgressMap.set(name, {
      project: name,
      totalCount: 0,
      fssPrepared: 0,
      crmManager: 0,
      accountsApproved: 0,
      cfoSigned: 0,
      validation: 0,
      clientApproval: 0,
      provisionalNocAndFinalDeed: 0,
      stampDutyPaid: 0,
      tsr: 0,
      readyCount: 0,
      readyPct: 0,
      readyBalance: 0,
    });
  }
  const inProgressTotal: InProgressProjectRow = {
    project: 'Total',
    totalCount: 0,
    fssPrepared: 0,
    crmManager: 0,
    accountsApproved: 0,
    cfoSigned: 0,
    validation: 0,
    clientApproval: 0,
    provisionalNocAndFinalDeed: 0,
    stampDutyPaid: 0,
    tsr: 0,
    readyCount: 0,
    readyPct: 0,
    readyBalance: 0,
  };

  for (const row of filteredInProgress) {
    const p = inProgressMap.get(row.project)!;
    p.totalCount += 1;
    inProgressTotal.totalCount += 1;
    const latestStage = getLatestInProgressStage(row);
    if (latestStage !== 'none') {
      p[latestStage] += 1;
      inProgressTotal[latestStage] += 1;
    }
    if (row.stages.tsr) {
      p.tsr += 1;
      inProgressTotal.tsr += 1;
    }
    if (latestStage === 'stampDutyPaid') {
      p.readyCount += 1;
      p.readyBalance += row.balanceAmount;
      inProgressTotal.readyCount += 1;
      inProgressTotal.readyBalance += row.balanceAmount;
    }
  }
  const inProgressRows = Array.from(inProgressMap.values())
    .filter((r) => !EXCLUDED_IN_PROGRESS_PROJECTS.has(r.project))
    .map((r) => ({
      ...r,
      readyPct: r.totalCount > 0 ? Math.round((r.readyCount / r.totalCount) * 100) : 0,
    }));
  inProgressTotal.readyPct =
    inProgressTotal.totalCount > 0
      ? Math.round((inProgressTotal.readyCount / inProgressTotal.totalCount) * 100)
      : 0;

  // 4. Unit Type Breakdown
  const unitTypeMap = new Map<string, UnitTypeBreakdownRow>();
  for (const name of portfolioNames) {
    unitTypeMap.set(name, {
      project: name,
      totalCount: 0,
      underApprovals: 0,
      readyForRegistration: 0,
      registeredCount: 0,
      registeredBalance: 0,
    });
  }
  const unitTypeTotal: UnitTypeBreakdownRow = {
    project: 'Total',
    totalCount: 0,
    underApprovals: 0,
    readyForRegistration: 0,
    registeredCount: 0,
    registeredBalance: 0,
  };
  for (const row of filteredInProgress) {
    const u = unitTypeMap.get(row.project)!;
    u.totalCount += 1;
    unitTypeTotal.totalCount += 1;
    if (getLatestInProgressStage(row) === 'stampDutyPaid') {
      u.readyForRegistration += 1;
      unitTypeTotal.readyForRegistration += 1;
    } else {
      u.underApprovals += 1;
      unitTypeTotal.underApprovals += 1;
    }
  }
  for (const row of filteredRegistered) {
    const u = unitTypeMap.get(row.project)!;
    u.totalCount += 1;
    u.registeredCount += 1;
    u.registeredBalance += row.balanceAmount;
    unitTypeTotal.totalCount += 1;
    unitTypeTotal.registeredCount += 1;
    unitTypeTotal.registeredBalance += row.balanceAmount;
  }
  const unitTypeRows = Array.from(unitTypeMap.values());

  // 5. Registered Units Breakup
  const regMap = new Map<string, RegisteredBreakupRow>();
  for (const name of portfolioNames) {
    regMap.set(name, {
      project: name,
      totalCount: 0,
      totalBalance: 0,
      readyCount: 0,
      readyBalance: 0,
      notReadyCount: 0,
      notReadyBalance: 0,
      handedOverCount: 0,
      handedOverPct: 0,
      readyForHandOver: 0,
    });
  }
  const regTotal: RegisteredBreakupRow = {
    project: 'Total',
    totalCount: 0,
    totalBalance: 0,
    readyCount: 0,
    readyBalance: 0,
    notReadyCount: 0,
    notReadyBalance: 0,
    handedOverCount: 0,
    handedOverPct: 0,
    readyForHandOver: 0,
  };

  for (const row of filteredRegistered) {
    const rg = regMap.get(row.project)!;
    rg.totalCount += 1;
    rg.totalBalance += row.balanceAmount;
    regTotal.totalCount += 1;
    regTotal.totalBalance += row.balanceAmount;

    if (row.isUnitReady) {
      rg.readyCount += 1;
      rg.readyBalance += row.balanceAmount;
      regTotal.readyCount += 1;
      regTotal.readyBalance += row.balanceAmount;
      if (!row.isHandedOver) {
        rg.readyForHandOver += 1;
        regTotal.readyForHandOver += 1;
      }
    } else {
      rg.notReadyCount += 1;
      rg.notReadyBalance += row.balanceAmount;
      regTotal.notReadyCount += 1;
      regTotal.notReadyBalance += row.balanceAmount;
    }

    if (row.isHandedOver) {
      rg.handedOverCount += 1;
      regTotal.handedOverCount += 1;
    }
  }
  const registeredBreakupRows = Array.from(regMap.values()).map((r) => ({
    ...r,
    handedOverPct:
      r.totalCount > 0 ? Math.round((r.handedOverCount / r.totalCount) * 100) : 0,
  }));
  regTotal.handedOverPct =
    regTotal.totalCount > 0
      ? Math.round((regTotal.handedOverCount / regTotal.totalCount) * 100)
      : 0;

  // 6. Handed Over Table
  const hoMap = new Map<string, HandedOverProjectRow>();
  for (const name of portfolioNames) {
    hoMap.set(name, {
      project: name,
      total: 0,
      completed: 0,
      pending: 0,
      registeredDone: 0,
      withoutRegistration: 0,
    });
  }
  const hoTotal: HandedOverProjectRow = {
    project: 'Portfolio Total',
    total: 0,
    completed: 0,
    pending: 0,
    registeredDone: 0,
    withoutRegistration: 0,
  };
  for (const row of filteredHandOver) {
    const h = hoMap.get(row.project)!;
    h.total += 1;
    hoTotal.total += 1;
    if (row.isHandedOver) {
      h.completed += 1;
      hoTotal.completed += 1;
    } else {
      h.pending += 1;
      hoTotal.pending += 1;
    }
    if (row.actualRegDate) {
      h.registeredDone += 1;
      hoTotal.registeredDone += 1;
    } else {
      h.withoutRegistration += 1;
      hoTotal.withoutRegistration += 1;
    }
  }
  for (const row of filteredHandOverPending) {
    const h = hoMap.get(row.project)!;
    h.total += 1;
    h.pending += 1;
    hoTotal.total += 1;
    hoTotal.pending += 1;
  }
  const handedOverRows = Array.from(hoMap.values()).map((h) => ({
    ...h,
    total: h.completed + h.pending + h.withoutRegistration,
  }));
  hoTotal.total =
    hoTotal.completed + hoTotal.pending + hoTotal.withoutRegistration;

  // 7. Monthly Expected vs Actual Registrations (Bar-in-Bar)
  const expectedDates = dataset.rawInProgressRows
    .map((r) => r.expectedRegDate)
    .filter((d): d is Date => d !== null);
  const actualDates = dataset.rawInProgressRows
    .concat(dataset.rawCompletedRows)
    .map((r) => r.actualRegDate)
    .filter((d): d is Date => d !== null);

  const expVsAct = buildMonthlySeries(
    chartFyExpected,
    expectedDates,
    actualDates
  );

  // 8. Monthly Registrations vs Hand Overs (Bar-in-Bar)
  const hoDates = dataset.rawHandOverRows
    .map((r) => r.hoDate)
    .filter((d): d is Date => d !== null);

  const regVsHo = buildMonthlySeries(chartFyHandOver, actualDates, hoDates);

  // 9. On Hold Units
  const onHoldUnits =
    dataset.rawOnHoldRows.length > 0
      ? dataset.rawOnHoldRows
      : dataset.rawInProgressRows.filter((r) => r.isOnHold);

  // 10. Handed Over Without Registration
  const handedOverWithoutRegUnits = [
    ...dataset.rawHandOverRows.filter((r) => !r.actualRegDate),
    ...dataset.rawInProgressRows.filter((r) => r.isHandedOver && !r.actualRegDate),
  ];

  return {
    kpis: {
      totalBookedUnits,
      inProgressUnits,
      registeredUnits,
      handOverUnits,
    },
    expectedRows,
    expectedTotal,
    expectedByType,
    inProgressRows,
    inProgressTotal,
    unitTypeRows,
    unitTypeTotal,
    registeredBreakupRows,
    registeredBreakupTotal: regTotal,
    handedOverRows,
    handedOverTotal: hoTotal,
    monthlyExpectedVsActual: expVsAct.points,
    monthlyExpectedTotal: expVsAct.outerTotal,
    monthlyActualTotal: expVsAct.innerTotal,
    monthlyRegVsHandOver: regVsHo.points,
    monthlyRegTotal: regVsHo.outerTotal,
    monthlyHoTotal: regVsHo.innerTotal,
    onHoldUnits,
    handedOverWithoutRegUnits,
    drillDownPool: {
      expected: expectedSourceRows,
      inProgress: filteredInProgress,
      registered: filteredRegistered,
      handOver: filteredHandOver,
      handOverPending: filteredHandOverPending,
    },
  };
}
