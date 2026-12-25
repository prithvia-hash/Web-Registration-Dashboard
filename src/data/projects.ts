export type ProjectId =
  | 'prithvi'
  | 'gallaxy'
  | 'skypark'
  | 'heights'
  | 'brilliance'
  | 'glory'
  | 'delight'
  | 'grand'
  | 'signet';

export type GroupCategory =
  | '4-unit'
  | '6-unit-standard'
  | '6-unit-adjusted'
  | '8-unit-standard'
  | '8-unit-adjusted'
  | '10-unit-block'
  | '12-unit-building'
  | '13-unit-tower'
  | '14-unit-wing';

export type UnitType = '2 BHK' | '3 BHK' | '3+1 BHK' | '4 BHK';

export type WingTier = 'corner-3bhk' | 'wing-3bhk' | 'core-3bhk' | 'stack-2bhk' | 'suite-4bhk';

export type LocalUnitStatus = 'unmarked' | 'shortlisted' | 'available' | 'booked' | 'omitted';

export interface LocalUnitAnnotation {
  status: LocalUnitStatus;
  note: string;
}

export interface FloorLevel {
  levelIndex: number; // 0-based order
  shortLabel: string; // e.g. 'G', 'F1'..'F14' or 'L1 (GF)'..'L10 (F9)'
  fullLabel: string; // e.g. 'Ground / Podium', '1st Floor'..'14th Floor'
  prefix: string; // e.g. 'G', '1'..'14'
}

export interface FlatUnit {
  id: string; // e.g., 'B-401', 'N-G02', '901', '321'
  projectId: ProjectId;
  blockId: string;
  blockName: string;
  levelIndex: number;
  floorShortLabel: string;
  floorFullLabel: string;
  flatCode: string;
  slotNumber: number; // 1..28
  unitType: UnitType;
  wingTier: WingTier;
  wingLabel: string;
  areaSqFt?: string;
  areaSqM?: string;
  facing?: 'East' | 'West';
  isStructuralVoid?: boolean; // Omitted stack slots on lower podium levels (e.g. Skypark GF & Fl 1)
  isReraFloorException?: boolean; // e.g. Skypark Floor 1 stacks 07, 08, 21, 22 tagged 3 BHK
  confirmedDetail?: string;
}

export interface BlockSpec {
  id: string;
  name: string;
  phase?: 'Phase 1' | 'Phase 2';
  category: GroupCategory;
  categoryLabel: string;
  flatsPerFloor: 4 | 6 | 8 | 10 | 12 | 13 | 14;
  totalFloors: number;
  templateSlots: number;
  reraUnits: number;
  reraVariance: number;
  bhk2Count: number;
  bhk3Count: number;
  bhk3Plus1Count?: number;
  bhk4Count?: number;
  bhk2SqmRange?: string;
  bhk3SqmRange?: string;
  rangeLabel: string;
  varianceNote: string;
}

export interface UnitLayoutSpec {
  layoutType: string;
  blockWing?: string;
  configuration: string;
  facing?: 'East' | 'West';
  areaSqFt: string;
  areaSqM: string;
  note?: string;
}

export interface ProjectSpec {
  id: ProjectId;
  name: string;
  shortName: string;
  location: string;
  reraId: string;
  acresLabel?: string;
  groupTerm: 'Block' | 'Tower' | 'Wing' | 'Building';
  groupPlural: 'Blocks' | 'Towers' | 'Buildings';
  groupRangeLabel: string;
  levelsLabel: string;
  floorSortLabels: { topDown: string; bottomUp: string };
  availableBhkFilters: UnitType[];
  totalReraUnits: number;
  totalTemplateSlots: number;
  total2Bhk: number;
  total3Bhk: number;
  total3Plus1Bhk?: number;
  total4Bhk: number;
  confirmedExamplesSummary: string;
  portalNote: string;
  contactLines: string[];
  floorLevels: FloorLevel[];
  blocks: BlockSpec[];
  layouts?: UnitLayoutSpec[];
  additionalSizes?: string[];
  legendItems: { label: string; swatchClass: string }[];
  kpiCards: {
    label: string;
    value: string;
    subtext: string;
  }[];
  categoryFilters: {
    key: 'all' | GroupCategory;
    label: string;
  }[];
}

export const STANDARD_15_FLOORS: FloorLevel[] = [
  { levelIndex: 0, shortLabel: 'G', fullLabel: 'Ground / Podium', prefix: 'G' },
  { levelIndex: 1, shortLabel: 'F1', fullLabel: '1st Floor', prefix: '1' },
  { levelIndex: 2, shortLabel: 'F2', fullLabel: '2nd Floor', prefix: '2' },
  { levelIndex: 3, shortLabel: 'F3', fullLabel: '3rd Floor', prefix: '3' },
  { levelIndex: 4, shortLabel: 'F4', fullLabel: '4th Floor', prefix: '4' },
  { levelIndex: 5, shortLabel: 'F5', fullLabel: '5th Floor', prefix: '5' },
  { levelIndex: 6, shortLabel: 'F6', fullLabel: '6th Floor', prefix: '6' },
  { levelIndex: 7, shortLabel: 'F7', fullLabel: '7th Floor', prefix: '7' },
  { levelIndex: 8, shortLabel: 'F8', fullLabel: '8th Floor', prefix: '8' },
  { levelIndex: 9, shortLabel: 'F9', fullLabel: '9th Floor', prefix: '9' },
  { levelIndex: 10, shortLabel: 'F10', fullLabel: '10th Floor', prefix: '10' },
  { levelIndex: 11, shortLabel: 'F11', fullLabel: '11th Floor', prefix: '11' },
  { levelIndex: 12, shortLabel: 'F12', fullLabel: '12th Floor', prefix: '12' },
  { levelIndex: 13, shortLabel: 'F13', fullLabel: '13th Floor', prefix: '13' },
  { levelIndex: 14, shortLabel: 'F14', fullLabel: '14th Floor', prefix: '14' },
];

export const SKYPARK_10_FLOORS: FloorLevel[] = [
  { levelIndex: 1, shortLabel: 'L1 (GF)', fullLabel: '1st Residential Level (RERA GF)', prefix: '1' },
  { levelIndex: 2, shortLabel: 'L2 (F1)', fullLabel: '2nd Residential Level (RERA Floor 1)', prefix: '2' },
  { levelIndex: 3, shortLabel: 'L3 (F2)', fullLabel: '3rd Residential Level (RERA Floor 2)', prefix: '3' },
  { levelIndex: 4, shortLabel: 'L4 (F3)', fullLabel: '4th Residential Level (RERA Floor 3)', prefix: '4' },
  { levelIndex: 5, shortLabel: 'L5 (F4)', fullLabel: '5th Residential Level (RERA Floor 4)', prefix: '5' },
  { levelIndex: 6, shortLabel: 'L6 (F5)', fullLabel: '6th Residential Level (RERA Floor 5)', prefix: '6' },
  { levelIndex: 7, shortLabel: 'L7 (F6)', fullLabel: '7th Residential Level (RERA Floor 6)', prefix: '7' },
  { levelIndex: 8, shortLabel: 'L8 (F7)', fullLabel: '8th Residential Level (RERA Floor 7)', prefix: '8' },
  { levelIndex: 9, shortLabel: 'L9 (F8)', fullLabel: '9th Residential Level (RERA Floor 8)', prefix: '9' },
  { levelIndex: 10, shortLabel: 'L10 (F9)', fullLabel: '10th Residential Level (RERA Floor 9)', prefix: '10' },
];

export const HEIGHTS_10_FLOORS: FloorLevel[] = [
  { levelIndex: 1, shortLabel: 'F1', fullLabel: '1st Floor', prefix: '1' },
  { levelIndex: 2, shortLabel: 'F2', fullLabel: '2nd Floor', prefix: '2' },
  { levelIndex: 3, shortLabel: 'F3', fullLabel: '3rd Floor', prefix: '3' },
  { levelIndex: 4, shortLabel: 'F4', fullLabel: '4th Floor', prefix: '4' },
  { levelIndex: 5, shortLabel: 'F5', fullLabel: '5th Floor', prefix: '5' },
  { levelIndex: 6, shortLabel: 'F6', fullLabel: '6th Floor', prefix: '6' },
  { levelIndex: 7, shortLabel: 'F7', fullLabel: '7th Floor', prefix: '7' },
  { levelIndex: 8, shortLabel: 'F8', fullLabel: '8th Floor', prefix: '8' },
  { levelIndex: 9, shortLabel: 'F9', fullLabel: '9th Floor', prefix: '9' },
  { levelIndex: 10, shortLabel: 'F10', fullLabel: '10th Floor', prefix: '10' },
];

export const GLORY_8_FLOORS: FloorLevel[] = [
  { levelIndex: 1, shortLabel: 'F1 (GF)', fullLabel: '1st Floor (RERA GF)', prefix: '1' },
  { levelIndex: 2, shortLabel: 'F2 (R1)', fullLabel: '2nd Floor (RERA Floor 1)', prefix: '2' },
  { levelIndex: 3, shortLabel: 'F3 (R2)', fullLabel: '3rd Floor (RERA Floor 2)', prefix: '3' },
  { levelIndex: 4, shortLabel: 'F4 (R3)', fullLabel: '4th Floor (RERA Floor 3)', prefix: '4' },
  { levelIndex: 5, shortLabel: 'F5 (R4)', fullLabel: '5th Floor (RERA Floor 4)', prefix: '5' },
  { levelIndex: 6, shortLabel: 'F6 (R5)', fullLabel: '6th Floor (RERA Floor 5)', prefix: '6' },
  { levelIndex: 7, shortLabel: 'F7 (R6)', fullLabel: '7th Floor (RERA Floor 6)', prefix: '7' },
  { levelIndex: 8, shortLabel: 'F8 (R7)', fullLabel: '8th Floor (RERA Floor 7)', prefix: '8' },
];

export const DELIGHT_9_FLOORS: FloorLevel[] = [
  { levelIndex: 1, shortLabel: 'F1', fullLabel: '1st Floor', prefix: '1' },
  { levelIndex: 2, shortLabel: 'F2', fullLabel: '2nd Floor', prefix: '2' },
  { levelIndex: 3, shortLabel: 'F3', fullLabel: '3rd Floor', prefix: '3' },
  { levelIndex: 4, shortLabel: 'F4', fullLabel: '4th Floor', prefix: '4' },
  { levelIndex: 5, shortLabel: 'F5', fullLabel: '5th Floor', prefix: '5' },
  { levelIndex: 6, shortLabel: 'F6', fullLabel: '6th Floor', prefix: '6' },
  { levelIndex: 7, shortLabel: 'F7', fullLabel: '7th Floor', prefix: '7' },
  { levelIndex: 8, shortLabel: 'F8', fullLabel: '8th Floor', prefix: '8' },
  { levelIndex: 9, shortLabel: 'F9', fullLabel: '9th Floor', prefix: '9' },
];

export const GRAND_5_FLOORS: FloorLevel[] = [
  { levelIndex: 1, shortLabel: 'F1', fullLabel: '1st Floor', prefix: '1' },
  { levelIndex: 2, shortLabel: 'F2', fullLabel: '2nd Floor', prefix: '2' },
  { levelIndex: 3, shortLabel: 'F3', fullLabel: '3rd Floor', prefix: '3' },
  { levelIndex: 4, shortLabel: 'F4', fullLabel: '4th Floor', prefix: '4' },
  { levelIndex: 5, shortLabel: 'F5', fullLabel: '5th Floor', prefix: '5' },
];

export const SIGNET_8_FLOORS: FloorLevel[] = [
  { levelIndex: 1, shortLabel: 'F1', fullLabel: '1st Floor', prefix: '1' },
  { levelIndex: 2, shortLabel: 'F2', fullLabel: '2nd Floor', prefix: '2' },
  { levelIndex: 3, shortLabel: 'F3', fullLabel: '3rd Floor', prefix: '3' },
  { levelIndex: 4, shortLabel: 'F4', fullLabel: '4th Floor', prefix: '4' },
  { levelIndex: 5, shortLabel: 'F5', fullLabel: '5th Floor', prefix: '5' },
  { levelIndex: 6, shortLabel: 'F6', fullLabel: '6th Floor', prefix: '6' },
  { levelIndex: 7, shortLabel: 'F7', fullLabel: '7th Floor', prefix: '7' },
  { levelIndex: 8, shortLabel: 'F8', fullLabel: '8th Floor', prefix: '8' },
];

// ---------------------------------------------------------------------------
// 1. OM SREE PRITHVI (P02200005092) — 11 Blocks (A to K) · 892 Units
// ---------------------------------------------------------------------------
const PRITHVI_BLOCKS: BlockSpec[] = [
  {
    id: 'A',
    name: 'Block A',
    phase: 'Phase 1',
    category: '6-unit-adjusted',
    categoryLabel: '6-Unit RERA Adjusted',
    flatsPerFloor: 6,
    totalFloors: 15,
    templateSlots: 90,
    reraUnits: 88,
    reraVariance: -2,
    bhk2Count: 15,
    bhk3Count: 73,
    rangeLabel: 'A-G01 to A-1406',
    varianceNote:
      '88 RERA units (−2 omitted vs. 90-slot grid; 15 × 2 BHK + 73 × 3 BHK). Exact omitted floor slots are listed in the official Telangana RERA unit table.',
  },
  {
    id: 'B',
    name: 'Block B',
    phase: 'Phase 1',
    category: '4-unit',
    categoryLabel: '4-Unit Standard (All 3 BHK)',
    flatsPerFloor: 4,
    totalFloors: 15,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 60,
    rangeLabel: 'B-G01 to B-1404',
    varianceNote:
      'Full 60-unit grid verified (15 levels × 4 units/floor, all 3 BHK). Includes registration-confirmed unit B-401.',
  },
  {
    id: 'C',
    name: 'Block C',
    phase: 'Phase 1',
    category: '6-unit-adjusted',
    categoryLabel: '6-Unit RERA Adjusted',
    flatsPerFloor: 6,
    totalFloors: 15,
    templateSlots: 90,
    reraUnits: 86,
    reraVariance: -4,
    bhk2Count: 14,
    bhk3Count: 72,
    rangeLabel: 'C-G01 to C-1406',
    varianceNote:
      '86 RERA units (−4 omitted vs. 90-slot grid; 14 × 2 BHK + 72 × 3 BHK). One 2 BHK slot and three 3 BHK slots are omitted across levels.',
  },
  {
    id: 'D',
    name: 'Block D',
    phase: 'Phase 1',
    category: '6-unit-adjusted',
    categoryLabel: '6-Unit RERA Adjusted',
    flatsPerFloor: 6,
    totalFloors: 15,
    templateSlots: 90,
    reraUnits: 88,
    reraVariance: -2,
    bhk2Count: 15,
    bhk3Count: 73,
    rangeLabel: 'D-G01 to D-1406',
    varianceNote:
      '88 RERA units (−2 omitted vs. 90-slot grid; 15 × 2 BHK + 73 × 3 BHK). Exact omitted floor slots are listed in the official Telangana RERA unit table.',
  },
  {
    id: 'E',
    name: 'Block E',
    phase: 'Phase 1',
    category: '6-unit-adjusted',
    categoryLabel: '6-Unit RERA Adjusted',
    flatsPerFloor: 6,
    totalFloors: 15,
    templateSlots: 90,
    reraUnits: 89,
    reraVariance: -1,
    bhk2Count: 15,
    bhk3Count: 74,
    rangeLabel: 'E-G01 to E-1406',
    varianceNote:
      '89 RERA units (−1 omitted vs. 90-slot grid; 15 × 2 BHK + 74 × 3 BHK). Exact omitted floor slot is listed in the official Telangana RERA unit table.',
  },
  {
    id: 'F',
    name: 'Block F',
    phase: 'Phase 2',
    category: '6-unit-standard',
    categoryLabel: '6-Unit Standard',
    flatsPerFloor: 6,
    totalFloors: 15,
    templateSlots: 90,
    reraUnits: 90,
    reraVariance: 0,
    bhk2Count: 15,
    bhk3Count: 75,
    rangeLabel: 'F-G01 to F-1406',
    varianceNote:
      'Full 90-unit grid verified (15 × 2 BHK on Stack 05 + 75 × 3 BHK across Stacks 01–04 and 06).',
  },
  {
    id: 'G',
    name: 'Block G',
    phase: 'Phase 2',
    category: '6-unit-standard',
    categoryLabel: '6-Unit Standard',
    flatsPerFloor: 6,
    totalFloors: 15,
    templateSlots: 90,
    reraUnits: 90,
    reraVariance: 0,
    bhk2Count: 15,
    bhk3Count: 75,
    rangeLabel: 'G-G01 to G-1406',
    varianceNote:
      'Full 90-unit grid verified (15 × 2 BHK on Stack 05 + 75 × 3 BHK across Stacks 01–04 and 06).',
  },
  {
    id: 'H',
    name: 'Block H',
    phase: 'Phase 2',
    category: '6-unit-adjusted',
    categoryLabel: '6-Unit RERA Adjusted',
    flatsPerFloor: 6,
    totalFloors: 15,
    templateSlots: 90,
    reraUnits: 91,
    reraVariance: 1,
    bhk2Count: 15,
    bhk3Count: 76,
    rangeLabel: 'H-G01 to H-1406 (+1 unit)',
    varianceNote:
      '91 RERA units (+1 extra 3 BHK unit vs. 90-slot grid; 15 × 2 BHK + 76 × 3 BHK). Exact extra unit designation is listed in the official Telangana RERA table.',
  },
  {
    id: 'I',
    name: 'Block I',
    phase: 'Phase 2',
    category: '6-unit-standard',
    categoryLabel: '6-Unit Standard',
    flatsPerFloor: 6,
    totalFloors: 15,
    templateSlots: 90,
    reraUnits: 90,
    reraVariance: 0,
    bhk2Count: 15,
    bhk3Count: 75,
    rangeLabel: 'I-G01 to I-1406',
    varianceNote:
      'Full 90-unit grid verified (15 × 2 BHK on Stack 05 + 75 × 3 BHK across Stacks 01–04 and 06).',
  },
  {
    id: 'J',
    name: 'Block J',
    phase: 'Phase 2',
    category: '4-unit',
    categoryLabel: '4-Unit Standard (All 3 BHK)',
    flatsPerFloor: 4,
    totalFloors: 15,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 60,
    rangeLabel: 'J-G01 to J-1404',
    varianceNote:
      'Full 60-unit grid verified (15 levels × 4 units/floor, all 3 BHK).',
  },
  {
    id: 'K',
    name: 'Block K',
    phase: 'Phase 1',
    category: '4-unit',
    categoryLabel: '4-Unit Standard (All 3 BHK)',
    flatsPerFloor: 4,
    totalFloors: 15,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 60,
    rangeLabel: 'K-G01 to K-1404',
    varianceNote:
      'Full 60-unit grid verified (15 levels × 4 units/floor, all 3 BHK).',
  },
];

// ---------------------------------------------------------------------------
// 2. OM SREE GALLAXY (P02200004883) — 20 Towers (A to T) · 2,011 Units
// ---------------------------------------------------------------------------
interface GallaxyRawTower {
  id: string;
  flatsPerFloor: 6 | 8;
  bhk2Count: number;
  bhk3Count: number;
  reraUnits: number;
  bhk2SqmRange: string;
  bhk3SqmRange: string;
}

const GALLAXY_RAW_TOWERS: GallaxyRawTower[] = [
  { id: 'A', flatsPerFloor: 6, bhk2Count: 15, bhk3Count: 75, reraUnits: 90, bhk2SqmRange: '114–119', bhk3SqmRange: '127–206' },
  { id: 'B', flatsPerFloor: 8, bhk2Count: 4, bhk3Count: 116, reraUnits: 120, bhk2SqmRange: '114', bhk3SqmRange: '119–179' },
  { id: 'C', flatsPerFloor: 6, bhk2Count: 14, bhk3Count: 76, reraUnits: 90, bhk2SqmRange: '114–119', bhk3SqmRange: '119–206' },
  { id: 'D', flatsPerFloor: 6, bhk2Count: 2, bhk3Count: 88, reraUnits: 90, bhk2SqmRange: '114', bhk3SqmRange: '119–206' },
  { id: 'E', flatsPerFloor: 6, bhk2Count: 2, bhk3Count: 88, reraUnits: 90, bhk2SqmRange: '114', bhk3SqmRange: '119–206' },
  { id: 'F', flatsPerFloor: 6, bhk2Count: 16, bhk3Count: 74, reraUnits: 90, bhk2SqmRange: '114–134', bhk3SqmRange: '127–206' },
  { id: 'G', flatsPerFloor: 6, bhk2Count: 15, bhk3Count: 75, reraUnits: 90, bhk2SqmRange: '114–119', bhk3SqmRange: '127–206' },
  { id: 'H', flatsPerFloor: 8, bhk2Count: 15, bhk3Count: 105, reraUnits: 120, bhk2SqmRange: '114–119', bhk3SqmRange: '114–179' },
  { id: 'I', flatsPerFloor: 8, bhk2Count: 15, bhk3Count: 104, reraUnits: 119, bhk2SqmRange: '114–119', bhk3SqmRange: '114–179' },
  { id: 'J', flatsPerFloor: 8, bhk2Count: 15, bhk3Count: 105, reraUnits: 120, bhk2SqmRange: '114+', bhk3SqmRange: '114–179' },
  { id: 'K', flatsPerFloor: 6, bhk2Count: 15, bhk3Count: 75, reraUnits: 90, bhk2SqmRange: '114–119', bhk3SqmRange: '127–206' },
  { id: 'L', flatsPerFloor: 8, bhk2Count: 4, bhk3Count: 116, reraUnits: 120, bhk2SqmRange: '114', bhk3SqmRange: '119–179' },
  { id: 'M', flatsPerFloor: 6, bhk2Count: 12, bhk3Count: 78, reraUnits: 90, bhk2SqmRange: '114–119', bhk3SqmRange: '114–206' },
  { id: 'N', flatsPerFloor: 8, bhk2Count: 4, bhk3Count: 118, reraUnits: 122, bhk2SqmRange: '114', bhk3SqmRange: '119–179' },
  { id: 'O', flatsPerFloor: 6, bhk2Count: 14, bhk3Count: 76, reraUnits: 90, bhk2SqmRange: '114–119', bhk3SqmRange: '119–206' },
  { id: 'P', flatsPerFloor: 8, bhk2Count: 15, bhk3Count: 105, reraUnits: 120, bhk2SqmRange: '114–119', bhk3SqmRange: '114–199' },
  { id: 'Q', flatsPerFloor: 6, bhk2Count: 2, bhk3Count: 88, reraUnits: 90, bhk2SqmRange: '114', bhk3SqmRange: '119–206' },
  { id: 'R', flatsPerFloor: 6, bhk2Count: 15, bhk3Count: 75, reraUnits: 90, bhk2SqmRange: '114–119', bhk3SqmRange: '127–206' },
  { id: 'S', flatsPerFloor: 6, bhk2Count: 15, bhk3Count: 75, reraUnits: 90, bhk2SqmRange: '114–119', bhk3SqmRange: '127–206' },
  { id: 'T', flatsPerFloor: 6, bhk2Count: 15, bhk3Count: 75, reraUnits: 90, bhk2SqmRange: '114–119', bhk3SqmRange: '127–206' },
];

const GALLAXY_BLOCKS: BlockSpec[] = GALLAXY_RAW_TOWERS.map((t) => {
  const templateSlots = t.flatsPerFloor === 6 ? 90 : 120;
  const reraVariance = t.reraUnits - templateSlots;
  const category: GroupCategory =
    t.flatsPerFloor === 6
      ? '6-unit-standard'
      : reraVariance === 0
        ? '8-unit-standard'
        : '8-unit-adjusted';

  const categoryLabel =
    t.flatsPerFloor === 6
      ? '6-Unit Tower (Large 3 BHKs)'
      : reraVariance === 0
        ? '8-Unit Tower'
        : '8-Unit RERA Adjusted';

  const maxSlot = t.flatsPerFloor === 6 ? '06' : '08';
  const extraTag =
    reraVariance === 0
      ? ''
      : reraVariance > 0
        ? ` (+${reraVariance} units)`
        : ` (${reraVariance} unit)`;

  const varianceNote =
    reraVariance === 0
      ? `${t.reraUnits} RERA units (15 levels × ${t.flatsPerFloor} flats/floor): ${t.bhk2Count} × 2 BHK (${t.bhk2SqmRange} sq.m.) + ${t.bhk3Count} × 3 BHK (${t.bhk3SqmRange} sq.m.).`
      : reraVariance < 0
        ? `${t.reraUnits} RERA units (−1 vs. 120-slot grid; ${t.bhk2Count} × 2 BHK + ${t.bhk3Count} × 3 BHK). Public summaries do not specify which floor holds the omitted slot.`
        : `${t.reraUnits} RERA units (+2 extra 3 BHK units vs. 120-slot grid; ${t.bhk2Count} × 2 BHK + ${t.bhk3Count} × 3 BHK). Includes confirmed unit N-G02 (1,785 sq.ft.).`;

  return {
    id: t.id,
    name: `Tower ${t.id}`,
    category,
    categoryLabel,
    flatsPerFloor: t.flatsPerFloor,
    totalFloors: 15,
    templateSlots,
    reraUnits: t.reraUnits,
    reraVariance,
    bhk2Count: t.bhk2Count,
    bhk3Count: t.bhk3Count,
    bhk2SqmRange: t.bhk2SqmRange,
    bhk3SqmRange: t.bhk3SqmRange,
    rangeLabel: `${t.id}-G01 to ${t.id}-14${maxSlot}${extraTag}`,
    varianceNote,
  };
});

const GALLAXY_LAYOUTS: UnitLayoutSpec[] = [
  { layoutType: 'Unit 04', configuration: '2 BHK', facing: 'East', areaSqFt: '1,230 sq.ft.', areaSqM: '~114 sq.m.' },
  { layoutType: 'Unit 01', configuration: '2 BHK', facing: 'East', areaSqFt: '1,285 sq.ft.', areaSqM: '~119 sq.m.' },
  { layoutType: 'Unit 05', configuration: '3 BHK', facing: 'West', areaSqFt: '1,370 sq.ft.', areaSqM: '~127 sq.m.' },
  { layoutType: 'Unit 02', configuration: '3 BHK', facing: 'West', areaSqFt: '1,445 sq.ft.', areaSqM: '~134 sq.m.' },
  { layoutType: 'Unit 06', configuration: '3 BHK', facing: 'West', areaSqFt: '1,580 sq.ft.', areaSqM: '~147 sq.m.' },
  { layoutType: 'Unit 07', configuration: '3 BHK', facing: 'West', areaSqFt: '1,690 sq.ft.', areaSqM: '~157 sq.m.', note: 'Confirmed on O-505' },
  { layoutType: 'Unit 08', configuration: '3 BHK', facing: 'West', areaSqFt: '1,720 sq.ft.', areaSqM: '~160 sq.m.' },
  { layoutType: 'Unit 09', configuration: '3 BHK', facing: 'West', areaSqFt: '1,910 sq.ft.', areaSqM: '~177 sq.m.' },
  { layoutType: 'Unit 10', configuration: '3 BHK', facing: 'East', areaSqFt: '1,935 sq.ft.', areaSqM: '~180 sq.m.' },
  { layoutType: 'Unit 11', configuration: '3 BHK', facing: 'East', areaSqFt: '1,935 sq.ft.', areaSqM: '~180 sq.m.' },
  { layoutType: 'Unit 12', configuration: '3 BHK', facing: 'East', areaSqFt: '2,180 sq.ft.', areaSqM: '~203 sq.m.', note: '90-unit towers' },
  { layoutType: 'Unit 03', configuration: '3 BHK', facing: 'West', areaSqFt: '2,225 sq.ft.', areaSqM: '~207 sq.m.', note: '90-unit towers' },
];

// ---------------------------------------------------------------------------
// 3. OM SREE SKYPARK (P02200005110) — 2 Wings (A & B) · 28 Stacks · 272 Units
// ---------------------------------------------------------------------------
interface SkyparkStackSpec {
  stack: number; // 1..28
  blockId: 'A' | 'B';
  config: '3 BHK' | '4 BHK';
  hasFloor1Exception?: boolean; // Stacks 07, 08, 21, 22 tagged as 3 BHK on RERA Floor 1 (level 2)
  omittedLowerLevels?: boolean; // Stacks 10, 11, 18, 19 omitted on GF & Floor 1 (levels 1 & 2)
  areaSqM: string;
  areaSqFt: string;
  shortSqFt: string;
  facing: 'East' | 'West';
}

const SKYPARK_STACKS: SkyparkStackSpec[] = [
  // Block A (North Wing) — Stacks 01 to 14
  { stack: 1, blockId: 'A', config: '4 BHK', areaSqM: '264.77', areaSqFt: '2,850 sq.ft.', shortSqFt: '2,850 sf', facing: 'East' },
  { stack: 2, blockId: 'A', config: '3 BHK', areaSqM: '207.63', areaSqFt: '2,235 sq.ft.', shortSqFt: '2,235 sf', facing: 'East' },
  { stack: 3, blockId: 'A', config: '3 BHK', areaSqM: '207.63', areaSqFt: '2,235 sq.ft.', shortSqFt: '2,235 sf', facing: 'East' },
  { stack: 4, blockId: 'A', config: '3 BHK', areaSqM: '168.61', areaSqFt: '1,815 sq.ft.', shortSqFt: '1,815 sf', facing: 'East' },
  { stack: 5, blockId: 'A', config: '3 BHK', areaSqM: '207.63', areaSqFt: '2,235 sq.ft.', shortSqFt: '2,235 sf', facing: 'East' },
  { stack: 6, blockId: 'A', config: '3 BHK', areaSqM: '168.61', areaSqFt: '1,815 sq.ft.', shortSqFt: '1,815 sf', facing: 'East' },
  { stack: 7, blockId: 'A', config: '4 BHK', hasFloor1Exception: true, areaSqM: '241.54', areaSqFt: '2,600 sq.ft.', shortSqFt: '2,600 sf', facing: 'East' },
  { stack: 8, blockId: 'A', config: '4 BHK', hasFloor1Exception: true, areaSqM: '241.54', areaSqFt: '2,600 sq.ft.', shortSqFt: '2,600 sf', facing: 'West' },
  { stack: 9, blockId: 'A', config: '3 BHK', areaSqM: '201.13', areaSqFt: '2,165 sq.ft.', shortSqFt: '2,165 sf', facing: 'West' },
  { stack: 10, blockId: 'A', config: '3 BHK', omittedLowerLevels: true, areaSqM: '201.13', areaSqFt: '2,165 sq.ft.', shortSqFt: '2,165 sf', facing: 'West' },
  { stack: 11, blockId: 'A', config: '3 BHK', omittedLowerLevels: true, areaSqM: '201.13', areaSqFt: '2,165 sq.ft.', shortSqFt: '2,165 sf', facing: 'West' },
  { stack: 12, blockId: 'A', config: '3 BHK', areaSqM: '186.73', areaSqFt: '2,010 sq.ft.', shortSqFt: '2,010 sf', facing: 'West' },
  { stack: 13, blockId: 'A', config: '3 BHK', areaSqM: '186.73', areaSqFt: '2,010 sq.ft.', shortSqFt: '2,010 sf', facing: 'West' },
  { stack: 14, blockId: 'A', config: '4 BHK', areaSqM: '264.77', areaSqFt: '2,850 sq.ft.', shortSqFt: '2,850 sf', facing: 'West' },
  // Block B (South Wing) — Stacks 15 to 28
  { stack: 15, blockId: 'B', config: '4 BHK', areaSqM: '264.77', areaSqFt: '2,850 sq.ft.', shortSqFt: '2,850 sf', facing: 'East' },
  { stack: 16, blockId: 'B', config: '3 BHK', areaSqM: '207.63', areaSqFt: '2,235 sq.ft.', shortSqFt: '2,235 sf', facing: 'East' },
  { stack: 17, blockId: 'B', config: '3 BHK', areaSqM: '207.63', areaSqFt: '2,235 sq.ft.', shortSqFt: '2,235 sf', facing: 'East' },
  { stack: 18, blockId: 'B', config: '3 BHK', omittedLowerLevels: true, areaSqM: '168.61', areaSqFt: '1,815 sq.ft.', shortSqFt: '1,815 sf', facing: 'East' },
  { stack: 19, blockId: 'B', config: '3 BHK', omittedLowerLevels: true, areaSqM: '207.63', areaSqFt: '2,235 sq.ft.', shortSqFt: '2,235 sf', facing: 'East' },
  { stack: 20, blockId: 'B', config: '3 BHK', areaSqM: '168.61', areaSqFt: '1,815 sq.ft.', shortSqFt: '1,815 sf', facing: 'East' },
  { stack: 21, blockId: 'B', config: '4 BHK', hasFloor1Exception: true, areaSqM: '241.54', areaSqFt: '2,600 sq.ft.', shortSqFt: '2,600 sf', facing: 'East' },
  { stack: 22, blockId: 'B', config: '4 BHK', hasFloor1Exception: true, areaSqM: '241.54', areaSqFt: '2,600 sq.ft.', shortSqFt: '2,600 sf', facing: 'West' },
  { stack: 23, blockId: 'B', config: '3 BHK', areaSqM: '201.13', areaSqFt: '2,165 sq.ft.', shortSqFt: '2,165 sf', facing: 'West' },
  { stack: 24, blockId: 'B', config: '3 BHK', areaSqM: '201.13', areaSqFt: '2,165 sq.ft.', shortSqFt: '2,165 sf', facing: 'West' },
  { stack: 25, blockId: 'B', config: '3 BHK', areaSqM: '201.13', areaSqFt: '2,165 sq.ft.', shortSqFt: '2,165 sf', facing: 'West' },
  { stack: 26, blockId: 'B', config: '3 BHK', areaSqM: '186.73', areaSqFt: '2,010 sq.ft.', shortSqFt: '2,010 sf', facing: 'West' },
  { stack: 27, blockId: 'B', config: '3 BHK', areaSqM: '186.73', areaSqFt: '2,010 sq.ft.', shortSqFt: '2,010 sf', facing: 'West' },
  { stack: 28, blockId: 'B', config: '4 BHK', areaSqM: '264.77', areaSqFt: '2,850 sq.ft.', shortSqFt: '2,850 sf', facing: 'West' },
];

const SKYPARK_BLOCKS: BlockSpec[] = [
  {
    id: 'A',
    name: 'Block A (North Wing)',
    category: '14-unit-wing',
    categoryLabel: '14-Stack Wing (Stacks 01–14)',
    flatsPerFloor: 14,
    totalFloors: 10,
    templateSlots: 140,
    reraUnits: 136,
    reraVariance: -4,
    bhk2Count: 0,
    bhk3Count: 98,
    bhk4Count: 38,
    rangeLabel: '101–1014 (Stacks 01–14)',
    varianceNote:
      '136 units across 10 residential levels (98 × 3 BHK + 38 × 4 BHK). Stacks 10 & 11 are omitted on L1 (GF) & L2 (Floor 1); units 207 & 208 (2,600 sq.ft.) are tagged 3 BHK on Floor 1.',
  },
  {
    id: 'B',
    name: 'Block B (South Wing)',
    category: '14-unit-wing',
    categoryLabel: '14-Stack Wing (Stacks 15–28)',
    flatsPerFloor: 14,
    totalFloors: 10,
    templateSlots: 140,
    reraUnits: 136,
    reraVariance: -4,
    bhk2Count: 0,
    bhk3Count: 98,
    bhk4Count: 38,
    rangeLabel: '115–1028 (Stacks 15–28)',
    varianceNote:
      '136 units across 10 residential levels (98 × 3 BHK + 38 × 4 BHK). Stacks 18 & 19 are omitted on L1 (GF) & L2 (Floor 1); units 221 & 222 (2,600 sq.ft.) are tagged 3 BHK on Floor 1.',
  },
];

// ---------------------------------------------------------------------------
// 4. OM SREE HEIGHTS (P02200002234) — 10 Blocks (A to J) · 620 Units
// ---------------------------------------------------------------------------
const HEIGHTS_BLOCKS: BlockSpec[] = [
  {
    id: 'A',
    name: 'Block A',
    category: '6-unit-standard',
    categoryLabel: '6-Unit Block (10 × 2 BHK + 50 × 3 BHK)',
    flatsPerFloor: 6,
    totalFloors: 10,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 10,
    bhk3Count: 50,
    bhk2SqmRange: '89.0',
    bhk3SqmRange: '135.0–161.0',
    rangeLabel: 'A-101 to A-1006',
    varianceNote:
      '60 RERA units (10 floors × 6 flats/floor): 10 × 2 BHK (89.0 sq.m. carpet on Stack 05) + 50 × 3 BHK (135.0–161.0 sq.m. carpet). Includes registered address A-501.',
  },
  {
    id: 'B',
    name: 'Block B',
    category: '8-unit-standard',
    categoryLabel: '8-Unit Block (All 3 BHK)',
    flatsPerFloor: 8,
    totalFloors: 10,
    templateSlots: 80,
    reraUnits: 80,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 80,
    bhk3SqmRange: '124.0–165.0',
    rangeLabel: 'B-101 to B-1008',
    varianceNote:
      '80 RERA units (10 floors × 8 flats/floor): all 3 BHK (124.0–165.0 sq.m. carpet area, up to large ~2,780–2,950 sq.ft. SBUA).',
  },
  {
    id: 'C',
    name: 'Block C',
    category: '6-unit-standard',
    categoryLabel: '6-Unit Block (All 3 BHK)',
    flatsPerFloor: 6,
    totalFloors: 10,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 60,
    bhk3SqmRange: '129.0–157.0',
    rangeLabel: 'C-101 to C-1006',
    varianceNote:
      '60 RERA units (10 floors × 6 flats/floor): all 3 BHK (129.0–157.0 sq.m. carpet area).',
  },
  {
    id: 'D',
    name: 'Block D',
    category: '6-unit-standard',
    categoryLabel: '6-Unit Block (All 3 BHK)',
    flatsPerFloor: 6,
    totalFloors: 10,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 60,
    bhk3SqmRange: '124.0–172.0',
    rangeLabel: 'D-101 to D-1006',
    varianceNote:
      '60 RERA units (10 floors × 6 flats/floor): all 3 BHK, reaching the largest 172.0 sq.m. carpet (~2,950 sq.ft. SBUA) layouts in the community.',
  },
  {
    id: 'E',
    name: 'Block E',
    category: '6-unit-standard',
    categoryLabel: '6-Unit Block (All 3 BHK)',
    flatsPerFloor: 6,
    totalFloors: 10,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 60,
    bhk3SqmRange: '139.0–165.0',
    rangeLabel: 'E-101 to E-1006',
    varianceNote:
      '60 RERA units (10 floors × 6 flats/floor): all 3 BHK (139.0–165.0 sq.m. carpet area).',
  },
  {
    id: 'F',
    name: 'Block F',
    category: '6-unit-standard',
    categoryLabel: '6-Unit Block (All 3 BHK)',
    flatsPerFloor: 6,
    totalFloors: 10,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 60,
    bhk3SqmRange: '139.0–165.0',
    rangeLabel: 'F-101 to F-1006',
    varianceNote:
      '60 RERA units (10 floors × 6 flats/floor): all 3 BHK (139.0–165.0 sq.m. carpet area).',
  },
  {
    id: 'G',
    name: 'Block G',
    category: '6-unit-standard',
    categoryLabel: '6-Unit Block (10 × 2 BHK + 50 × 3 BHK)',
    flatsPerFloor: 6,
    totalFloors: 10,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 10,
    bhk3Count: 50,
    bhk2SqmRange: '97.0–98.0',
    bhk3SqmRange: '111.0–127.0',
    rangeLabel: 'G-101 to G-1006',
    varianceNote:
      '60 RERA units (10 floors × 6 flats/floor): 10 × 2 BHK (97.0–98.0 sq.m. carpet) + 50 × 3 BHK (111.0–127.0 sq.m. carpet).',
  },
  {
    id: 'H',
    name: 'Block H',
    category: '6-unit-standard',
    categoryLabel: '6-Unit Block (All 3 BHK)',
    flatsPerFloor: 6,
    totalFloors: 10,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 60,
    bhk3SqmRange: '104.0–125.0',
    rangeLabel: 'H-101 to H-1006',
    varianceNote:
      '60 RERA units (10 floors × 6 flats/floor): all compact/mid-size 3 BHK (104.0–125.0 sq.m. carpet area).',
  },
  {
    id: 'I',
    name: 'Block I',
    category: '8-unit-standard',
    categoryLabel: '8-Unit Block (40 × 2 BHK + 40 × 3 BHK)',
    flatsPerFloor: 8,
    totalFloors: 10,
    templateSlots: 80,
    reraUnits: 80,
    reraVariance: 0,
    bhk2Count: 40,
    bhk3Count: 40,
    bhk2SqmRange: '82.0–86.0',
    bhk3SqmRange: '121.0–125.0',
    rangeLabel: 'I-101 to I-1008',
    varianceNote:
      '80 RERA units (10 floors × 8 flats/floor): 40 × 2 BHK (82.0–86.0 sq.m. carpet) + 40 × 3 BHK (121.0–125.0 sq.m. carpet). Includes confirmed units I-702 and I-1004.',
  },
  {
    id: 'J',
    name: 'Block J',
    category: '4-unit',
    categoryLabel: '4-Unit Block (1 × 2 BHK + 39 × 3 BHK)',
    flatsPerFloor: 4,
    totalFloors: 10,
    templateSlots: 40,
    reraUnits: 40,
    reraVariance: 0,
    bhk2Count: 1,
    bhk3Count: 39,
    bhk2SqmRange: '85.0',
    bhk3SqmRange: '131.0–165.0',
    rangeLabel: 'J-101 to J-1004',
    varianceNote:
      '40 RERA units (10 floors × 4 flats/floor): 1 × 2 BHK (85.0 sq.m. carpet) + 39 × 3 BHK (131.0–165.0 sq.m. carpet).',
  },
];

const HEIGHTS_LAYOUTS: UnitLayoutSpec[] = [
  { layoutType: '2 BHK Group', configuration: '2 BHK (5 layouts)', facing: 'East', areaSqFt: '1,280 · 1,330 · 1,390 sq.ft.', areaSqM: '82.0–98.0 sq.m. carpet', note: 'East-facing & base variants (Blocks A, G, I, J)' },
  { layoutType: '2 BHK Group', configuration: '2 BHK (West)', facing: 'West', areaSqFt: '1,400 · 1,430 · 1,455 · 1,485 sq.ft.', areaSqM: '82.0–98.0 sq.m. carpet', note: 'West-facing 2 BHK variants (61 units total)' },
  { layoutType: 'Compact / Std 3 BHK', configuration: '3 BHK (Mid-size)', facing: 'East', areaSqFt: '1,700 – 2,265 sq.ft.', areaSqM: '104.0–139.0 sq.m. carpet', note: '1700, 1715, 1810, 1825, 1900, 1970, 2000, 2010, 2052/2055, 2070, 2080, 2105, 2120, 2165, 2200, 2265 sf' },
  { layoutType: 'Large / Corner 3 BHK', configuration: '3 BHK (Large)', facing: 'West', areaSqFt: '2,410 – 2,950 sq.ft.', areaSqM: '140.0–172.0 sq.m. carpet', note: '2410, 2420, 2450, 2459, 2500, 2520 (Unit 804), 2545, 2635/2640, 2660, 2700, 2780 (Unit 604), 2808, 2940, 2950 sf' },
];

// ---------------------------------------------------------------------------
// 5. OM SREE BRILLIANCE (P02200002235) — 5 Blocks (A to E) · 200 Res / 211 RERA
// ---------------------------------------------------------------------------
const BRILLIANCE_BLOCKS: BlockSpec[] = [
  {
    id: 'A',
    name: 'Block A',
    category: '4-unit',
    categoryLabel: '4 Corner Flats/Floor (3 BHK + 11 Non-Res)',
    flatsPerFloor: 4,
    totalFloors: 10,
    templateSlots: 40,
    reraUnits: 51,
    reraVariance: 11,
    bhk2Count: 0,
    bhk3Count: 40,
    bhk3SqmRange: '126.0–134.0',
    rangeLabel: 'A-101 to A-1004 (+11 non-res)',
    varianceNote:
      '40 residential 3 BHK corner apartments (10 floors × 4/floor, 126.0–134.0 sq.m. carpet). RERA lists 51 total entries under Block A including 11 non-residential/commercial units.',
  },
  {
    id: 'B',
    name: 'Block B',
    category: '4-unit',
    categoryLabel: '4 Corner Flats/Floor (All 3 BHK)',
    flatsPerFloor: 4,
    totalFloors: 10,
    templateSlots: 40,
    reraUnits: 40,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 40,
    bhk3SqmRange: '126.0–134.0',
    rangeLabel: 'B-101 to B-1004',
    varianceNote:
      '40 residential 3 BHK corner apartments (10 floors × 4/floor, 126.0–134.0 sq.m. carpet). Includes confirmed deed record B-201 and Unit 1 (2,200 sq.ft. East).',
  },
  {
    id: 'C',
    name: 'Block C',
    category: '4-unit',
    categoryLabel: '4 Corner Flats/Floor (All 3 BHK)',
    flatsPerFloor: 4,
    totalFloors: 10,
    templateSlots: 40,
    reraUnits: 40,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 40,
    bhk3SqmRange: '124.0–134.0',
    rangeLabel: 'C-101 to C-1004',
    varianceNote:
      '40 residential 3 BHK corner apartments (10 floors × 4/floor, 124.0–134.0 sq.m. carpet).',
  },
  {
    id: 'D',
    name: 'Block D',
    category: '4-unit',
    categoryLabel: '4 Corner Flats/Floor (All 3 BHK)',
    flatsPerFloor: 4,
    totalFloors: 10,
    templateSlots: 40,
    reraUnits: 40,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 40,
    bhk3SqmRange: '126.0–134.0',
    rangeLabel: 'D-101 to D-1004',
    varianceNote:
      '40 residential 3 BHK corner apartments (10 floors × 4/floor, 126.0–134.0 sq.m. carpet). Includes confirmed address D-402 (2,195 sq.ft. East).',
  },
  {
    id: 'E',
    name: 'Block E',
    category: '4-unit',
    categoryLabel: '4 Corner Flats/Floor (All 3 BHK)',
    flatsPerFloor: 4,
    totalFloors: 10,
    templateSlots: 40,
    reraUnits: 40,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 40,
    bhk3SqmRange: '126.0–134.0',
    rangeLabel: 'E-101 to E-1004',
    varianceNote:
      '40 residential 3 BHK corner apartments (10 floors × 4/floor, 126.0–134.0 sq.m. carpet). Includes confirmed address E-702 (2,195 sq.ft. East).',
  },
];

const BRILLIANCE_LAYOUTS: UnitLayoutSpec[] = [
  { layoutType: 'Unit 01 (x01 stack)', configuration: '3 BHK Corner', facing: 'East', areaSqFt: '2,200 sq.ft.', areaSqM: '204.39 sq.m. SBUA', note: 'Confirmed on Block B Unit 1 & Unit 1001' },
  { layoutType: 'Unit 02 (x02 stack)', configuration: '3 BHK Corner', facing: 'East', areaSqFt: '2,195 sq.ft.', areaSqM: '203.92 sq.m. SBUA', note: 'Confirmed on Unit 202, D-402, E-702 & Unit 902' },
  { layoutType: 'Unit 03 (x03 stack)', configuration: '3 BHK Corner', facing: 'West', areaSqFt: '2,130 sq.ft.', areaSqM: '197.88 sq.m. SBUA (~1,341 sf carpet)' },
  { layoutType: 'Unit 04 (x04 stack)', configuration: '3 BHK Corner', facing: 'West', areaSqFt: '2,140 sq.ft.', areaSqM: '198.81 sq.m. SBUA' },
];

// ---------------------------------------------------------------------------
// 6. OM SREE GLORY (P02200006472) — 1 Single Tower · 8 Floors · 102 Units
// ---------------------------------------------------------------------------
interface GloryStackSpec {
  stack: number; // 1..13
  config: '3 BHK' | '4 BHK';
  areaSqFt: string;
  shortSqFt: string;
  areaSqM: string;
  facing?: 'East' | 'West';
  examples: string;
}

const GLORY_STACKS: GloryStackSpec[] = [
  { stack: 1, config: '4 BHK', areaSqFt: '3,259 sq.ft.', shortSqFt: '3,259 sf', areaSqM: '302.77 sq.m.', examples: '201, 301–501 (3,259), 601 (3,340), 801 (3,259)' },
  { stack: 2, config: '3 BHK', areaSqFt: '2,356 sq.ft.', shortSqFt: '2,356 sf', areaSqM: '218.88 sq.m.', examples: '102–202 (2,347), 302 & 702 (2,356)' },
  { stack: 3, config: '3 BHK', areaSqFt: '2,356 sq.ft.', shortSqFt: '2,356 sf', areaSqM: '218.88 sq.m.', examples: '103–403 (2,356), 803 (2,349 East)' },
  { stack: 4, config: '3 BHK', areaSqFt: '2,443 sq.ft.', shortSqFt: '2,443 sf', areaSqM: '226.96 sq.m.', examples: '104, 304 (2,443)' },
  { stack: 5, config: '3 BHK', areaSqFt: '2,357 sq.ft.', shortSqFt: '2,357 sf', areaSqM: '218.97 sq.m.', facing: 'East', examples: '205, 305 (2,357 East), 605' },
  { stack: 6, config: '4 BHK', areaSqFt: '3,546 sq.ft.', shortSqFt: '3,546 sf', areaSqM: '329.43 sq.m.', examples: '106, 206, Unit 306 (3,546)' },
  { stack: 7, config: '3 BHK', areaSqFt: '2,409 sq.ft.', shortSqFt: '2,409 sf', areaSqM: '223.80 sq.m.', facing: 'West', examples: '107, 207, 307 (2,409 West)' },
  { stack: 8, config: '4 BHK', areaSqFt: '2,875 sq.ft.', shortSqFt: '2,875 sf', areaSqM: '267.10 sq.m.', facing: 'West', examples: '108, 208, Unit 308 (2,875 West)' },
  { stack: 9, config: '3 BHK', areaSqFt: '2,438 sq.ft.', shortSqFt: '2,438 sf', areaSqM: '226.50 sq.m.', examples: '109, 209, 509 (2,438)' },
  { stack: 10, config: '3 BHK', areaSqFt: '2,204 sq.ft.', shortSqFt: '2,204 sf', areaSqM: '204.76 sq.m.', facing: 'West', examples: '110, 210 (2,204 West)' },
  { stack: 11, config: '3 BHK', areaSqFt: '2,204 sq.ft.', shortSqFt: '2,204 sf', areaSqM: '204.76 sq.m.', facing: 'West', examples: '111, 211 (2,204 West)' },
  { stack: 12, config: '3 BHK', areaSqFt: '2,204 sq.ft.', shortSqFt: '2,204 sf', areaSqM: '204.76 sq.m.', facing: 'West', examples: '112, 212, 812 (2,204 West)' },
  { stack: 13, config: '4 BHK', areaSqFt: '3,364 sq.ft.', shortSqFt: '3,364 sf', areaSqM: '312.53 sq.m.', examples: '213, 313 (3,364; 2–3 slots omitted in RERA)' },
];

const GLORY_BLOCKS: BlockSpec[] = [
  {
    id: 'T1',
    name: 'Single Tower',
    category: '13-unit-tower',
    categoryLabel: 'Single Tower · Stacks 01 to 13',
    flatsPerFloor: 13,
    totalFloors: 8,
    templateSlots: 104,
    reraUnits: 102,
    reraVariance: -2,
    bhk2Count: 0,
    bhk3Count: 73,
    bhk4Count: 29,
    rangeLabel: '101 to 812/813',
    varianceNote:
      '102 RERA residences across 8 residential floors (73 × 3 BHK + 29 × 4 BHK). Out of the 8 × 13 = 104 grid, 2 slots are omitted in RERA (and 3 slots across x13 / 1st floor are adjusted to yield 29 × 4 BHKs).',
  },
];

// ---------------------------------------------------------------------------
// 7. OM SREE DELIGHT (P02200001809) — 3 Blocks (A, B, C) · 9 Floors · 270 Units
// ---------------------------------------------------------------------------
interface DelightStackSpec {
  stack: number; // 1..10
  config: '2 BHK' | '3 BHK';
  areaSqFt: string;
  shortSqFt: string;
  areaSqM: string;
  note: string;
}

const DELIGHT_STACKS: DelightStackSpec[] = [
  { stack: 1, config: '3 BHK', areaSqFt: '1,865 sq.ft.', shortSqFt: '1,865 sf', areaSqM: '90.0–115.0 sq.m. carpet', note: 'Verified on Unit 201 (1,865 sq.ft.)' },
  { stack: 2, config: '2 BHK', areaSqFt: '1,235 sq.ft.', shortSqFt: '1,235 sf', areaSqM: '74.0–81.0 sq.m. carpet', note: 'Verified on Units 202, 702 & A-502' },
  { stack: 3, config: '3 BHK', areaSqFt: '1,750 sq.ft.', shortSqFt: '1,750 sf', areaSqM: '90.0–115.0 sq.m. carpet', note: 'Verified on Flat B-103 (1,750 sq.ft.)' },
  { stack: 4, config: '2 BHK', areaSqFt: '1,235–1,355 sq.ft.', shortSqFt: '2 BHK*', areaSqM: '74.0–81.0 sq.m. carpet', note: 'One of x04/x08 is the 3rd 2 BHK stack per floor' },
  { stack: 5, config: '2 BHK', areaSqFt: '1,235 sq.ft.', shortSqFt: '1,235 sf', areaSqM: '74.0–81.0 sq.m. carpet', note: 'Verified on Units 405, 905' },
  { stack: 6, config: '3 BHK', areaSqFt: '1,500 sq.ft.', shortSqFt: '1,500 sf', areaSqM: '90.0–115.0 sq.m. carpet', note: 'Verified on Flats A-406, A-506, A-906, B-906' },
  { stack: 7, config: '3 BHK', areaSqFt: '1,500 sq.ft.', shortSqFt: '1,500 sf', areaSqM: '90.0–115.0 sq.m. carpet', note: 'Verified on Unit 807 (1,500 sq.ft.)' },
  { stack: 8, config: '3 BHK', areaSqFt: '1,490–1,670 sq.ft.', shortSqFt: '3 BHK*', areaSqM: '90.0–115.0 sq.m. carpet', note: 'One of x04/x08 is a 3 BHK stack per floor' },
  { stack: 9, config: '3 BHK', areaSqFt: '1,525 sq.ft.', shortSqFt: '1,525 sf', areaSqM: '90.0–115.0 sq.m. carpet', note: 'Verified on Units 209, 409 (1,525 sq.ft.)' },
  { stack: 10, config: '3 BHK', areaSqFt: '1,920 sq.ft.', shortSqFt: '1,920 sf', areaSqM: '90.0–115.0 sq.m. carpet', note: 'Largest 3 BHK — verified on Unit 410 (1,920 sq.ft.)' },
];

const DELIGHT_BLOCKS: BlockSpec[] = (['A', 'B', 'C'] as const).map((id) => ({
  id,
  name: `Block ${id}`,
  category: '10-unit-block',
  categoryLabel: '10 Flats/Floor (30 × 2 BHK + 60 × 3 BHK)',
  flatsPerFloor: 10,
  totalFloors: 9,
  templateSlots: 90,
  reraUnits: 90,
  reraVariance: 0,
  bhk2Count: 30,
  bhk3Count: 60,
  bhk2SqmRange: '74.0–81.0',
  bhk3SqmRange: '90.0–115.0',
  rangeLabel: `${id}-101 to ${id}-910`,
  varianceNote: `90 RERA units (9 floors × 10 flats/floor): 30 × 2 BHK (74.0–81.0 sq.m. carpet; 1,235–1,355 sq.ft. SBUA) + 60 × 3 BHK (90.0–115.0 sq.m. carpet; 1,490–1,920 sq.ft. SBUA).`,
}));

const DELIGHT_LAYOUTS: UnitLayoutSpec[] = DELIGHT_STACKS.map((s) => ({
  layoutType: `x${s.stack.toString().padStart(2, '0')} stack`,
  configuration: s.config,
  facing: s.stack <= 5 ? 'East' : 'West',
  areaSqFt: s.areaSqFt,
  areaSqM: s.areaSqM,
  note: s.note,
}));

// ---------------------------------------------------------------------------
// 8. OM SREE GRAND (P02200001668) — 1 Building · 5 Floors · 12 Stacks · 60 Units
// ---------------------------------------------------------------------------
interface GrandStackSpec {
  stack: number; // 1..12
  config: '3 BHK' | '3+1 BHK';
  areaSqFt: string;
  shortSqFt: string;
  areaSqM: string;
  reraAreaSqFt: string;
  note: string;
}

const GRAND_STACKS: GrandStackSpec[] = [
  {
    stack: 1,
    config: '3 BHK',
    areaSqFt: '~2,810 sq.ft.',
    shortSqFt: '~2,810 sf',
    areaSqM: '177.81 sq.m. (~1,914 sq.ft. RERA net)',
    reraAreaSqFt: '~1,914 sq.ft.',
    note: 'Larger 3 BHK tier (177.81 sq.m. RERA net/built-up)',
  },
  {
    stack: 2,
    config: '3 BHK',
    areaSqFt: '2,225–2,250 sq.ft.',
    shortSqFt: '2,225–2,250 sf',
    areaSqM: '141.88 sq.m. (~1,527 sq.ft. RERA net)',
    reraAreaSqFt: '~1,527 sq.ft.',
    note: 'Entry 3 BHK tier (2,225–2,250 sq.ft. SBUA)',
  },
  {
    stack: 3,
    config: '3 BHK',
    areaSqFt: '2,225–2,250 sq.ft.',
    shortSqFt: '2,225–2,250 sf',
    areaSqM: '141.88 sq.m. (~1,527 sq.ft. RERA net)',
    reraAreaSqFt: '~1,527 sq.ft.',
    note: 'Entry 3 BHK tier (2,225–2,250 sq.ft. SBUA)',
  },
  {
    stack: 4,
    config: '3 BHK',
    areaSqFt: '~2,780–2,810 sq.ft.',
    shortSqFt: '~2,780–2,810 sf',
    areaSqM: '175.40 sq.m. (~1,888 sq.ft. RERA net)',
    reraAreaSqFt: '~1,888 sq.ft.',
    note: 'Large 3 BHK tier (~2,780–2,810 sq.ft. SBUA)',
  },
  {
    stack: 5,
    config: '3+1 BHK',
    areaSqFt: '3,040 sq.ft.',
    shortSqFt: '3,040 sf',
    areaSqM: '199.14 sq.m. (~2,144 sq.ft. RERA net)',
    reraAreaSqFt: '~2,144 sq.ft.',
    note: 'Largest corner/servant-room tier (3,040 sq.ft. SBUA; ~2,100 sq.ft. carpet)',
  },
  {
    stack: 6,
    config: '3+1 BHK',
    areaSqFt: '3,040 sq.ft.',
    shortSqFt: '3,040 sf',
    areaSqM: '199.14 sq.m. (~2,144 sq.ft. RERA net)',
    reraAreaSqFt: '~2,144 sq.ft.',
    note: 'Largest corner/servant-room tier (3,040 sq.ft. SBUA; ~2,100 sq.ft. carpet)',
  },
  {
    stack: 7,
    config: '3 BHK',
    areaSqFt: '~2,780–2,810 sq.ft.',
    shortSqFt: '~2,780–2,810 sf',
    areaSqM: '175.40 sq.m. (~1,888 sq.ft. RERA net)',
    reraAreaSqFt: '~1,888 sq.ft.',
    note: 'Large 3 BHK tier (~2,780–2,810 sq.ft. SBUA)',
  },
  {
    stack: 8,
    config: '3 BHK',
    areaSqFt: '2,225–2,250 sq.ft.',
    shortSqFt: '2,225–2,250 sf',
    areaSqM: '144.40 sq.m. (~1,554 sq.ft. RERA net)',
    reraAreaSqFt: '~1,554 sq.ft.',
    note: 'Standard 3 BHK tier (2,225–2,250 sq.ft. SBUA)',
  },
  {
    stack: 9,
    config: '3 BHK',
    areaSqFt: '2,225–2,250 sq.ft.',
    shortSqFt: '2,225–2,250 sf',
    areaSqM: '144.40 sq.m. (~1,554 sq.ft. RERA net)',
    reraAreaSqFt: '~1,554 sq.ft.',
    note: 'Standard 3 BHK tier (2,225–2,250 sq.ft. SBUA)',
  },
  {
    stack: 10,
    config: '3 BHK',
    areaSqFt: '~2,780–2,810 sq.ft.',
    shortSqFt: '~2,780–2,810 sf',
    areaSqM: '175.40 sq.m. (~1,888 sq.ft. RERA net)',
    reraAreaSqFt: '~1,888 sq.ft.',
    note: 'Large 3 BHK tier (~2,780–2,810 sq.ft. SBUA)',
  },
  {
    stack: 11,
    config: '3 BHK',
    areaSqFt: '2,515 sq.ft.',
    shortSqFt: '2,515 sf',
    areaSqM: '161.51 sq.m. (~1,738 sq.ft. RERA net)',
    reraAreaSqFt: '~1,738 sq.ft.',
    note: '2,515 sq.ft. SBUA (confirmed on Floor 2 Unit 211)',
  },
  {
    stack: 12,
    config: '3 BHK',
    areaSqFt: '~2,515 / 2,518 sq.ft.',
    shortSqFt: '~2,515–2,518 sf',
    areaSqM: '161.51 sq.m. (~1,738 sq.ft. RERA net)',
    reraAreaSqFt: '~1,738 sq.ft.',
    note: '~2,515 / 2,518 sq.ft. SBUA',
  },
];

const GRAND_BLOCKS: BlockSpec[] = [
  {
    id: 'B1',
    name: 'Om Sree Grand',
    category: '12-unit-building',
    categoryLabel: 'Single Building · Stacks S1 to S12 (50 × 3 BHK + 10 × 3+1 BHK)',
    flatsPerFloor: 12,
    totalFloors: 5,
    templateSlots: 60,
    reraUnits: 60,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 50,
    bhk3Plus1Count: 10,
    bhk3SqmRange: '141.88–199.14',
    rangeLabel: '101 to 512',
    varianceNote:
      '60 RERA apartments across 5 residential floors (1 Basement + Stilt + 5 Floors): 50 × 3 BHK (141.88–177.81 sq.m. RERA net; 2,225–2,810 sq.ft. SBUA) + 10 × 3+1 BHK corner/servant-room suites (199.14 sq.m. RERA net; 3,040 sq.ft. SBUA). Continuous flat numbering 01–12 without A/B prefixes.',
  },
];

const GRAND_LAYOUTS: UnitLayoutSpec[] = GRAND_STACKS.map((s) => ({
  layoutType: `S${s.stack} (x${s.stack.toString().padStart(2, '0')})`,
  configuration: s.config,
  areaSqFt: s.areaSqFt,
  areaSqM: s.areaSqM,
  note: s.note,
}));

// ---------------------------------------------------------------------------
// 9. OM SREE SIGNET (P02200001040) — 4 Blocks (A–D) · 8 Floors · 319 RERA Units
// ---------------------------------------------------------------------------
interface SignetStackSpec {
  stack: number; // 1..10
  config: '3 BHK' | '4 BHK';
  areaSqFt: string;
  shortSqFt: string;
  areaSqM: string;
  facing?: 'East' | 'West';
  note: string;
}

const SIGNET_STACKS: SignetStackSpec[] = [
  { stack: 1, config: '4 BHK', areaSqFt: '3,810 sq.ft.', shortSqFt: '3,810 sf', areaSqM: 'Avg. 235.58 m² RERA', note: 'Corner 4 BHK (occasionally listed as 5 BHK in resale)' },
  { stack: 2, config: '3 BHK', areaSqFt: '3,090 sq.ft.', shortSqFt: '3,090 sf', areaSqM: 'Avg. 235.58 m² RERA', note: 'Largest 3 BHK layout' },
  { stack: 3, config: '3 BHK', areaSqFt: '2,435 sq.ft.', shortSqFt: '2,435 sf', areaSqM: 'Avg. 235.58 m² RERA', facing: 'East', note: 'East Facing 3 BHK' },
  { stack: 4, config: '3 BHK', areaSqFt: '2,675 sq.ft.', shortSqFt: '2,675 sf', areaSqM: '~2,006 sf carpet', facing: 'East', note: 'East Facing (~2,006 sq.ft. carpet)' },
  { stack: 5, config: '4 BHK', areaSqFt: '3,795 sq.ft.', shortSqFt: '3,795 sf', areaSqM: 'Avg. 235.58 m² RERA', facing: 'East', note: 'East Facing (+ Servant Room)' },
  { stack: 6, config: '4 BHK', areaSqFt: '3,765 / 3,835 sq.ft.', shortSqFt: '3,765* sf', areaSqM: '~2,636 sf carpet', note: 'Later plan revisions show 3,835 sq.ft. (~2,636 sf carpet for 3,765)' },
  { stack: 7, config: '3 BHK', areaSqFt: '2,755 sq.ft.', shortSqFt: '2,755 sf', areaSqM: 'Avg. 235.58 m² RERA', facing: 'West', note: 'West Facing (+ Pooja Room)' },
  { stack: 8, config: '3 BHK', areaSqFt: '2,450 sq.ft.', shortSqFt: '2,450 sf', areaSqM: 'Avg. 235.58 m² RERA', note: 'Standard 3 BHK' },
  { stack: 9, config: '3 BHK', areaSqFt: '3,050 sq.ft.', shortSqFt: '3,050 sf', areaSqM: 'Avg. 235.58 m² RERA', facing: 'West', note: 'West Facing (+ Pooja Room)' },
  { stack: 10, config: '4 BHK', areaSqFt: '3,835 sq.ft.', shortSqFt: '3,835 sf', areaSqM: 'Avg. 235.58 m² RERA', note: 'Largest corner 4 BHK with sky lawn' },
];

const SIGNET_BLOCKS: BlockSpec[] = [
  {
    id: 'A',
    name: 'Block A',
    category: '10-unit-block',
    categoryLabel: '1 Stilt + 8 Upper Fl. (21,645.37 sq.m.) · −1 RERA Unit',
    flatsPerFloor: 10,
    totalFloors: 8,
    templateSlots: 80,
    reraUnits: 79,
    reraVariance: -1,
    bhk2Count: 0,
    bhk3Count: 48,
    bhk4Count: 32,
    rangeLabel: 'A-101 to A-810',
    varianceNote:
      '79 RERA units (1 unit omitted vs. 80 nominal slots: 48 × 3 BHK + 32 × 4 BHK across 1 Stilt + 8 Upper Floors; 21,645.37 sq.m. sanctioned upper area). Includes confirmed units A-305 and A-610.',
  },
  {
    id: 'B',
    name: 'Block B',
    category: '10-unit-block',
    categoryLabel: '2 Stilt + 8 Upper Fl. (22,148.64 sq.m.)',
    flatsPerFloor: 10,
    totalFloors: 8,
    templateSlots: 80,
    reraUnits: 80,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 48,
    bhk4Count: 32,
    rangeLabel: 'B-101 to B-810',
    varianceNote:
      '80 RERA units (8 floors × 10 condos/floor: 48 × 3 BHK + 32 × 4 BHK across 2 Stilt + 8 Upper Floors; 22,148.64 sq.m. sanctioned upper area). Includes confirmed units B-201 and B-609.',
  },
  {
    id: 'C',
    name: 'Block C',
    category: '10-unit-block',
    categoryLabel: '3 Stilt + 8 Upper Fl. (22,148.64 sq.m.)',
    flatsPerFloor: 10,
    totalFloors: 8,
    templateSlots: 80,
    reraUnits: 80,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 48,
    bhk4Count: 32,
    rangeLabel: 'C-101 to C-810',
    varianceNote:
      '80 RERA units (8 floors × 10 condos/floor: 48 × 3 BHK + 32 × 4 BHK across 3 Stilt + 8 Upper Floors; 22,148.64 sq.m. sanctioned upper area). Includes confirmed units C-804 and C-806.',
  },
  {
    id: 'D',
    name: 'Block D',
    category: '10-unit-block',
    categoryLabel: '3 Stilt + 8 Upper Fl. (22,148.64 sq.m.)',
    flatsPerFloor: 10,
    totalFloors: 8,
    templateSlots: 80,
    reraUnits: 80,
    reraVariance: 0,
    bhk2Count: 0,
    bhk3Count: 48,
    bhk4Count: 32,
    rangeLabel: 'D-101 to D-810',
    varianceNote:
      '80 RERA units (8 floors × 10 condos/floor: 48 × 3 BHK + 32 × 4 BHK across 3 Stilt + 8 Upper Floors; 22,148.64 sq.m. sanctioned upper area).',
  },
];

const SIGNET_LAYOUTS: UnitLayoutSpec[] = SIGNET_STACKS.map((s) => ({
  layoutType: `x${s.stack.toString().padStart(2, '0')} (Condo ${s.stack})`,
  configuration: s.config,
  facing: s.facing,
  areaSqFt: s.areaSqFt,
  areaSqM: s.areaSqM,
  note: s.note,
}));

const GLORY_LAYOUTS: UnitLayoutSpec[] = GLORY_STACKS.map((s) => ({
  layoutType: `x${s.stack.toString().padStart(2, '0')} stack`,
  configuration: s.config,
  facing: s.facing ?? 'East',
  areaSqFt: s.areaSqFt,
  areaSqM: s.areaSqM,
  note: s.examples,
}));

const SKYPARK_LAYOUTS: UnitLayoutSpec[] = SKYPARK_STACKS.map((s) => ({
  layoutType: `Stack ${s.stack.toString().padStart(2, '0')}`,
  blockWing: `Block ${s.blockId}`,
  configuration: s.hasFloor1Exception ? '4 BHK*' : s.config,
  facing: s.facing,
  areaSqFt: s.areaSqFt,
  areaSqM: `${s.areaSqM} sq.m.`,
  note: s.omittedLowerLevels
    ? 'Floors 2+ only (omitted on GF & Fl. 1)'
    : s.hasFloor1Exception
      ? 'Tagged 3 BHK on RERA Floor 1 (207/208/221/222)'
      : undefined,
}));

const COMMON_4_6_8_LEGEND = [
  { label: 'Corner 3 BHK', swatchClass: 'bg-[#734110] border-[#A6621E]' },
  { label: 'Mid-Wing 3 BHK', swatchClass: 'bg-[#233148] border-[#384D70]' },
  { label: 'Core 3 BHK', swatchClass: 'bg-[#0D4F41] border-[#177360]' },
  { label: '2 BHK', swatchClass: 'bg-[#0E6D5C] border-[#21A089]' },
];

export const PROJECTS: Record<ProjectId, ProjectSpec> = {
  prithvi: {
    id: 'prithvi',
    name: 'Om Sree Prithvi',
    shortName: 'Om Sree Prithvi',
    location: 'Hyderabad',
    reraId: 'P02200005092',
    groupTerm: 'Block',
    groupPlural: 'Blocks',
    groupRangeLabel: 'Blocks A to K (11 Blocks)',
    levelsLabel: '15 Levels (Ground + Floors 1 to 14)',
    floorSortLabels: { topDown: 'F14 to G', bottomUp: 'G to F14' },
    availableBhkFilters: ['3 BHK', '2 BHK'],
    totalReraUnits: PRITHVI_BLOCKS.reduce((s, b) => s + b.reraUnits, 0),
    totalTemplateSlots: PRITHVI_BLOCKS.reduce((s, b) => s + b.templateSlots, 0),
    total2Bhk: PRITHVI_BLOCKS.reduce((s, b) => s + b.bhk2Count, 0),
    total3Bhk: PRITHVI_BLOCKS.reduce((s, b) => s + b.bhk3Count, 0),
    total4Bhk: 0,
    confirmedExamplesSummary:
      'G01–G06 (with G05 confirmed as 2 BHK), B-401, 801, 901, 903, 904, and 1001',
    portalNote:
      'Open Building / Unit Details for P02200005092 to view BLOCK - A through BLOCK - K flat-by-flat with sq.mt. area and booking/mortgage status.',
    contactLines: [
      'Om Sree Builders & Developers LLP: +91 88824 45566 · info@omsree.com',
    ],
    floorLevels: STANDARD_15_FLOORS,
    blocks: PRITHVI_BLOCKS,
    legendItems: COMMON_4_6_8_LEGEND,
    kpiCards: [
      { label: 'Verified RERA Units', value: '892', subtext: 'Phase 1 (A–E, K): 471 · Phase 2 (F–J): 421' },
      { label: '4-Unit Blocks (All 3 BHK)', value: 'B, J, K', subtext: '60 units each · 180 total' },
      { label: '6-Unit Standard Blocks', value: 'F, G, I', subtext: '90 units each · 270 total' },
      { label: '6-Unit RERA Adjusted', value: 'A, C, D, E, H', subtext: '86 to 91 units · 442 total' },
    ],
    categoryFilters: [
      { key: 'all', label: 'All 11 Blocks' },
      { key: '4-unit', label: '4/Floor (B, J, K)' },
      { key: '6-unit-standard', label: '6/Floor Standard (F, G, I)' },
      { key: '6-unit-adjusted', label: 'RERA Adjusted (A, C, D, E, H)' },
    ],
  },
  gallaxy: {
    id: 'gallaxy',
    name: 'Om Sree Gallaxy',
    shortName: 'Om Sree Gallaxy',
    location: 'Gundlapochampally / Kompally, North Hyderabad',
    reraId: 'P02200004883',
    acresLabel: '20 Acres',
    groupTerm: 'Tower',
    groupPlural: 'Towers',
    groupRangeLabel: 'Towers A to T (20 Towers)',
    levelsLabel: '15 Levels (Ground + Floors 1 to 14)',
    floorSortLabels: { topDown: 'F14 to G', bottomUp: 'G to F14' },
    availableBhkFilters: ['3 BHK', '2 BHK'],
    totalReraUnits: GALLAXY_BLOCKS.reduce((s, b) => s + b.reraUnits, 0),
    totalTemplateSlots: GALLAXY_BLOCKS.reduce((s, b) => s + b.templateSlots, 0),
    total2Bhk: GALLAXY_BLOCKS.reduce((s, b) => s + b.bhk2Count, 0),
    total3Bhk: GALLAXY_BLOCKS.reduce((s, b) => s + b.bhk3Count, 0),
    total4Bhk: 0,
    confirmedExamplesSummary:
      'N-G02 (1,785 sq.ft. registered), O-505 (1,690 sq.ft.), C-606, and 102',
    portalNote:
      'Open Building / Unit Details for P02200004883 to view TOWER - A through TOWER - T flat-by-flat with exact sq.mt. area and booking status.',
    contactLines: [
      'Om Sree Builders & Developers LLP: +91 8882 44 55 66 · marketing@omsree.com',
      'Gallaxy Sales Line: +91 8882 00 1234',
    ],
    floorLevels: STANDARD_15_FLOORS,
    blocks: GALLAXY_BLOCKS,
    layouts: GALLAXY_LAYOUTS,
    additionalSizes: [
      '1,785 sq.ft. — 3 BHK configuration seen on registered flat Unit N-G02',
      '1,960 sq.ft. — 3 BHK configuration listed in portal records',
    ],
    legendItems: COMMON_4_6_8_LEGEND,
    kpiCards: [
      { label: 'Verified RERA Units', value: '2,011', subtext: '20 Towers · 20 Acres · 15 levels' },
      { label: '6-Unit Towers (13)', value: '90 Units Each', subtext: 'A, C–G, K, M, O, Q–T · 1,170 total' },
      { label: '8-Unit Towers (7)', value: '119–122 Units', subtext: 'B, H, I, J, L, N, P · 841 total' },
      { label: 'Unit Sizes (12 Layouts)', value: '1,230–2,225 sf', subtext: '224 × 2 BHK · 1,787 × 3 BHK' },
    ],
    categoryFilters: [
      { key: 'all', label: 'All 20 Towers' },
      { key: '6-unit-standard', label: '6/Floor (13 Towers)' },
      { key: '8-unit-standard', label: '8/Floor Standard (5 Towers)' },
      { key: '8-unit-adjusted', label: 'RERA Variance (I, N)' },
    ],
  },
  skypark: {
    id: 'skypark',
    name: 'Om Sree Skypark',
    shortName: 'Om Sree Skypark',
    location: 'Cineplanet Lane, Kompally, North Hyderabad',
    reraId: 'P02200005110',
    acresLabel: '4 Acres',
    groupTerm: 'Block',
    groupPlural: 'Blocks',
    groupRangeLabel: 'Block A (North) & Block B (South) · Registered as Tower A in RERA',
    levelsLabel: '10 Residential Levels (GF + Floors 1–9 above 4 podium levels)',
    floorSortLabels: { topDown: 'L10 to L1', bottomUp: 'L1 to L10' },
    availableBhkFilters: ['3 BHK', '4 BHK'],
    totalReraUnits: 272,
    totalTemplateSlots: 280,
    total2Bhk: 0,
    total3Bhk: 196,
    total4Bhk: 76,
    confirmedExamplesSummary:
      '101–128 (GF level), Unit 321 (2,600 sq.ft.), Unit 717 (2,235 sq.ft.), Flat 901 (2,850 sq.ft.), and Flat A-903 (2,235 sq.ft.)',
    portalNote:
      'Search P02200005110 on rera.telangana.gov.in (or Square Yards RERA Explorer) to view the full 272-unit floor-wise table, mortgage flags, and booking status. (Note: P02200006908 cited on some portals belongs to a different project.)',
    contactLines: [
      'Telangana RERA Portal: rera.telangana.gov.in → Registration No. P02200005110',
    ],
    floorLevels: SKYPARK_10_FLOORS,
    blocks: SKYPARK_BLOCKS,
    layouts: SKYPARK_LAYOUTS,
    additionalSizes: [
      '3 BHK Sizes (196 units): 1,815 sq.ft. · 2,010 sq.ft. · 2,165 sq.ft. · 2,235 sq.ft.',
      '4 BHK Sizes (76 units): 2,600 sq.ft. · 2,850 sq.ft.',
    ],
    legendItems: [
      { label: '4 BHK (2,600 & 2,850 sq.ft.)', swatchClass: 'bg-[#734110] border-[#A6621E]' },
      { label: '3 BHK · East Facing', swatchClass: 'bg-[#0D4F41] border-[#177360]' },
      { label: '3 BHK · West Facing', swatchClass: 'bg-[#233148] border-[#384D70]' },
      { label: 'Omitted on GF & Fl. 1', swatchClass: 'bg-[#0A101B] border-dashed border-slate-600' },
    ],
    kpiCards: [
      { label: 'Verified RERA Units', value: '272', subtext: '4 Acres · 40 ft elevated podium' },
      { label: '3 BHK Residences', value: '196 Units', subtext: '1,815 · 2,010 · 2,165 · 2,235 sq.ft.' },
      { label: '4 BHK Residences', value: '76 Units', subtext: '2,600 & 2,850 sq.ft. (Fl. 1 exception)' },
      { label: 'Floor & Stack Layout', value: '28 Stacks', subtext: '10 Levels (GF+1..9) · 24/24/28 units' },
    ],
    categoryFilters: [
      { key: 'all', label: 'Both Wings (A & B)' },
    ],
  },
  heights: {
    id: 'heights',
    name: 'Om Sree Heights',
    shortName: 'Om Sree Heights',
    location: 'Hislop Road / Kowkoor Road, Yapral, Secunderabad',
    reraId: 'P02200002234',
    acresLabel: '~8.35–9.55 Acres',
    groupTerm: 'Block',
    groupPlural: 'Blocks',
    groupRangeLabel: 'Blocks A to J (10 Blocks)',
    levelsLabel: '10 Residential Floors (1st Floor 101 to 10th Floor 1001+ above stilt)',
    floorSortLabels: { topDown: 'F10 to F1', bottomUp: 'F1 to F10' },
    availableBhkFilters: ['3 BHK', '2 BHK'],
    totalReraUnits: 620,
    totalTemplateSlots: 620,
    total2Bhk: 61,
    total3Bhk: 559,
    total4Bhk: 0,
    confirmedExamplesSummary:
      'Floor 1 (101–106; A-105 as 2 BHK stack), A-501, Unit 604 (2,780 sq.ft.), Unit 804 (2,520 sq.ft.), I-702, and I-1004',
    portalNote:
      'Search P02200002234 on rera.telangana.gov.in under Building / Unit Details to inspect every block (A BLOCK through BLOCK J) and every flat number (101–1008). Note: the 2020 RERA filing lists carpet/net area (82.0–172.0 sq.m.) rather than SBUA (1,280–2,950 sq.ft.).',
    contactLines: [
      'Om Sree Builders & Developers LLP: +91 8882 44 55 66 · info@omsree.com (block-wise master floor plans also on omsree.com)',
    ],
    floorLevels: HEIGHTS_10_FLOORS,
    blocks: HEIGHTS_BLOCKS,
    layouts: HEIGHTS_LAYOUTS,
    additionalSizes: [
      '32 main unit layouts (5 in 2 BHK + 27 in 3 BHK) and 100+ sub-variants across 620 apartments.',
      '2020 RERA P02200002234 lists carpet/net area (82–172 sq.m.); SBUA spans 1,280–2,950 sq.ft.',
    ],
    legendItems: COMMON_4_6_8_LEGEND,
    kpiCards: [
      { label: 'Verified RERA Units', value: '620', subtext: '10 Blocks (A–J) · ~8.35–9.55 Acres' },
      { label: 'Floors Above Stilt', value: 'F1 to F10', subtext: '101–1008 (11 slabs in RERA)' },
      { label: '3 BHK Residences', value: '559 Units', subtext: '1,440–2,950 sq.ft. SBUA (104–172 m²)' },
      { label: '2 BHK Residences', value: '61 Units', subtext: '1,280–1,485 sq.ft. SBUA (Blocks A, G, I, J)' },
    ],
    categoryFilters: [
      { key: 'all', label: 'All 10 Blocks' },
      { key: '6-unit-standard', label: '6/Floor (A, C–H)' },
      { key: '8-unit-standard', label: '8/Floor (B, I)' },
      { key: '4-unit', label: '4/Floor (J)' },
    ],
  },
  brilliance: {
    id: 'brilliance',
    name: 'Om Sree Brilliance',
    shortName: 'Om Sree Brilliance',
    location: 'Behind Indus School, Panchasheel Enclave / Sainikpuri–A.S. Rao Nagar, Secunderabad',
    reraId: 'P02200002235',
    acresLabel: '~3 Acres',
    groupTerm: 'Block',
    groupPlural: 'Blocks',
    groupRangeLabel: 'Blocks A to E (5 Blocks)',
    levelsLabel: '10 Residential Floors (101–1004; 12 slabs in RERA)',
    floorSortLabels: { topDown: 'F10 to F1', bottomUp: 'F1 to F10' },
    availableBhkFilters: ['3 BHK'],
    totalReraUnits: 211,
    totalTemplateSlots: 200,
    total2Bhk: 0,
    total3Bhk: 200,
    total4Bhk: 0,
    confirmedExamplesSummary:
      'B-201, Unit 202 (2,195 sq.ft.), D-402, E-702, Unit 902 (2,195 sq.ft.), Unit 1001 (2,200 sq.ft.), and Block B Unit 1 (2,200 sq.ft. East)',
    portalNote:
      'Search P02200002235 at rera.telangana.gov.in under Building / Unit Details to verify the 11 non-residential/commercial entries listed under Block A alongside the 200 residential 3 BHK units.',
    contactLines: [
      'Om Sree Builders & Developers LLP: +91 8882 44 55 66 · omsree.com',
    ],
    floorLevels: HEIGHTS_10_FLOORS,
    blocks: BRILLIANCE_BLOCKS,
    layouts: BRILLIANCE_LAYOUTS,
    additionalSizes: [
      'All 200 residential units are all-corner 3 BHK homes with 2 covered car parkings (2,130 – 2,200 sq.ft. SBUA).',
      'RERA classifies project as Mixed (211 total units = 200 residential + 11 commercial/other entries under Block A).',
    ],
    legendItems: [
      { label: '3 BHK · East Facing (2,200 & 2,195 sq.ft.)', swatchClass: 'bg-[#734110] border-[#A6621E]' },
      { label: '3 BHK · West Facing (2,130 & 2,140 sq.ft.)', swatchClass: 'bg-[#233148] border-[#384D70]' },
    ],
    kpiCards: [
      { label: 'Residential Apartments', value: '200', subtext: '5 Blocks (A–E) · 40 per block · ~3 Acres' },
      { label: 'RERA Registered Total', value: '211', subtext: '200 Res. 3 BHK + 11 Non-Res (Block A)' },
      { label: 'East Corner Stacks (01, 02)', value: '2,200 & 2,195 sf', subtext: '204.39 & 203.92 sq.m. SBUA' },
      { label: 'West Corner Stacks (03, 04)', value: '2,130 & 2,140 sf', subtext: '197.88 & 198.81 sq.m. SBUA' },
    ],
    categoryFilters: [
      { key: 'all', label: 'All 5 Blocks (A–E)' },
    ],
  },
  glory: {
    id: 'glory',
    name: 'Om Sree Glory',
    shortName: 'Om Sree Glory',
    location: 'Kowkoor Main Road / Golf Enclave, Yapral–Kowkoor near Sainikpuri, Secunderabad',
    reraId: 'P02200006472',
    acresLabel: '1.65 Acres (70% Open Space)',
    groupTerm: 'Tower',
    groupPlural: 'Towers',
    groupRangeLabel: '1 Single Tower (Stacks 01 to 13)',
    levelsLabel: '8 Residential Floors (101–813; 3 Basements + G + 8 = 11 slabs)',
    floorSortLabels: { topDown: 'F8 to F1', bottomUp: 'F1 to F8' },
    availableBhkFilters: ['3 BHK', '4 BHK'],
    totalReraUnits: 102,
    totalTemplateSlots: 104,
    total2Bhk: 0,
    total3Bhk: 73,
    total4Bhk: 29,
    confirmedExamplesSummary:
      '101–812/813 across 3 floor-plan tiers (including 601 at 3,340 sq.ft., 803 at 2,349 sq.ft., 306 at 3,546 sq.ft., 308 at 2,875 sq.ft., and 213 at 3,364 sq.ft.)',
    portalNote:
      'Search P02200006472 on rera.telangana.gov.in (or Square Yards RERA Explorer) to inspect all 102 rows from 101 to 812/813 with exact sq.mt. area and mortgage/booking flags.',
    contactLines: [
      'Om Sree Builders & Developers LLP: +91 8882 44 55 66 · omsree.com (Possession: Nov 2028)',
    ],
    floorLevels: GLORY_8_FLOORS,
    blocks: GLORY_BLOCKS,
    layouts: GLORY_LAYOUTS,
    additionalSizes: [
      '3,423 sq.ft. (~318.0 sq.m.) West Facing 4 BHK promoted on Om Sree Glory website & EstateDekho.',
      'Carpet area cited from 1,389 – 1,810 sq.ft. (NoBroker); 4 BHK summary 2,546 – 3,549 sq.ft. (Housing.com).',
    ],
    legendItems: [
      { label: '4 BHK (2,875 – 3,546 sq.ft.)', swatchClass: 'bg-[#734110] border-[#A6621E]' },
      { label: '3 BHK · East / Typical (2,347 – 2,443 sf)', swatchClass: 'bg-[#0D4F41] border-[#177360]' },
      { label: '3 BHK · West Facing (2,204 & 2,409 sf)', swatchClass: 'bg-[#233148] border-[#384D70]' },
    ],
    kpiCards: [
      { label: 'Verified RERA Units', value: '102', subtext: '1 Tower · 1.65 Acres · Nov 2028' },
      { label: '3 BHK Residences', value: '73 Units', subtext: '2,204 – 2,443 sq.ft. (204.76–226.96 m²)' },
      { label: '4 BHK Residences', value: '29 Units', subtext: '2,875 – 3,546 sq.ft. (267.10–329.43 m²)' },
      { label: 'Floor & Stack Grid', value: '8 Floors × 13', subtext: '101–813 (−2 omitted slots in RERA)' },
    ],
    categoryFilters: [
      { key: 'all', label: 'Single Tower (Stacks 01–13)' },
    ],
  },
  delight: {
    id: 'delight',
    name: 'Om Sree Delight',
    shortName: 'Om Sree Delight',
    location: 'Kowkoor / Yapral, Secunderabad',
    reraId: 'P02200001809',
    acresLabel: '~3.45 Acres',
    groupTerm: 'Block',
    groupPlural: 'Blocks',
    groupRangeLabel: 'Blocks A, B, and C (3 Symmetrical Towers)',
    levelsLabel: '9 Residential Floors (101–910 above stilt; 10 slabs in RERA)',
    floorSortLabels: { topDown: 'F9 to F1', bottomUp: 'F1 to F9' },
    availableBhkFilters: ['3 BHK', '2 BHK'],
    totalReraUnits: 270,
    totalTemplateSlots: 270,
    total2Bhk: 90,
    total3Bhk: 180,
    total4Bhk: 0,
    confirmedExamplesSummary:
      'B-103 (1,750 sq.ft.), A-406, A-502, A-506, A-906, B-906, plus Units 201 (1,865), 202 (1,235), 209 (1,525), 405, 409, 410 (1,920), 702, 807 (1,500), and 905',
    portalNote:
      'Search P02200001809 on rera.telangana.gov.in under Building / Unit Details for all 270 units across BLOCK - A, BLOCK - B, and BLOCK - C. Like Om Sree Heights (2020 filing), RERA lists carpet area (74–115 sq.m.) while SBUA ranges 1,235–1,920 sq.ft.',
    contactLines: [
      'Om Sree Builders & Developers LLP: +91 8882 44 55 66 · omsree.com',
    ],
    floorLevels: DELIGHT_9_FLOORS,
    blocks: DELIGHT_BLOCKS,
    layouts: DELIGHT_LAYOUTS,
    additionalSizes: [
      '2 BHK SBUA (90 units): 1,235 (common), 1,240, 1,290, 1,340, 1,355 sq.ft. (74–81 sq.m. carpet).',
      '3 BHK SBUA (180 units): 1,490, 1,500, 1,520/1,525, 1,575, 1,590, 1,610, 1,630, 1,670, 1,750, 1,800, 1,860/1,865, 1,920 sq.ft. (90–115 sq.m. carpet).',
    ],
    legendItems: [
      { label: '3 BHK · Large Corner (01, 10 · 1,865–1,920 sf)', swatchClass: 'bg-[#734110] border-[#A6621E]' },
      { label: '3 BHK · Core & Wing (03, 06–09 · 1,490–1,750 sf)', swatchClass: 'bg-[#233148] border-[#384D70]' },
      { label: '2 BHK (3 Stacks/Floor · 1,235–1,355 sf)', swatchClass: 'bg-[#0E6D5C] border-[#21A089]' },
    ],
    kpiCards: [
      { label: 'Verified RERA Units', value: '270', subtext: '3 Symmetrical Blocks (A, B, C) · ~3.45 Acres' },
      { label: 'Floors Above Stilt', value: 'F1 to F9', subtext: '101–910 in each block (no G series)' },
      { label: '3 BHK Residences', value: '180 Units', subtext: '60/block · 1,490–1,920 sq.ft. SBUA' },
      { label: '2 BHK Residences', value: '90 Units', subtext: '30/block · 1,235–1,355 sq.ft. SBUA' },
    ],
    categoryFilters: [
      { key: 'all', label: 'All 3 Blocks (A, B, C)' },
    ],
  },
  grand: {
    id: 'grand',
    name: 'Om Sree Grand',
    shortName: 'Om Sree Grand',
    location: 'Hislop Road / Kowkoor Main Road, Yapral–Kowkoor, Secunderabad',
    reraId: 'P02200001668',
    acresLabel: '~1.50 Acres (6,070.17 sq.m.)',
    groupTerm: 'Building',
    groupPlural: 'Buildings',
    groupRangeLabel: '1 Registered Building (Stacks S1 to S12 · Continuous 01–12)',
    levelsLabel: '5 Residential Floors (101–512 above 1 Basement + Stilt)',
    floorSortLabels: { topDown: 'F5 to F1', bottomUp: 'F1 to F5' },
    availableBhkFilters: ['3 BHK', '3+1 BHK'],
    totalReraUnits: 60,
    totalTemplateSlots: 60,
    total2Bhk: 0,
    total3Bhk: 50,
    total3Plus1Bhk: 10,
    total4Bhk: 0,
    confirmedExamplesSummary:
      'Floor 1 (101–112), Floor 2 (201–212, with Unit 211 confirmed at 2,515 sq.ft. SBUA), and full 101–512 numbering across Stacks S1–S12',
    portalNote:
      'Search P02200001668 on rera.telangana.gov.in under Building / Unit Details to inspect all 60 units across Floors 1 to 5, including mortgage flags (1,363.16 sq.m. mortgaged area in RERA) and booking status.',
    contactLines: [
      'Om Sree Builders & Developers LLP: +91 8882 44 55 66 · Brochure: omsree-grand.pdf on omsree.com',
    ],
    floorLevels: GRAND_5_FLOORS,
    blocks: GRAND_BLOCKS,
    layouts: GRAND_LAYOUTS,
    additionalSizes: [
      'Verified SBUA Tiers: 2,225 / 2,235 / 2,250 sq.ft. (~1,418 sf carpet) · 2,515 / 2,518 sq.ft. · 2,780 / 2,800 / 2,810 sq.ft. · 3,040 sq.ft. (3+1 BHK, ~2,100 sf carpet).',
      '2020 RERA filing P02200001668 discloses RERA Net / Built-up Area (141.88–199.14 sq.m., ~1,527–2,144 sq.ft.) rather than 2,225–3,040 sq.ft. SBUA.',
    ],
    legendItems: [
      { label: '3+1 BHK · Servant Room Suite (S5, S6 · 3,040 sf)', swatchClass: 'bg-[#734110] border-[#A6621E]' },
      { label: 'Large 3 BHK (S1, S4, S7, S10 · 175.4–177.8 m²)', swatchClass: 'bg-[#0D4F41] border-[#177360]' },
      { label: 'Entry / Mid 3 BHK (S2, S3, S8, S9, S11, S12 · 2,225–2,518 sf)', swatchClass: 'bg-[#233148] border-[#384D70]' },
    ],
    kpiCards: [
      { label: 'Verified RERA Units', value: '60', subtext: '1 Building · ~1.50 Acres (6,070.17 m²)' },
      { label: 'Floors Above Stilt', value: 'F1 to F5', subtext: '101–512 (1 Basement + Stilt + 5 Fl.)' },
      { label: '3 BHK Residences', value: '50 Units', subtext: '10 stacks/floor · 2,225–2,810 sq.ft. SBUA' },
      { label: '3+1 BHK Suites', value: '10 Units', subtext: 'Stacks S5 & S6 · 3,040 sq.ft. SBUA' },
    ],
    categoryFilters: [
      { key: 'all', label: 'Building (Stacks S1–S12)' },
    ],
  },
  signet: {
    id: 'signet',
    name: 'Om Sree Signet',
    shortName: 'Om Sree Signet',
    location: 'Generals Road, Jai Jawahar Nagar, Yapral, Secunderabad',
    reraId: 'P02200001040',
    acresLabel: '~8.08 Acres (32,703.97 sq.m.)',
    groupTerm: 'Block',
    groupPlural: 'Blocks',
    groupRangeLabel: 'Blocks A, B, C, and D (4 Blocks + ~39,000 sq.ft. Clubhouse)',
    levelsLabel: '8 Upper Residential Floors (101–810 above 1–3 Stilt levels)',
    floorSortLabels: { topDown: 'F8 to F1', bottomUp: 'F1 to F8' },
    availableBhkFilters: ['3 BHK', '4 BHK'],
    totalReraUnits: 319,
    totalTemplateSlots: 320,
    total2Bhk: 0,
    total3Bhk: 192,
    total4Bhk: 128,
    confirmedExamplesSummary:
      'A-305 (Condo 5, 3,795 sq.ft. East), A-610 (Condo 10, 3,835 sq.ft.), B-201 (Condo 1, 3,810 sq.ft.), B-609 (Condo 9, 3,050 sq.ft. West), C-804 (Condo 4, 2,675 sq.ft. East), and C-806 (Condo 6, 3,765/3,835 sq.ft.)',
    portalNote:
      'Search P02200001040 on rera.telangana.gov.in under Building / Unit Details for BLOCK A through BLOCK D to see all 319 registered units (avg. 235.58 sq.m.) and verify which single unit in Block A is omitted.',
    contactLines: [
      'Om Sree Builders & Developers LLP: +91 8882 44 55 66 · omsree.com (GHMC Permit 1/C28/06466/2019)',
    ],
    floorLevels: SIGNET_8_FLOORS,
    blocks: SIGNET_BLOCKS,
    layouts: SIGNET_LAYOUTS,
    additionalSizes: [
      '3 BHK Condos (6/floor · 2,435–3,090 sq.ft.): 2,435 (x03) · 2,450 (x08) · 2,675 (x04) · 2,755 (x07) · 3,050 (x09) · 3,090 sq.ft. (x02).',
      '4 BHK Condos (4/floor · 3,765–3,835 sq.ft.): 3,765/3,835 (x06) · 3,795 (x05) · 3,810 (x01) · 3,835 sq.ft. (x10).',
    ],
    legendItems: [
      { label: '4 BHK Condo (01, 05, 06, 10 · 3,765–3,835 sf)', swatchClass: 'bg-[#734110] border-[#A6621E]' },
      { label: '3 BHK · East / Core (03, 04, 08 · 2,435–2,675 sf)', swatchClass: 'bg-[#0D4F41] border-[#177360]' },
      { label: '3 BHK · West / Large (02, 07, 09 · 2,755–3,090 sf)', swatchClass: 'bg-[#233148] border-[#384D70]' },
    ],
    kpiCards: [
      { label: 'Verified RERA Units', value: '319', subtext: '4 Blocks (A–D) · 320 nominal (−1 in Block A)' },
      { label: 'Community Scale', value: '~8.08 Acres', subtext: '32,703.97 m² + 39,000 sf Clubhouse (1G+3)' },
      { label: '3 BHK Condos (6/fl)', value: '2,435–3,090 sf', subtext: 'Stacks 02, 03, 04, 07, 08, 09' },
      { label: '4 BHK Condos (4/fl)', value: '3,765–3,835 sf', subtext: 'Stacks 01, 05, 06, 10 (sky lawn / servant)' },
    ],
    categoryFilters: [
      { key: 'all', label: 'All 4 Blocks (A–D)' },
    ],
  },
};

export const PROJECT_LIST: ProjectSpec[] = [
  PROJECTS.prithvi,
  PROJECTS.gallaxy,
  PROJECTS.skypark,
  PROJECTS.heights,
  PROJECTS.brilliance,
  PROJECTS.glory,
  PROJECTS.delight,
  PROJECTS.grand,
  PROJECTS.signet,
];

const PRITHVI_CONFIRMED_CODES = new Set([
  'G01',
  'G02',
  'G03',
  'G04',
  'G05',
  'G06',
  '801',
  '901',
  '903',
  '904',
  '1001',
]);

function isGallaxy2BhkSlot(
  block: BlockSpec,
  levelIndex: number,
  slotNumber: number
): boolean {
  const count = block.bhk2Count;
  if (count <= 0) return false;
  if (count <= 15) {
    if (count === 15) return slotNumber === 4;
    if (count === 14) return slotNumber === 4 && levelIndex >= 1;
    if (count === 12) return slotNumber === 4 && levelIndex >= 3;
    return slotNumber === 4 && levelIndex < count;
  }
  if (slotNumber === 4) return true;
  if (slotNumber === 1 && levelIndex === 0) return true;
  return false;
}

function getPrithviSlotMeta(
  flatsPerFloor: 4 | 6,
  slotNumber: number
): { unitType: UnitType; wingTier: WingTier; wingLabel: string; areaSqFt: string } {
  if (flatsPerFloor === 4) {
    if (slotNumber === 1 || slotNumber === 4) {
      return {
        unitType: '3 BHK',
        wingTier: 'corner-3bhk',
        wingLabel: `Corner 3 BHK · Stack 0${slotNumber}`,
        areaSqFt: '1,390–2,140 sq.ft.',
      };
    }
    return {
      unitType: '3 BHK',
      wingTier: 'wing-3bhk',
      wingLabel: `Inner 3 BHK · Stack 0${slotNumber}`,
      areaSqFt: '1,390–2,140 sq.ft.',
    };
  }

  if (slotNumber === 5) {
    return {
      unitType: '2 BHK',
      wingTier: 'stack-2bhk',
      wingLabel: '2 BHK · Stack 05',
      areaSqFt: '1,240–1,310 sq.ft.',
    };
  }
  if (slotNumber === 1 || slotNumber === 6) {
    return {
      unitType: '3 BHK',
      wingTier: 'corner-3bhk',
      wingLabel: `Corner 3 BHK · Stack 0${slotNumber}`,
      areaSqFt: '1,390–2,140 sq.ft.',
    };
  }
  if (slotNumber === 3) {
    return {
      unitType: '3 BHK',
      wingTier: 'core-3bhk',
      wingLabel: 'Core 3 BHK · Stack 03',
      areaSqFt: '1,390–2,140 sq.ft.',
    };
  }
  return {
    unitType: '3 BHK',
    wingTier: 'wing-3bhk',
    wingLabel: `Mid-Wing 3 BHK · Stack 0${slotNumber}`,
    areaSqFt: '1,390–2,140 sq.ft.',
  };
}

function getGallaxySlotMeta(
  block: BlockSpec,
  levelIndex: number,
  slotNumber: number,
  id: string
): {
  unitType: UnitType;
  wingTier: WingTier;
  wingLabel: string;
  areaSqFt: string;
  facing?: 'East' | 'West';
} {
  if (id === 'N-G02') {
    return {
      unitType: '3 BHK',
      wingTier: 'wing-3bhk',
      wingLabel: `Mid-Wing 3 BHK · Stack 0${slotNumber}`,
      areaSqFt: '1,785 sq.ft.',
    };
  }
  if (id === 'O-505') {
    return {
      unitType: '3 BHK',
      wingTier: 'wing-3bhk',
      wingLabel: `Mid-Wing 3 BHK · Stack 0${slotNumber}`,
      areaSqFt: '1,690 sq.ft.',
      facing: 'West',
    };
  }

  const is2Bhk = isGallaxy2BhkSlot(block, levelIndex, slotNumber);
  if (is2Bhk) {
    const areaSqFt =
      block.bhk2SqmRange === '114'
        ? '1,230 sq.ft.'
        : block.bhk2SqmRange === '114–134'
          ? '1,230–1,445 sq.ft.'
          : '1,230–1,285 sq.ft.';
    return {
      unitType: '2 BHK',
      wingTier: 'stack-2bhk',
      wingLabel: `2 BHK (${areaSqFt}) · Stack 0${slotNumber}`,
      areaSqFt,
      facing: 'East',
    };
  }

  const nonCorner3BhkRange =
    block.bhk3SqmRange === '114–199'
      ? '1,230–2,140 sq.ft.'
      : block.bhk3SqmRange === '114–179' || block.bhk3SqmRange === '114–206'
        ? '1,230–1,935 sq.ft.'
        : block.bhk3SqmRange === '119–179' || block.bhk3SqmRange === '119–206'
          ? '1,285–1,935 sq.ft.'
          : '1,370–1,935 sq.ft.';

  if (slotNumber === 1 || slotNumber === block.flatsPerFloor) {
    const cornerAreaSqFt =
      block.flatsPerFloor === 6 ? '2,180–2,225 sq.ft.' : nonCorner3BhkRange;
    return {
      unitType: '3 BHK',
      wingTier: 'corner-3bhk',
      wingLabel:
        block.flatsPerFloor === 6
          ? `Corner 3 BHK (up to 2,225 sq.ft.) · Stack 0${slotNumber}`
          : `Corner 3 BHK · Stack 0${slotNumber}`,
      areaSqFt: cornerAreaSqFt,
    };
  }

  if (
    (block.flatsPerFloor === 6 && (slotNumber === 3 || slotNumber === 4)) ||
    (block.flatsPerFloor === 8 && (slotNumber === 4 || slotNumber === 5))
  ) {
    return {
      unitType: '3 BHK',
      wingTier: 'core-3bhk',
      wingLabel: `Core 3 BHK · Stack 0${slotNumber}`,
      areaSqFt: nonCorner3BhkRange,
    };
  }

  return {
    unitType: '3 BHK',
    wingTier: 'wing-3bhk',
    wingLabel: `Mid-Wing 3 BHK · Stack 0${slotNumber}`,
    areaSqFt: nonCorner3BhkRange,
  };
}

function getConfirmedDetail(projectId: ProjectId, id: string, flatCode: string): string | undefined {
  if (projectId === 'prithvi') {
    if (id === 'B-401') {
      return 'Registration-confirmed flat number (B-401, 3 BHK).';
    }
    if (PRITHVI_CONFIRMED_CODES.has(flatCode)) {
      return `Floor-series unit code (${flatCode}) directly cited in RERA / registration filings.`;
    }
    return undefined;
  }

  if (projectId === 'gallaxy') {
    if (id === 'N-G02') {
      return 'Registry-confirmed flat N-G02 · 1,785 sq.ft. (3 BHK).';
    }
    if (id === 'O-505') {
      return 'Registry-confirmed flat O-505 · 1,690 sq.ft. (Unit 07 · 3 BHK West).';
    }
    if (id === 'C-606') {
      return 'Registry-confirmed flat C-606 (Tower C, 6th Floor).';
    }
    if (flatCode === '102') {
      return 'Floor-series unit code (102) cited in property registry records.';
    }
    return undefined;
  }

  // Skypark confirmed deed/resident records
  if (projectId === 'skypark') {
    if (id === '321') {
      return 'Deed-confirmed Unit 321 · 3rd residential level, Stack 21 (2,600 sq.ft., 4 BHK).';
    }
    if (id === '717') {
      return 'Deed-confirmed Unit 717 · 7th residential level, Stack 17 (2,235 sq.ft., 3 BHK).';
    }
    if (id === '901') {
      return 'Resident-confirmed Flat 901 · 9th residential level, Stack 01 (2,850 sq.ft., 4 BHK).';
    }
    if (id === '903') {
      return 'Resident-confirmed Flat A-903 (Block A, 9th residential level, Stack 03, 2,235 sq.ft., 3 BHK).';
    }
    return undefined;
  }

  // Om Sree Heights confirmed RERA & registry records
  if (id === 'A-501') {
    return 'Confirmed registered address A-501 (Block A, 5th Floor).';
  }
  if (id === 'A-105') {
    return 'Confirmed RERA Floor 1 unit A-105 (Block A 2 BHK stack · 89.0 sq.m. carpet).';
  }
  if (id === 'I-702') {
    return 'Confirmed registered address 702 Block I (I-702).';
  }
  if (id === 'I-1004') {
    return 'Confirmed registered address I-1004 (Block I, 10th Floor).';
  }
  if (flatCode === '604') {
    return 'Registry record note: Unit 604 appears in deed records (e.g. 2,780 sq.ft. large 3 BHK variant).';
  }
  if (flatCode === '804') {
    return 'Registry record note: Unit 804 appears in deed records (e.g. 2,520 sq.ft. large 3 BHK variant).';
  }

  // Om Sree Brilliance confirmed deed & address records
  if (projectId === 'brilliance') {
    if (id === 'B-201') return 'Confirmed transaction record: B-201 (2,200 sq.ft. East Facing 3 BHK).';
    if (id === 'D-402') return 'Confirmed address record: D-402 (2,195 sq.ft. East Facing 3 BHK).';
    if (id === 'E-702') return 'Confirmed address record: E-702 (2,195 sq.ft. East Facing 3 BHK).';
    if (id === 'B-101') return 'Square Yards deed record: Block B, Unit 1 (2,200 sq.ft. East Facing).';
    if (flatCode === '1001') return 'Deed-confirmed Unit 1001 pattern (2,200 sq.ft. East Facing 3 BHK).';
    if (flatCode === '202' || flatCode === '902') {
      return `Deed-confirmed Unit ${flatCode} pattern (2,195 sq.ft. East Facing 3 BHK).`;
    }
    return undefined;
  }

  // Om Sree Glory confirmed RERA & deed records
  if (projectId === 'glory') {
    if (id === '601') {
      return 'Confirmed RERA & Square Yards record: Unit 601 (3,340 sq.ft. / 310.30 sq.m., tagged 4 BHK in RERA).';
    }
    if (id === '803') {
      return 'Confirmed RERA record: Unit 803 (2,349 sq.ft. / 218.23 sq.m. East Facing 3 BHK).';
    }
    if (id === '306' || id === '106' || id === '206') {
      return `Confirmed RERA record: Unit ${id} (3,546 sq.ft. / 329.43 sq.m. 4 BHK).`;
    }
    if (id === '308' || id === '108' || id === '208') {
      return `Confirmed RERA record: Unit ${id} (2,875 sq.ft. / 267.10 sq.m. West Facing 4 BHK).`;
    }
    if (['102', '202', '302', '702', '103', '203', '303', '403', '104', '304', '205', '305', '605', '107', '207', '307', '109', '209', '509', '110', '210', '111', '211', '112', '212', '812', '201', '301', '401', '501', '801', '213', '313'].includes(id)) {
      return `Directly cited RERA / deed example unit ${id}.`;
    }
    return undefined;
  }

  // Om Sree Delight confirmed deed & auction records
  if (projectId === 'delight') {
    if (id === 'B-103') return 'Confirmed deed record: Flat B-103 (1st Floor, Stack 03, 1,750 sq.ft. 3 BHK).';
    if (['A-406', 'A-506', 'A-906', 'B-906'].includes(id)) {
      return `Confirmed deed/e-auction record: Flat ${id} (1,500 sq.ft. 3 BHK).`;
    }
    if (id === 'A-502') return 'Confirmed address record: Flat A-502 (1,235 sq.ft. 2 BHK).';
    if (['201', '202', '209', '405', '409', '410', '702', '807', '905'].includes(flatCode)) {
      return `Deed-confirmed Unit ${flatCode} stack pattern.`;
    }
  }

  // Om Sree Grand confirmed RERA & deed records
  if (projectId === 'grand') {
    if (id === '211') {
      return 'Confirmed transaction & RERA Floor 2 record: Unit 211 (Stack S11 · 2,515 sq.ft. SBUA / 161.51 sq.m. RERA net).';
    }
    if (id === '212') {
      return 'Confirmed RERA Floor 2 record: Unit 212 (Stack S12 · ~2,515–2,518 sq.ft. SBUA / 161.51 sq.m. RERA net).';
    }
    if (id.startsWith('1')) {
      return `Confirmed RERA Floor 1 inventory unit ${id} (Stack S${parseInt(flatCode.slice(1), 10)}).`;
    }
    return undefined;
  }

  // Om Sree Signet confirmed corporate & public flat records
  if (projectId === 'signet') {
    if (id === 'A-305') return 'Confirmed record: A-305 (Block A, 3rd Floor, Condo 5 · 3,795 sq.ft. East Facing 4 BHK + Servant Room).';
    if (id === 'A-610') return 'Confirmed record: A-610 (Block A, 6th Floor, Condo 10 · 3,835 sq.ft. corner 4 BHK with sky lawn).';
    if (id === 'B-201') return 'Confirmed record: B-201 (Block B, 2nd Floor, Condo 1 · 3,810 sq.ft. corner 4 BHK).';
    if (id === 'B-609') return 'Confirmed record: B-609 (Block B, 6th Floor, Condo 9 · 3,050 sq.ft. West Facing 3 BHK + Pooja Room).';
    if (id === 'C-804') return 'Confirmed record: C-804 (Block C, 8th Floor, Condo 4 · 2,675 sq.ft. East Facing 3 BHK).';
    if (id === 'C-806') return 'Confirmed record: C-806 (Block C, 8th Floor, Condo 6 · 3,765/3,835 sq.ft. 4 BHK).';
    return undefined;
  }
  return undefined;
}

const BRILLIANCE_STACK_SPECS: Record<
  number,
  { areaSqFt: string; shortSqFt: string; areaSqM: string; facing: 'East' | 'West'; tier: WingTier }
> = {
  1: { areaSqFt: '2,200 sq.ft.', shortSqFt: '2,200 sf', areaSqM: '204.39 sq.m. SBUA', facing: 'East', tier: 'corner-3bhk' },
  2: { areaSqFt: '2,195 sq.ft.', shortSqFt: '2,195 sf', areaSqM: '203.92 sq.m. SBUA', facing: 'East', tier: 'corner-3bhk' },
  3: { areaSqFt: '2,130 sq.ft.', shortSqFt: '2,130 sf', areaSqM: '197.88 sq.m. SBUA', facing: 'West', tier: 'wing-3bhk' },
  4: { areaSqFt: '2,140 sq.ft.', shortSqFt: '2,140 sf', areaSqM: '198.81 sq.m. SBUA', facing: 'West', tier: 'wing-3bhk' },
};

function getHeightsSlotMeta(
  block: BlockSpec,
  levelIndex: number,
  slotNumber: number
): { unitType: UnitType; wingTier: WingTier; wingLabel: string; areaSqFt: string } {
  const heights2BhkSqFt = block.id === 'G' ? '1,400–1,485 sq.ft.' : '1,280–1,390 sq.ft.';
  // Block A (10 x 2 BHK on Stack 05 confirmed by A-105) & Block G (10 x 2 BHK on Stack 05)
  if ((block.id === 'A' || block.id === 'G') && slotNumber === 5) {
    return {
      unitType: '2 BHK',
      wingTier: 'stack-2bhk',
      wingLabel: `2 BHK (${block.bhk2SqmRange} sq.m. carpet) · Stack 05`,
      areaSqFt: heights2BhkSqFt,
    };
  }
  // Block I (8 flats/floor: 40 x 2 BHK + 40 x 3 BHK => 4 stacks 2 BHK, 4 stacks 3 BHK)
  if (block.id === 'I' && slotNumber >= 3 && slotNumber <= 6) {
    return {
      unitType: '2 BHK',
      wingTier: 'stack-2bhk',
      wingLabel: `2 BHK (${block.bhk2SqmRange} sq.m. carpet) · Stack 0${slotNumber}`,
      areaSqFt: heights2BhkSqFt,
    };
  }
  // Block J (4 flats/floor: 1 x 2 BHK + 39 x 3 BHK => slot 04 on Floor 1)
  if (block.id === 'J' && levelIndex === 1 && slotNumber === 4) {
    return {
      unitType: '2 BHK',
      wingTier: 'stack-2bhk',
      wingLabel: `2 BHK (${block.bhk2SqmRange} sq.m. carpet) · Floor 1 Slot 04`,
      areaSqFt: heights2BhkSqFt,
    };
  }

  const isLargeBlock = block.id === 'B' || block.id === 'D';
  const isCompactBlock = block.id === 'G' || block.id === 'H' || block.id === 'I';
  const corner3BhkSqFt = isLargeBlock
    ? '2,410–2,950 sq.ft.'
    : isCompactBlock
      ? block.id === 'H'
        ? '1,440–2,055 sq.ft.'
        : '1,700–2,105 sq.ft.'
      : '2,200–2,700 sq.ft.';
  const standard3BhkSqFt = isLargeBlock
    ? '1,900–2,545 sq.ft.'
    : isCompactBlock
      ? block.id === 'H'
        ? '1,440–2,055 sq.ft.'
        : '1,700–2,105 sq.ft.'
      : '1,810–2,265 sq.ft.';

  if (slotNumber === 1 || slotNumber === block.flatsPerFloor) {
    return {
      unitType: '3 BHK',
      wingTier: 'corner-3bhk',
      wingLabel: `Corner 3 BHK (${block.bhk3SqmRange} sq.m. carpet) · Stack 0${slotNumber}`,
      areaSqFt: corner3BhkSqFt,
    };
  }

  if (
    (block.flatsPerFloor === 6 && slotNumber === 3) ||
    (block.flatsPerFloor === 8 && (slotNumber === 4 || slotNumber === 5))
  ) {
    return {
      unitType: '3 BHK',
      wingTier: 'core-3bhk',
      wingLabel: `Core 3 BHK (${block.bhk3SqmRange} sq.m. carpet) · Stack 0${slotNumber}`,
      areaSqFt: standard3BhkSqFt,
    };
  }

  return {
    unitType: '3 BHK',
    wingTier: 'wing-3bhk',
    wingLabel: `Mid-Wing 3 BHK (${block.bhk3SqmRange} sq.m. carpet) · Stack 0${slotNumber}`,
    areaSqFt: standard3BhkSqFt,
  };
}

export function generateBlockFlats(projectId: ProjectId, block: BlockSpec): FlatUnit[] {
  const project = PROJECTS[projectId];
  const flats: FlatUnit[] = [];

  if (projectId === 'skypark') {
    const wingStacks = SKYPARK_STACKS.filter((s) => s.blockId === block.id);
    for (const floor of project.floorLevels) {
      for (const stackSpec of wingStacks) {
        const stackStr = stackSpec.stack.toString().padStart(2, '0');
        const flatCode = `${floor.prefix}${stackStr}`;
        const isVoid = Boolean(stackSpec.omittedLowerLevels && floor.levelIndex <= 2);
        const isFloor1Exception = Boolean(
          stackSpec.hasFloor1Exception && floor.levelIndex === 2
        );
        const effectiveConfig: UnitType = isFloor1Exception ? '3 BHK' : stackSpec.config;

        const wingTier: WingTier =
          effectiveConfig === '4 BHK'
            ? 'suite-4bhk'
            : stackSpec.facing === 'East'
              ? 'core-3bhk'
              : 'wing-3bhk';

        flats.push({
          id: flatCode,
          projectId,
          blockId: block.id,
          blockName: block.name,
          levelIndex: floor.levelIndex,
          floorShortLabel: floor.shortLabel,
          floorFullLabel: floor.fullLabel,
          flatCode,
          slotNumber: stackSpec.stack,
          unitType: effectiveConfig,
          wingTier,
          wingLabel: `${stackSpec.facing} Facing · Stack ${stackStr} (${stackSpec.shortSqFt})`,
          areaSqFt: stackSpec.areaSqFt,
          areaSqM: `${stackSpec.areaSqM} sq.m.`,
          facing: stackSpec.facing,
          isStructuralVoid: isVoid,
          isReraFloorException: isFloor1Exception,
          confirmedDetail: isVoid
            ? undefined
            : isFloor1Exception
              ? 'RERA Floor 1 exception: this 241.54 sq.m. (2,600 sq.ft.) unit is tagged as 3 BHK in the official P02200005110 RERA table.'
              : getConfirmedDetail('skypark', flatCode, flatCode),
        });
      }
    }
    return flats;
  }

  for (const floor of project.floorLevels) {
    for (let slot = 1; slot <= block.flatsPerFloor; slot++) {
      const slotStr = slot.toString().padStart(2, '0');
      const flatCode = `${floor.prefix}${slotStr}`;
      const id = `${block.id}-${flatCode}`;

      if (projectId === 'signet') {
        const sSpec = SIGNET_STACKS[slot - 1];
        const wingTier: WingTier =
          sSpec.config === '4 BHK'
            ? 'suite-4bhk'
            : slot === 3 || slot === 4 || slot === 8
              ? 'core-3bhk'
              : 'wing-3bhk';

        flats.push({
          id,
          projectId,
          blockId: block.id,
          blockName: block.name,
          levelIndex: floor.levelIndex,
          floorShortLabel: floor.shortLabel,
          floorFullLabel: floor.fullLabel,
          flatCode,
          slotNumber: slot,
          unitType: sSpec.config,
          wingTier,
          wingLabel: `${sSpec.facing ? `${sSpec.facing} Facing · ` : ''}Condo ${slot} (${sSpec.shortSqFt})`,
          areaSqFt: sSpec.areaSqFt,
          areaSqM: sSpec.areaSqM,
          facing: sSpec.facing,
          confirmedDetail: getConfirmedDetail('signet', id, flatCode),
        });
        continue;
      }

      if (projectId === 'grand') {
        const grSpec = GRAND_STACKS[slot - 1];
        const isLarge3Bhk = slot === 1 || slot === 4 || slot === 7 || slot === 10;
        const wingTier: WingTier =
          grSpec.config === '3+1 BHK'
            ? 'suite-4bhk'
            : isLarge3Bhk
              ? 'core-3bhk'
              : 'wing-3bhk';

        flats.push({
          id: flatCode,
          projectId,
          blockId: block.id,
          blockName: block.name,
          levelIndex: floor.levelIndex,
          floorShortLabel: floor.shortLabel,
          floorFullLabel: floor.fullLabel,
          flatCode,
          slotNumber: slot,
          unitType: grSpec.config,
          wingTier,
          wingLabel: `Stack S${slot} (${grSpec.shortSqFt})`,
          areaSqFt: grSpec.areaSqFt,
          areaSqM: grSpec.areaSqM,
          confirmedDetail: getConfirmedDetail('grand', flatCode, flatCode),
        });
        continue;
      }

      if (projectId === 'delight') {
        const dSpec = DELIGHT_STACKS[slot - 1];
        const wingTier: WingTier =
          dSpec.config === '2 BHK'
            ? 'stack-2bhk'
            : slot === 1 || slot === 10
              ? 'corner-3bhk'
              : 'wing-3bhk';

        flats.push({
          id,
          projectId,
          blockId: block.id,
          blockName: block.name,
          levelIndex: floor.levelIndex,
          floorShortLabel: floor.shortLabel,
          floorFullLabel: floor.fullLabel,
          flatCode,
          slotNumber: slot,
          unitType: dSpec.config,
          wingTier,
          wingLabel: `Stack ${slotStr} (${dSpec.shortSqFt})`,
          areaSqFt: dSpec.areaSqFt,
          areaSqM: dSpec.areaSqM,
          confirmedDetail: getConfirmedDetail('delight', id, flatCode),
        });
        continue;
      }

      if (projectId === 'glory') {
        const gSpec = GLORY_STACKS[slot - 1];
        // Floor-tier variations verified in Glory RERA records
        let areaSqFt = gSpec.areaSqFt;
        let shortSqFt = gSpec.shortSqFt;
        let areaSqM = gSpec.areaSqM;
        let facing = gSpec.facing;

        if (slot === 1 && floor.levelIndex === 6) {
          areaSqFt = '3,340 sq.ft.';
          shortSqFt = '3,340 sf';
          areaSqM = '310.30 sq.m.';
        } else if (slot === 2 && floor.levelIndex <= 2) {
          areaSqFt = '2,347 sq.ft.';
          shortSqFt = '2,347 sf';
          areaSqM = '218.04 sq.m.';
        } else if (slot === 3 && floor.levelIndex === 8) {
          areaSqFt = '2,349 sq.ft.';
          shortSqFt = '2,349 sf';
          areaSqM = '218.23 sq.m.';
          facing = 'East';
        }

        const wingTier: WingTier =
          gSpec.config === '4 BHK'
            ? 'suite-4bhk'
            : facing === 'West'
              ? 'wing-3bhk'
              : 'core-3bhk';

        flats.push({
          id: flatCode,
          projectId,
          blockId: block.id,
          blockName: block.name,
          levelIndex: floor.levelIndex,
          floorShortLabel: floor.shortLabel,
          floorFullLabel: floor.fullLabel,
          flatCode,
          slotNumber: slot,
          unitType: gSpec.config,
          wingTier,
          wingLabel: `${facing ? `${facing} Facing · ` : ''}Stack ${slotStr} (${shortSqFt})`,
          areaSqFt,
          areaSqM,
          facing,
          confirmedDetail: getConfirmedDetail('glory', flatCode, flatCode),
        });
        continue;
      }

      if (projectId === 'brilliance') {
        const bSpec = BRILLIANCE_STACK_SPECS[slot];
        flats.push({
          id,
          projectId,
          blockId: block.id,
          blockName: block.name,
          levelIndex: floor.levelIndex,
          floorShortLabel: floor.shortLabel,
          floorFullLabel: floor.fullLabel,
          flatCode,
          slotNumber: slot,
          unitType: '3 BHK',
          wingTier: bSpec.tier,
          wingLabel: `${bSpec.facing} Corner · Stack 0${slot} (${bSpec.shortSqFt})`,
          areaSqFt: bSpec.areaSqFt,
          areaSqM: bSpec.areaSqM,
          facing: bSpec.facing,
          confirmedDetail: getConfirmedDetail(projectId, id, flatCode),
        });
        continue;
      }

      const meta: {
        unitType: UnitType;
        wingTier: WingTier;
        wingLabel: string;
        areaSqFt: string;
        facing?: 'East' | 'West';
      } =
        projectId === 'prithvi'
          ? getPrithviSlotMeta(block.flatsPerFloor as 4 | 6, slot)
          : projectId === 'gallaxy'
            ? getGallaxySlotMeta(block, floor.levelIndex, slot, id)
            : getHeightsSlotMeta(block, floor.levelIndex, slot);

      flats.push({
        id,
        projectId,
        blockId: block.id,
        blockName: block.name,
        levelIndex: floor.levelIndex,
        floorShortLabel: floor.shortLabel,
        floorFullLabel: floor.fullLabel,
        flatCode,
        slotNumber: slot,
        unitType: meta.unitType,
        wingTier: meta.wingTier,
        wingLabel: meta.wingLabel,
        areaSqFt: meta.areaSqFt,
        facing: meta.facing,
        confirmedDetail: getConfirmedDetail(projectId, id, flatCode),
      });
    }
  }
  return flats;
}

export const PROJECT_FLATS: Record<ProjectId, Record<string, FlatUnit[]>> = {
  prithvi: PRITHVI_BLOCKS.reduce(
    (acc, block) => {
      acc[block.id] = generateBlockFlats('prithvi', block);
      return acc;
    },
    {} as Record<string, FlatUnit[]>
  ),
  gallaxy: GALLAXY_BLOCKS.reduce(
    (acc, block) => {
      acc[block.id] = generateBlockFlats('gallaxy', block);
      return acc;
    },
    {} as Record<string, FlatUnit[]>
  ),
  skypark: SKYPARK_BLOCKS.reduce(
    (acc, block) => {
      acc[block.id] = generateBlockFlats('skypark', block);
      return acc;
    },
    {} as Record<string, FlatUnit[]>
  ),
  heights: HEIGHTS_BLOCKS.reduce(
    (acc, block) => {
      acc[block.id] = generateBlockFlats('heights', block);
      return acc;
    },
    {} as Record<string, FlatUnit[]>
  ),
  brilliance: BRILLIANCE_BLOCKS.reduce(
    (acc, block) => {
      acc[block.id] = generateBlockFlats('brilliance', block);
      return acc;
    },
    {} as Record<string, FlatUnit[]>
  ),
  glory: GLORY_BLOCKS.reduce(
    (acc, block) => {
      acc[block.id] = generateBlockFlats('glory', block);
      return acc;
    },
    {} as Record<string, FlatUnit[]>
  ),
  delight: DELIGHT_BLOCKS.reduce(
    (acc, block) => {
      acc[block.id] = generateBlockFlats('delight', block);
      return acc;
    },
    {} as Record<string, FlatUnit[]>
  ),
  grand: GRAND_BLOCKS.reduce(
    (acc, block) => {
      acc[block.id] = generateBlockFlats('grand', block);
      return acc;
    },
    {} as Record<string, FlatUnit[]>
  ),
  signet: SIGNET_BLOCKS.reduce(
    (acc, block) => {
      acc[block.id] = generateBlockFlats('signet', block);
      return acc;
    },
    {} as Record<string, FlatUnit[]>
  ),
};

export function exportProjectInventoryToCsv(
  project: ProjectSpec,
  annotations: Record<string, LocalUnitAnnotation>
): string {
  const hasPhases = project.blocks.some((b) => Boolean(b.phase));
  const headers = [
    'Project',
    'RERA ID',
    project.groupTerm,
    ...(hasPhases ? ['Phase'] : []),
    'Category',
    'RERA Unit Count',
    'Floor Level',
    'Flat Number',
    'Flat Code',
    'Stack Slot',
    'Unit Type',
    'Area (Sq.Ft.)',
    'Area (Sq.mt.)',
    'Facing / Position',
    'Local Status',
    'Local Note',
  ];

  const rows: string[][] = [headers];
  const flatsByBlock = PROJECT_FLATS[project.id];

  for (const block of project.blocks) {
    const flats = flatsByBlock[block.id] ?? [];
    for (const flat of flats) {
      if (flat.isStructuralVoid) continue;
      const ann = annotations[`${project.id}:${flat.id}`];
      rows.push([
        project.name,
        project.reraId,
        block.name,
        ...(hasPhases ? [block.phase ?? ''] : []),
        block.categoryLabel,
        String(block.reraUnits),
        flat.floorFullLabel,
        flat.id,
        flat.flatCode,
        flat.slotNumber.toString().padStart(2, '0'),
        flat.unitType,
        flat.areaSqFt ?? '',
        flat.areaSqM ?? '',
        flat.facing ?? flat.wingLabel,
        ann?.status ?? 'unmarked',
        ann?.note ?? '',
      ]);
    }
  }

  return rows
    .map((row) =>
      row
        .map((cell) => {
          const escaped = cell.replace(/"/g, '""');
          return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
        })
        .join(',')
    )
    .join('\n');
}
