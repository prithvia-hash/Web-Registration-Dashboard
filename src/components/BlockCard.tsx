import React from 'react';
import { ArrowUpRight, Bookmark, Check, Ban, Star, List } from 'lucide-react';
import {
  BlockSpec,
  FlatUnit,
  LocalUnitAnnotation,
  PROJECT_FLATS,
  ProjectSpec,
  UnitType,
} from '../data/projects';
import {
  BlockStatusFilter,
  FlatLiveInfo,
  LiveUnitType,
  accumulateLiveCounts,
  getUnitTypeShortCode,
  getUnitTypeTextClass,
  matchesStatusFilter,
  matchesUnitTypeFilter,
} from '../utils/blockUnitStatus';
import { ParsedUnitRow } from '../types/overview';

interface BlockCardProps {
  project: ProjectSpec;
  block: BlockSpec;
  sortOrder: 'top-down' | 'bottom-up';
  bhkFilter: 'ALL' | UnitType;
  statusFilter: BlockStatusFilter;
  unitTypeFilter: 'ALL' | LiveUnitType;
  searchQuery: string;
  selectedFlatId: string | null;
  annotations: Record<string, LocalUnitAnnotation>;
  liveFlatMap: Map<string, FlatLiveInfo>;
  isFocusedView?: boolean;
  onSelectFlat: (flat: FlatUnit, liveInfo?: FlatLiveInfo) => void;
  onFocusBlock?: (blockId: string) => void;
  onOpenBlockDetails?: (
    title: string,
    subtitle: string,
    rows: ParsedUnitRow[]
  ) => void;
}

const FLAT_TILE_STYLE =
  'bg-[#233148] border-[#384D70]/85 hover:bg-[#2B3D59] hover:border-[#4B6691] text-slate-50';

const FLAT_SUBTEXT_STYLE = 'text-slate-300/85';

function getLiveTileClasses(info: FlatLiveInfo): {
  tile: string;
  statusText: string;
  label: string;
} {
  switch (info.primaryStatus) {
    case 'ho_without_reg':
      return {
        tile: 'bg-[#32131E] border-rose-400/90 hover:bg-[#421827] hover:border-rose-300 text-rose-50',
        statusText: 'text-rose-300',
        label: 'HO No Reg',
      };
    case 'handover':
      return {
        tile: 'bg-[#0F2C22] border-emerald-400/85 hover:bg-[#143B2D] hover:border-emerald-300 text-emerald-50',
        statusText: 'text-emerald-300',
        label: 'HO Done',
      };
    case 'ho_pending':
      return {
        tile: 'bg-[#0E273B] border-sky-400/85 hover:bg-[#14354F] hover:border-sky-300 text-sky-50',
        statusText: 'text-sky-300',
        label: 'HO Pend',
      };
    case 'inprogress':
      return {
        tile: 'bg-[#2C210F] border-amber-400/85 hover:bg-[#3A2B13] hover:border-amber-300 text-amber-50',
        statusText: 'text-amber-300',
        label: info.isReadyForReg ? 'Ready' : 'In Prog',
      };
  }
}

export const BlockCard: React.FC<BlockCardProps> = ({
  project,
  block,
  sortOrder,
  bhkFilter,
  statusFilter,
  unitTypeFilter,
  searchQuery,
  selectedFlatId,
  annotations,
  liveFlatMap,
  isFocusedView = false,
  onSelectFlat,
  onFocusBlock,
  onOpenBlockDetails,
}) => {
  const blockFlats = PROJECT_FLATS[project.id][block.id] ?? [];
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const orderedLevels =
    sortOrder === 'top-down'
      ? [...project.floorLevels].reverse()
      : project.floorLevels;

  const flatsByLevel = React.useMemo(() => {
    const map = new Map<number, FlatUnit[]>();
    for (const flat of blockFlats) {
      const existing = map.get(flat.levelIndex) ?? [];
      existing.push(flat);
      map.set(flat.levelIndex, existing);
    }
    return map;
  }, [blockFlats]);

  const blockLiveItems = React.useMemo(() => {
    const list: FlatLiveInfo[] = [];
    for (const flat of blockFlats) {
      if (flat.isStructuralVoid) continue;
      const info = liveFlatMap.get(flat.id);
      if (info) list.push(info);
    }
    return list;
  }, [blockFlats, liveFlatMap]);

  const blockCounts = React.useMemo(
    () => accumulateLiveCounts(blockLiveItems),
    [blockLiveItems]
  );

  const matchesFilter = (flat: FlatUnit): boolean => {
    if (flat.isStructuralVoid) return false;
    if (bhkFilter !== 'ALL' && flat.unitType !== bhkFilter) {
      return false;
    }
    const info = liveFlatMap.get(flat.id);
    if (!matchesStatusFilter(info, statusFilter)) return false;
    if (!matchesUnitTypeFilter(info, unitTypeFilter)) return false;
    if (normalizedQuery) {
      const haystack = `${flat.id} ${flat.flatCode} ${flat.blockId}-${flat.flatCode} ${flat.blockId}${flat.flatCode} ${flat.floorFullLabel} ${flat.unitType} ${flat.areaSqFt ?? ''} ${flat.facing ?? ''} ${info?.row.customerName ?? ''} ${info?.unitType ?? ''} ${info?.statusLabel ?? ''}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    }
    return true;
  };

  const hasActiveFilter =
    bhkFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    unitTypeFilter !== 'ALL' ||
    Boolean(normalizedQuery);

  const matchCount = React.useMemo(() => {
    const nonVoidFlats = blockFlats.filter((f) => !f.isStructuralVoid);
    if (!hasActiveFilter) return nonVoidFlats.length;
    return nonVoidFlats.filter(matchesFilter).length;
  }, [blockFlats, bhkFilter, statusFilter, unitTypeFilter, normalizedQuery, liveFlatMap]);

  const openBlockStatusModal = (label: string, filter: BlockStatusFilter) => {
    if (!onOpenBlockDetails) return;
    const rows = blockLiveItems
      .filter((item) => matchesStatusFilter(item, filter))
      .map((item) => item.row);
    onOpenBlockDetails(
      `${project.name} · ${block.name} — ${label}`,
      `${rows.length} tracked ${rows.length === 1 ? 'unit' : 'units'} from Google Sheet`,
      rows
    );
  };

  const varianceText =
    block.reraVariance === 0
      ? null
      : project.id === 'brilliance'
        ? `+${block.reraVariance} non-residential/commercial entries in RERA (51 total)`
        : block.reraVariance > 0
          ? `+${block.reraVariance} extra RERA ${block.reraVariance === 1 ? 'unit' : 'units'} vs. ${block.templateSlots}-slot grid`
          : project.id === 'skypark'
            ? '4 podium voids on L1 (GF) & L2 (Fl. 1)'
            : `${block.reraVariance} ${Math.abs(block.reraVariance) === 1 ? 'unit' : 'units'} omitted in RERA vs. ${block.templateSlots}-slot grid`;

  const gridColsClass =
    block.flatsPerFloor === 14
      ? 'grid-cols-14'
      : block.flatsPerFloor === 13
        ? 'grid-cols-13'
        : block.flatsPerFloor === 12
          ? 'grid-cols-12'
          : block.flatsPerFloor === 10
            ? 'grid-cols-10'
            : block.flatsPerFloor === 8
              ? 'grid-cols-8'
              : block.flatsPerFloor === 6
                ? 'grid-cols-6'
                : 'grid-cols-4';

  const minWidthClass =
    block.flatsPerFloor === 14
      ? 'min-w-[1120px]'
      : block.flatsPerFloor === 13
        ? 'min-w-[1040px]'
        : block.flatsPerFloor === 12
          ? 'min-w-[960px]'
          : block.flatsPerFloor === 10
            ? 'min-w-[820px]'
            : block.flatsPerFloor === 8
              ? 'min-w-[600px]'
              : block.flatsPerFloor === 6
                ? 'min-w-[520px]'
                : 'min-w-[380px]';

  const bhkSummaryParts: string[] = [];
  if (block.bhk2Count > 0) bhkSummaryParts.push(`${block.bhk2Count} × 2 BHK`);
  if (block.bhk3Count > 0) bhkSummaryParts.push(`${block.bhk3Count} × 3 BHK`);
  if (block.bhk3Plus1Count && block.bhk3Plus1Count > 0) {
    bhkSummaryParts.push(`${block.bhk3Plus1Count} × 3+1 BHK`);
  }
  if (block.bhk4Count && block.bhk4Count > 0) {
    bhkSummaryParts.push(`${block.bhk4Count} × 4 BHK`);
  }

  const unitTypeSummaryParts: string[] = [];
  if (blockCounts.byUnitType.Builder > 0)
    unitTypeSummaryParts.push(`BLD: ${blockCounts.byUnitType.Builder}`);
  if (blockCounts.byUnitType.Landlord > 0)
    unitTypeSummaryParts.push(`LL: ${blockCounts.byUnitType.Landlord}`);
  if (blockCounts.byUnitType.AGPA > 0)
    unitTypeSummaryParts.push(`AGPA: ${blockCounts.byUnitType.AGPA}`);
  if (blockCounts.byUnitType.Mortgage > 0)
    unitTypeSummaryParts.push(`MTG: ${blockCounts.byUnitType.Mortgage}`);

  return (
    <section
      aria-label={`${block.name} stacking matrix`}
      className={`bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden flex flex-col ${
        block.flatsPerFloor >= 10 ? 'xl:col-span-2' : ''
      }`}
    >
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-[#1A253A] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h2 className="text-base sm:text-lg font-semibold text-white tracking-tight whitespace-nowrap">
            {block.name}
          </h2>
          {onFocusBlock && !isFocusedView && (
            <button
              type="button"
              onClick={() => onFocusBlock(block.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white bg-[#152035] hover:bg-[#1C2A45] border border-[#273856] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title={`Inspect ${block.name} full-width`}
            >
              <span>Expand</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          {onOpenBlockDetails && blockCounts.totalTracked > 0 && (
            <button
              type="button"
              onClick={() => openBlockStatusModal('All Tracked Units', 'ALL')}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sky-300 hover:text-white bg-[#0E273B] hover:bg-[#14354F] border border-sky-500/40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              title={`View complete details for ${blockCounts.totalTracked} tracked units in ${block.name}`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Block Details ({blockCounts.totalTracked})</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-400 tabular-nums">
          {block.phase && (
            <>
              <span className="text-amber-300 font-medium">{block.phase}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="text-slate-200 font-medium">{block.reraUnits} units</span>
          <span aria-hidden="true">·</span>
          <span>{block.totalFloors} floors</span>
          <span aria-hidden="true">·</span>
          <span>
            {block.flatsPerFloor === 14
              ? '14 stacks/floor (12 on L1–L2)'
              : `${block.flatsPerFloor} per floor`}
          </span>
          {hasActiveFilter && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 font-medium">{matchCount} shown</span>
            </>
          )}
        </div>
      </div>

      {/* Block-level live status breakdown (clickable to inspect units in Overview-style modal) */}
      {blockCounts.totalTracked > 0 && (
        <div className="px-5 py-2 bg-[#09101C] border-b border-[#162033] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={() => openBlockStatusModal('Inprogress Units', 'inprogress')}
              className="inline-flex items-center gap-1.5 text-amber-300 hover:underline cursor-pointer"
            >
              <span className="w-2 h-2 rounded-sm bg-amber-400" aria-hidden="true" />
              <span>In Prog: {blockCounts.inprogress}</span>
            </button>
            <button
              type="button"
              onClick={() => openBlockStatusModal('Registered Units', 'registered')}
              className="inline-flex items-center gap-1.5 text-slate-200 hover:underline cursor-pointer"
            >
              <span className="w-2 h-2 rounded-sm bg-blue-400" aria-hidden="true" />
              <span>Registered: {blockCounts.registered}</span>
            </button>
            <button
              type="button"
              onClick={() => openBlockStatusModal('Handover Completed', 'handover')}
              className="inline-flex items-center gap-1.5 text-emerald-300 hover:underline cursor-pointer"
            >
              <span className="w-2 h-2 rounded-sm bg-emerald-400" aria-hidden="true" />
              <span>HO Done: {blockCounts.handover}</span>
            </button>
            <button
              type="button"
              onClick={() => openBlockStatusModal('Handover Pending', 'ho_pending')}
              className="inline-flex items-center gap-1.5 text-sky-300 hover:underline cursor-pointer"
            >
              <span className="w-2 h-2 rounded-sm bg-sky-400" aria-hidden="true" />
              <span>HO Pend: {blockCounts.hoPending}</span>
            </button>
            <button
              type="button"
              onClick={() => openBlockStatusModal('Handover w/o Registration', 'ho_without_reg')}
              className="inline-flex items-center gap-1.5 text-rose-300 hover:underline cursor-pointer"
            >
              <span className="w-2 h-2 rounded-sm bg-rose-400" aria-hidden="true" />
              <span>HO w/o Reg: {blockCounts.hoWithoutReg}</span>
            </button>
          </div>
          {unitTypeSummaryParts.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2 text-[10.5px] text-slate-400">
              <span className="font-sans text-slate-500">Unit Type:</span>
              {unitTypeSummaryParts.map((part) => (
                <span key={part} className="text-slate-300">
                  {part}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Block-specific BHK & RERA note bar */}
      <div className="px-5 py-2 bg-[#0A111D] border-b border-[#162033] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            {bhkSummaryParts.length === 1 &&
            block.bhk2Count === 0 &&
            !block.bhk3Plus1Count &&
            !block.bhk4Count
              ? `All ${block.bhk3Count} × 3 BHK`
              : bhkSummaryParts.join(' · ')}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-slate-300">{block.rangeLabel}</span>
          {block.bhk3SqmRange && (
            <>
              <span aria-hidden="true">·</span>
              <span>3 BHK: {block.bhk3SqmRange} sq.m.</span>
            </>
          )}
        </div>
        {varianceText && (
          <span className="text-amber-300/90 font-medium">{varianceText}</span>
        )}
      </div>

      {/* Stacking Floor Matrix */}
      <div className="p-4 sm:p-5 overflow-x-auto">
        <div className={`flex flex-col gap-2 ${minWidthClass}`}>
          {orderedLevels.map((level) => {
            const levelFlats = flatsByLevel.get(level.levelIndex) ?? [];
            return (
              <div key={level.levelIndex} className="flex items-center gap-2.5">
                <div
                  className={`${
                    block.flatsPerFloor >= 13 ? 'w-14 sm:w-16' : 'w-8 sm:w-9'
                  } shrink-0 text-right font-mono-tabular text-xs font-medium text-slate-400 select-none whitespace-nowrap`}
                  title={level.fullLabel}
                >
                  {level.shortLabel}
                </div>

                <div
                  className={`flex-1 grid ${
                    block.flatsPerFloor >= 8 ? 'gap-1.5' : 'gap-2'
                  } ${gridColsClass}`}
                >
                  {levelFlats.map((flat) => {
                    if (flat.isStructuralVoid) {
                      return (
                        <div
                          key={flat.id}
                          title={`Stack ${flat.slotNumber.toString().padStart(2, '0')} omitted on ${flat.floorFullLabel}`}
                          className="rounded-lg border border-dashed border-[#1E2B42] bg-[#090F1A] px-1 py-2 min-h-[54px] flex flex-col items-center justify-center text-center select-none"
                        >
                          <span className="font-mono-tabular text-[10px] text-slate-600">
                            #{flat.slotNumber.toString().padStart(2, '0')}
                          </span>
                          <span className="text-[9.5px] text-slate-600">Omitted</span>
                        </div>
                      );
                    }

                    const liveInfo = liveFlatMap.get(flat.id);
                    const liveStyle = liveInfo ? getLiveTileClasses(liveInfo) : null;
                    const unitTypeCode = liveInfo ? getUnitTypeShortCode(liveInfo.unitType) : '';

                    const isMatch = matchesFilter(flat);
                    const isSelected = selectedFlatId === flat.id;
                    const annotation = annotations[`${project.id}:${flat.id}`];
                    const status = annotation?.status ?? 'unmarked';
                    const isOmitted = status === 'omitted';

                    const showTileArea =
                      !liveInfo &&
                      Boolean(flat.areaSqFt) &&
                      project.id !== 'prithvi' &&
                      project.id !== 'gallaxy' &&
                      project.id !== 'heights';

                    const hoverTitle = liveInfo
                      ? `${flat.id} · ${liveInfo.unitType} · ${liveInfo.statusLabel}${liveInfo.isRegistered ? ' (Registered)' : ''}${liveInfo.row.customerName ? ` · ${liveInfo.row.customerName}` : ''} — Click for full details`
                      : `${flat.id} · ${flat.floorFullLabel} · ${flat.unitType} · ${flat.areaSqFt ?? flat.wingLabel}`;

                    return (
                      <button
                        key={flat.id}
                        type="button"
                        onClick={() => onSelectFlat(flat, liveInfo)}
                        title={hoverTitle}
                        aria-label={hoverTitle}
                        className={`relative group rounded-lg border px-1.5 py-1.5 min-h-[54px] flex flex-col items-center justify-center text-center transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          isOmitted
                            ? 'bg-[#0A101B] border-dashed border-slate-700 text-slate-500'
                            : liveStyle
                              ? liveStyle.tile
                              : FLAT_TILE_STYLE
                        } ${!isMatch ? 'opacity-15 scale-[0.98]' : 'opacity-100'} ${
                          isSelected ? 'ring-2 ring-white shadow-md z-10' : ''
                        }`}
                      >
                        {status !== 'unmarked' && (
                          <span className="absolute top-1 right-1" title={`Marked: ${status}`}>
                            {status === 'shortlisted' && (
                              <Star className="w-2.5 h-2.5 text-amber-300 fill-amber-300" aria-hidden="true" />
                            )}
                            {status === 'available' && (
                              <Check className="w-2.5 h-2.5 text-emerald-300" aria-hidden="true" />
                            )}
                            {status === 'booked' && (
                              <Bookmark className="w-2.5 h-2.5 text-sky-300 fill-sky-300" aria-hidden="true" />
                            )}
                            {status === 'omitted' && (
                              <Ban className="w-2.5 h-2.5 text-rose-400" aria-hidden="true" />
                            )}
                          </span>
                        )}

                        {liveInfo && unitTypeCode && !isOmitted && (
                          <span
                            className={`text-[8.5px] font-mono-tabular font-semibold tracking-wider leading-none mb-0.5 uppercase ${getUnitTypeTextClass(
                              liveInfo.unitType
                            )}`}
                          >
                            {unitTypeCode}
                          </span>
                        )}

                        <span
                          className={`font-mono-tabular font-semibold tracking-tight leading-tight whitespace-nowrap ${
                            isFocusedView
                              ? 'text-xs sm:text-[13px]'
                              : block.flatsPerFloor >= 8
                                ? 'text-[10.5px] sm:text-[11px]'
                                : 'text-[11px] sm:text-xs'
                          } ${isOmitted ? 'line-through text-slate-500' : ''}`}
                        >
                          {flat.id}
                        </span>

                        {liveInfo && liveStyle && !isOmitted ? (
                          <span
                            className={`mt-0.5 text-[9px] font-medium leading-tight whitespace-nowrap ${liveStyle.statusText}`}
                          >
                            {liveStyle.label}
                          </span>
                        ) : (
                          <span
                            className={`mt-0.5 leading-tight whitespace-nowrap text-[10px] ${
                              isOmitted ? 'text-slate-500' : FLAT_SUBTEXT_STYLE
                            }`}
                          >
                            {isOmitted
                              ? 'Omitted'
                              : showTileArea
                                ? `${flat.unitType}${flat.isReraFloorException ? '*' : ''}`
                                : isFocusedView
                                  ? `${flat.unitType} · #0${flat.slotNumber}`
                                  : flat.unitType}
                          </span>
                        )}

                        {showTileArea && !isOmitted && flat.areaSqFt && (
                          <span
                            className={`text-[9.5px] font-mono-tabular leading-tight whitespace-nowrap opacity-85 ${FLAT_SUBTEXT_STYLE}`}
                          >
                            {flat.areaSqFt.replace(' sq.ft.', ' sf')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Extra RERA unit clarification footer when positive variance */}
      {block.reraVariance > 0 && (
        <div className="px-5 py-3 bg-[#0A111D] border-t border-[#162033] text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            RERA Total: <strong className="text-white tabular-nums">{block.reraUnits} units</strong> (
            {project.id === 'brilliance'
              ? `${block.templateSlots} residential 3 BHK + ${block.reraVariance} non-residential/commercial entries`
              : `${block.templateSlots} standard slots + ${block.reraVariance} extra 3 BHK ${block.reraVariance === 1 ? 'unit' : 'units'} in RERA filing`}
            )
          </span>
          <span className="text-amber-300 font-mono-tabular">
            {block.bhk2Count > 0 ? `${block.bhk2Count} × 2 BHK · ` : ''}
            {block.bhk3Count} × 3 BHK
          </span>
        </div>
      )}
    </section>
  );
};
