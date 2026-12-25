import { ProjectId } from '../data/projects';
import { OverviewDataset, ParsedUnitRow } from '../types/overview';

export type LiveUnitType = 'Builder' | 'Landlord' | 'AGPA' | 'Mortgage' | 'Other';

export type BlockUnitStatus =
  | 'inprogress'
  | 'ho_pending'
  | 'handover'
  | 'ho_without_reg'
  | 'untracked';

export type BlockStatusFilter =
  | 'ALL'
  | 'inprogress'
  | 'registered'
  | 'handover'
  | 'ho_pending'
  | 'ho_without_reg';

export interface FlatLiveInfo {
  flatKey: string;
  row: ParsedUnitRow;
  allRows: ParsedUnitRow[];
  unitType: LiveUnitType;
  isInProgress: boolean;
  isRegistered: boolean;
  isHandedOver: boolean;
  isHandoverPending: boolean;
  isOnHold: boolean;
  isReadyForReg: boolean;
  primaryStatus: Exclude<BlockUnitStatus, 'untracked'>;
  statusLabel: string;
}

export interface LiveStatusCounts {
  totalTracked: number;
  inprogress: number;
  registered: number;
  handover: number;
  hoPending: number;
  hoWithoutReg: number;
  byUnitType: Record<LiveUnitType, number>;
}

export const PROJECT_ID_TO_SHEET_NAME: Record<ProjectId, string> = {
  gallaxy: 'GALLAXY',
  prithvi: 'PRITHVI',
  skypark: 'SKY PARK',
  heights: 'HEIGHTS',
  glory: 'GLORY',
  brilliance: 'BRILLIANCE',
  delight: 'DELIGHT',
  signet: 'SIGNET',
  grand: 'GRAND',
};

function stripProjectPrefix(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/^(OGL|OH|OP|OB|GRY|OS|OD|OSP|OG|MG)-/i, '')
    .replace(/\s+/g, '');
}

/**
 * Normalizes a sheet row's flat identifier so it matches `FlatUnit.id` in `src/data/projects.ts`.
 * Examples:
 *  - GALLAXY / PRITHVI / HEIGHTS / BRILLIANCE / SIGNET: `OP-B-1104` / `B-1104` -> `B-1104`
 *  - GLORY / SKY PARK / GRAND: `OSP-302` / `302` -> `302`
 *  - DELIGHT: `OD-1-404` / `1-404` -> `A-404`, `2-405` -> `B-405`, `3-405` -> `C-405`
 */
export function normalizeFlatKeyForProject(
  projectId: ProjectId,
  row: ParsedUnitRow
): string | null {
  const candidates = [row.unit, row.details?.unitCode, row.block].filter(
    (s): s is string => Boolean(s && s.trim())
  );
  if (candidates.length === 0) return null;

  for (const raw of candidates) {
    let key = stripProjectPrefix(raw);
    if (!key) continue;

    // Delight uses numeric block codes (1, 2, 3) in sheets vs (A, B, C) in RERA floor matrix
    if (projectId === 'delight') {
      const m = key.match(/^([1-3])-(.+)$/);
      if (m) {
        const blockMap: Record<string, string> = { '1': 'A', '2': 'B', '3': 'C' };
        key = `${blockMap[m[1]]}-${m[2]}`;
      }
    }

    // Single-tower projects use pure flat codes like `302`, `G02`, `1004`
    if (projectId === 'skypark' || projectId === 'glory' || projectId === 'grand') {
      const stripped = key.replace(/^[A-Z]-/, '');
      if (stripped) return stripped;
    }

    // Ensure block-flat format like `B-G05`, `B-401`, `T-1202`
    const hyphenMatch = key.match(/^([A-Z]+)-?([A-Z]?\d+)$/);
    if (hyphenMatch) {
      return `${hyphenMatch[1]}-${hyphenMatch[2]}`;
    }

    return key;
  }

  return null;
}

function getLiveUnitType(row: ParsedUnitRow): LiveUnitType {
  const candidates = [
    row.colPRegType,
    row.registrationType,
    row.details?.unitType,
    row.colPRegTypeRaw,
    row.registrationTypeRaw,
  ];
  for (const c of candidates) {
    if (!c) continue;
    const t = c.trim();
    if (t === 'Builder' || t === 'Landlord' || t === 'AGPA' || t === 'Mortgage') {
      return t;
    }
    const lower = t.toLowerCase();
    if (lower.includes('agpa')) return 'AGPA';
    if (lower.includes('mortgage') || lower.includes('mort')) return 'Mortgage';
    if (lower.includes('landlord') || lower.includes('land lord') || /\bll\b/.test(lower)) {
      return 'Landlord';
    }
    if (lower.includes('builder') || lower.includes('developer') || lower.includes('company')) {
      return 'Builder';
    }
  }
  return 'Other';
}

function scoreRowRichness(row: ParsedUnitRow): number {
  const detailCount = row.details ? Object.keys(row.details).length : 0;
  let score = detailCount;
  if (row.sourceSheet.toLowerCase().includes('progress')) score += 15;
  if (row.colAVDate || row.actualRegDate) score += 8;
  if (row.hoDate) score += 5;
  if (row.customerName) score += 3;
  return score;
}

export function createEmptyLiveCounts(): LiveStatusCounts {
  return {
    totalTracked: 0,
    inprogress: 0,
    registered: 0,
    handover: 0,
    hoPending: 0,
    hoWithoutReg: 0,
    byUnitType: {
      Builder: 0,
      Landlord: 0,
      AGPA: 0,
      Mortgage: 0,
      Other: 0,
    },
  };
}

export function accumulateLiveCounts(items: FlatLiveInfo[]): LiveStatusCounts {
  const counts = createEmptyLiveCounts();
  counts.totalTracked = items.length;
  for (const item of items) {
    if (item.isRegistered) counts.registered += 1;
    if (item.primaryStatus === 'inprogress') counts.inprogress += 1;
    else if (item.primaryStatus === 'handover') counts.handover += 1;
    else if (item.primaryStatus === 'ho_pending') counts.hoPending += 1;
    else if (item.primaryStatus === 'ho_without_reg') counts.hoWithoutReg += 1;
    counts.byUnitType[item.unitType] = (counts.byUnitType[item.unitType] ?? 0) + 1;
  }
  return counts;
}

export function matchesStatusFilter(
  info: FlatLiveInfo | undefined,
  filter: BlockStatusFilter
): boolean {
  if (filter === 'ALL') return true;
  if (!info) return false;
  if (filter === 'registered') return info.isRegistered;
  return info.primaryStatus === filter;
}

export function matchesUnitTypeFilter(
  info: FlatLiveInfo | undefined,
  filter: 'ALL' | LiveUnitType
): boolean {
  if (filter === 'ALL') return true;
  if (!info) return false;
  return info.unitType === filter;
}

interface FlatAccumulator {
  allRows: ParsedUnitRow[];
  bestRow: ParsedUnitRow;
  bestScore: number;
  inYellowInProgress: boolean;
  isOnHold: boolean;
  hasRegistrationDate: boolean;
  inHandOverDone: boolean;
  inHandOverPending: boolean;
  isReadyForReg: boolean;
  unitType: LiveUnitType;
}

export function buildProjectLiveFlatMap(
  dataset: OverviewDataset | null,
  projectId: ProjectId
): Map<string, FlatLiveInfo> {
  const result = new Map<string, FlatLiveInfo>();
  if (!dataset) return result;

  const targetProject = PROJECT_ID_TO_SHEET_NAME[projectId];
  const accMap = new Map<string, FlatAccumulator>();

  const registerRow = (
    row: ParsedUnitRow,
    source: 'inProgress' | 'completed' | 'handOver' | 'handOverPending' | 'onHold'
  ) => {
    if (row.project !== targetProject) return;
    const key = normalizeFlatKeyForProject(projectId, row);
    if (!key) return;

    const score = scoreRowRichness(row);
    const ut = getLiveUnitType(row);
    const existing = accMap.get(key);

    const hasReg = Boolean(row.colAVDate || row.actualRegDate);
    const isHoDone = source === 'handOver' || Boolean(row.hoDate || row.details?.hoActualDate);
    const isYellow = source === 'inProgress' && row.isYellowColD;
    const isReady = Boolean(row.isReadyForRegistration || row.stages?.stampDutyDate);
    const isHold = source === 'onHold' || row.isOnHold;

    if (!existing) {
      accMap.set(key, {
        allRows: [row],
        bestRow: row,
        bestScore: score,
        inYellowInProgress: isYellow,
        isOnHold: isHold,
        hasRegistrationDate: hasReg,
        inHandOverDone: isHoDone,
        inHandOverPending: source === 'handOverPending',
        isReadyForReg: isReady,
        unitType: ut,
      });
      return;
    }

    existing.allRows.push(row);
    if (score > existing.bestScore) {
      existing.bestRow = row;
      existing.bestScore = score;
    }
    if (existing.unitType === 'Other' && ut !== 'Other') {
      existing.unitType = ut;
    }
    if (isYellow) existing.inYellowInProgress = true;
    if (isHold) existing.isOnHold = true;
    if (hasReg) existing.hasRegistrationDate = true;
    if (isHoDone) existing.inHandOverDone = true;
    if (source === 'handOverPending') existing.inHandOverPending = true;
    if (isReady) existing.isReadyForReg = true;
  };

  for (const r of dataset.rawInProgressRows ?? []) registerRow(r, 'inProgress');
  for (const r of dataset.rawCompletedRows ?? []) registerRow(r, 'completed');
  for (const r of dataset.rawHandOverRows ?? []) registerRow(r, 'handOver');
  for (const r of dataset.rawHandOverPendingRows ?? []) registerRow(r, 'handOverPending');
  for (const r of dataset.rawOnHoldRows ?? []) registerRow(r, 'onHold');

  for (const [key, acc] of accMap.entries()) {
    let primaryStatus: Exclude<BlockUnitStatus, 'untracked'>;
    let statusLabel: string;

    if (acc.inHandOverDone && !acc.hasRegistrationDate) {
      primaryStatus = 'ho_without_reg';
      statusLabel = 'HO w/o Reg.';
    } else if (acc.inHandOverDone) {
      primaryStatus = 'handover';
      statusLabel = 'Handover Done';
    } else if (acc.hasRegistrationDate || acc.inHandOverPending) {
      primaryStatus = 'ho_pending';
      statusLabel = 'HO Pending';
    } else {
      primaryStatus = 'inprogress';
      statusLabel = acc.isReadyForReg ? 'Ready for Reg.' : 'Inprogress';
    }

    // Merge best non-empty details across all rows for the same flat so UnitDetailModal shows complete info
    const mergedDetails: Record<string, string> = {};
    for (const r of acc.allRows) {
      if (!r.details) continue;
      for (const [dk, dv] of Object.entries(r.details)) {
        if (dv && !mergedDetails[dk]) mergedDetails[dk] = dv;
      }
    }
    if (acc.bestRow.details) {
      for (const [dk, dv] of Object.entries(acc.bestRow.details)) {
        if (dv) mergedDetails[dk] = dv;
      }
    }

    const mergedRow: ParsedUnitRow = {
      ...acc.bestRow,
      isRegistered: acc.hasRegistrationDate || acc.bestRow.isRegistered,
      isHandedOver: acc.inHandOverDone || acc.bestRow.isHandedOver,
      isOnHold: acc.isOnHold,
      isReadyForRegistration: acc.isReadyForReg || acc.bestRow.isReadyForRegistration,
      colPRegType: acc.unitType !== 'Other' ? acc.unitType : acc.bestRow.colPRegType,
      details: mergedDetails,
    };

    result.set(key, {
      flatKey: key,
      row: mergedRow,
      allRows: acc.allRows,
      unitType: acc.unitType,
      isInProgress: primaryStatus === 'inprogress',
      isRegistered: acc.hasRegistrationDate,
      isHandedOver: acc.inHandOverDone,
      isHandoverPending: primaryStatus === 'ho_pending',
      isOnHold: acc.isOnHold,
      isReadyForReg: acc.isReadyForReg,
      primaryStatus,
      statusLabel,
    });
  }

  return result;
}

export function getUnitTypeShortCode(ut: LiveUnitType): string {
  switch (ut) {
    case 'Builder':
      return 'BLD';
    case 'Landlord':
      return 'LL';
    case 'AGPA':
      return 'AGPA';
    case 'Mortgage':
      return 'MTG';
    default:
      return '';
  }
}

export function getUnitTypeTextClass(ut: LiveUnitType): string {
  switch (ut) {
    case 'Builder':
      return 'text-indigo-300';
    case 'Landlord':
      return 'text-purple-300';
    case 'AGPA':
      return 'text-cyan-300';
    case 'Mortgage':
      return 'text-orange-300';
    default:
      return 'text-slate-400';
  }
}
