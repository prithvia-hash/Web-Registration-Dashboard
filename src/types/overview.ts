export const OVERVIEW_SPREADSHEET_ID =
  '1urQ8Rj60tB3tkuERSQN7v19CQPvXiNIjFZKpzLJX-NU';
export const OVERVIEW_SPREADSHEET_GID = 684303706;
export const OVERVIEW_SPREADSHEET_URL =
  'https://docs.google.com/spreadsheets/d/1urQ8Rj60tB3tkuERSQN7v19CQPvXiNIjFZKpzLJX-NU/edit?gid=684303706#gid=684303706';

export interface SheetTabMeta {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface TabMapping {
  inProgress: string | null;
  completed: string | null;
  expectedReg: string | null;
  handOver: string | null;
  handOverPending?: string | null;
  onHold: string | null;
}

export interface ParsedUnitRow {
  sourceSheet: string;
  rowNumber: number;
  project: string;
  block: string;
  unit: string;
  customerName: string;
  unitType: string;
  unitReadiness: 'Unit Ready' | 'Not Ready' | string;
  isUnitReady: boolean;
  isUnitNotReady?: boolean;
  isYellowColD: boolean;
  registrationType: 'Builder' | 'Landlord' | 'AGPA' | 'Mortgage' | 'Other';
  registrationTypeRaw: string;
  saleableAreaStatus: 'Yes' | 'No' | 'Clearing Pending' | string;
  modificationBalance: number;
  finalBalance: number;
  balanceAmount: number;
  expectedRegDate: Date | null;
  expectedRegDateRaw: string;
  actualRegDate: Date | null;
  actualRegDateRaw: string;
  colPRegType: 'Builder' | 'Landlord' | 'AGPA' | 'Mortgage' | 'Other';
  colPRegTypeRaw: string;
  colSDate: Date | null;
  colSDateRaw: string;
  colAVDate: Date | null;
  colAVDateRaw: string;
  hoDate: Date | null;
  hoDateRaw: string;
  expectedRegStatus:
    | 'Within 1 month'
    | 'Within 1 - 3 month'
    | 'Greater than 3 months'
    | 'Date Exceeded'
    | 'Not Filled / No Confirmation';
  isOnHold: boolean;
  isHandedOver: boolean;
  stages: {
    fssPrepared: boolean;
    crmManager: boolean;
    accountsApproved: boolean;
    cfoSigned: boolean;
    validation: boolean;
    clientApproval: boolean;
    provisionalNocAndFinalDeed: boolean;
    stampDutyPaid: boolean;
    stampDutyDate?: boolean;
    tsr: boolean;
  };
  stageValues: {
    fss: string;
    noc: string;
    stampDuty: string;
    stampDutyDate?: string;
    tsr: string;
  };
  currentStageLabel: string;
  isReadyForRegistration: boolean;
  isRegistered: boolean;
  details?: Record<string, string>;
}

export type ExpectedBucketKey =
  | 'thisWeek'
  | 'nextWeek'
  | 'nextWeekToMonthEnd'
  | 'nextMonth';

export interface ExpectedBucketRange {
  key: ExpectedBucketKey;
  label: string;
  rangeLabel: string;
  start: Date;
  end: Date;
}

export interface ExpectedProjectRow {
  project: string;
  thisWeek: { ready: number; notReady: number };
  nextWeek: { ready: number; notReady: number };
  nextWeekToMonthEnd: { ready: number; notReady: number };
  nextMonth: { ready: number; notReady: number };
  total: { ready: number; notReady: number };
}

export interface HorizontalTypeBarRow {
  type: 'Builder' | 'Landlord' | 'AGPA' | 'Mortgage';
  thisWeek: number;
  nextWeek: number;
  nextWeekToMonthEnd: number;
  nextMonth: number;
  total: number;
}

export interface InProgressProjectRow {
  project: string;
  totalCount: number;
  fssPrepared: number;
  crmManager: number;
  accountsApproved: number;
  cfoSigned: number;
  validation: number;
  clientApproval: number;
  provisionalNocAndFinalDeed: number;
  stampDutyPaid: number;
  tsr: number;
  readyCount: number;
  readyPct: number;
  readyBalance: number;
}

export interface UnitTypeBreakdownRow {
  project: string;
  totalCount: number;
  underApprovals: number;
  readyForRegistration: number;
  registeredCount: number;
  registeredBalance: number;
}

export interface RegisteredBreakupRow {
  project: string;
  totalCount: number;
  totalBalance: number;
  readyCount: number;
  readyBalance: number;
  notReadyCount: number;
  notReadyBalance: number;
  handedOverCount: number;
  handedOverPct: number;
  readyForHandOver: number;
}

export interface HandedOverProjectRow {
  project: string;
  total: number;
  completed: number;
  pending: number;
  registeredDone: number;
  withoutRegistration: number;
}

export interface MonthlyBarInBarPoint {
  monthKey: string; // e.g. '2026-04'
  monthLabel: string; // e.g. "Apr '26"
  outerValue: number; // Expected Reg (or Registrations)
  innerValue: number; // Actual Reg (or Hand Overs)
}

export interface OverviewDataset {
  spreadsheetTitle: string;
  lastSyncedAt: string;
  tabs: SheetTabMeta[];
  mapping: TabMapping;
  yellowHighlightCount: number;
  availableFinancialYears: string[];
  rawInProgressRows: ParsedUnitRow[];
  rawCompletedRows: ParsedUnitRow[];
  rawExpectedRegRows: ParsedUnitRow[];
  rawHandOverRows: ParsedUnitRow[];
  rawHandOverPendingRows?: ParsedUnitRow[];
  rawOnHoldRows: ParsedUnitRow[];
  bucketRanges: ExpectedBucketRange[];
}

export interface ComputedOverview {
  kpis: {
    totalBookedUnits: number;
    inProgressUnits: number;
    registeredUnits: number;
    handOverUnits: number;
  };
  expectedRows: ExpectedProjectRow[];
  expectedTotal: ExpectedProjectRow;
  expectedByType: HorizontalTypeBarRow[];
  inProgressRows: InProgressProjectRow[];
  inProgressTotal: InProgressProjectRow;
  unitTypeRows: UnitTypeBreakdownRow[];
  unitTypeTotal: UnitTypeBreakdownRow;
  registeredBreakupRows: RegisteredBreakupRow[];
  registeredBreakupTotal: RegisteredBreakupRow;
  handedOverRows: HandedOverProjectRow[];
  handedOverTotal: HandedOverProjectRow;
  monthlyExpectedVsActual: MonthlyBarInBarPoint[];
  monthlyExpectedTotal: number;
  monthlyActualTotal: number;
  monthlyRegVsHandOver: MonthlyBarInBarPoint[];
  monthlyRegTotal: number;
  monthlyHoTotal: number;
  onHoldUnits: ParsedUnitRow[];
  handedOverWithoutRegUnits: ParsedUnitRow[];
  drillDownPool: {
    expected: ParsedUnitRow[];
    inProgress: ParsedUnitRow[];
    registered: ParsedUnitRow[];
    handOver: ParsedUnitRow[];
    handOverPending?: ParsedUnitRow[];
  };
}
