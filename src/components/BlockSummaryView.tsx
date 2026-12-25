import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { GroupCategory, ProjectSpec } from '../data/projects';

interface BlockSummaryViewProps {
  project: ProjectSpec;
  onOpenBlock: (blockId: string) => void;
}

export const BlockSummaryView: React.FC<BlockSummaryViewProps> = ({
  project,
  onOpenBlock,
}) => {
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | GroupCategory>('all');
  const [phaseFilter, setPhaseFilter] = React.useState<'ALL' | 'Phase 1' | 'Phase 2'>('ALL');

  const hasPhases = React.useMemo(
    () => project.blocks.some((b) => Boolean(b.phase)),
    [project.blocks]
  );

  React.useEffect(() => {
    setCategoryFilter('all');
    setPhaseFilter('ALL');
  }, [project.id]);

  const filteredBlocks = React.useMemo(() => {
    return project.blocks.filter((b) => {
      if (phaseFilter !== 'ALL' && b.phase !== phaseFilter) return false;
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      return true;
    });
  }, [project.blocks, categoryFilter, phaseFilter]);

  const filteredTotals = React.useMemo(() => {
    return {
      reraUnits: filteredBlocks.reduce((s, b) => s + b.reraUnits, 0),
      templateSlots: filteredBlocks.reduce((s, b) => s + b.templateSlots, 0),
      bhk2: filteredBlocks.reduce((s, b) => s + b.bhk2Count, 0),
      bhk3: filteredBlocks.reduce((s, b) => s + b.bhk3Count, 0),
      bhk3Plus1: filteredBlocks.reduce((s, b) => s + (b.bhk3Plus1Count ?? 0), 0),
      bhk4: filteredBlocks.reduce((s, b) => s + (b.bhk4Count ?? 0), 0),
    };
  }, [filteredBlocks]);

  const has2Bhk = project.total2Bhk > 0;
  const has3Plus1Bhk = (project.total3Plus1Bhk ?? 0) > 0;
  const has4Bhk = project.total4Bhk > 0;

  return (
    <div className="space-y-8">
      {/* Header & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
            {project.name} — {project.groupTerm}-by-{project.groupTerm} RERA Summary
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Verified RERA unit counts across {project.groupRangeLabel} and {project.levelsLabel}.
          </p>
        </div>

        {(hasPhases || project.categoryFilters.length > 1) && (
          <div className="flex flex-wrap items-center gap-2">
            {hasPhases && (
              <div
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0D1524] border border-[#1E2B42] rounded-lg"
                role="group"
                aria-label="Filter by phase"
              >
                {(['ALL', 'Phase 1', 'Phase 2'] as const).map((phase) => (
                  <button
                    key={phase}
                    type="button"
                    onClick={() => setPhaseFilter(phase)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      phaseFilter === phase
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {phase === 'ALL'
                      ? 'All Phases'
                      : phase === 'Phase 1'
                        ? 'Phase 1 (A–E, K)'
                        : 'Phase 2 (F–J)'}
                  </button>
                ))}
              </div>
            )}

            {project.categoryFilters.length > 1 && (
              <div
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0D1524] border border-[#1E2B42] rounded-lg"
                role="group"
                aria-label={`Filter ${project.groupPlural.toLowerCase()} by configuration`}
              >
                {project.categoryFilters.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setCategoryFilter(tab.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryFilter === tab.key
                        ? 'bg-[#1D2B44] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* High-density Tabular Grid */}
      <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[#1A253A] bg-[#0A111D] text-xs font-medium text-slate-400">
                <th className="py-3 px-4">{project.groupTerm}</th>
                {hasPhases && <th className="py-3 px-4">Phase</th>}
                <th className="py-3 px-4">Configuration</th>
                <th className="py-3 px-4 text-right">Per Floor</th>
                <th className="py-3 px-4 text-right">Levels</th>
                <th className="py-3 px-4 text-right">Grid Slots</th>
                <th className="py-3 px-4 text-right">RERA Units</th>
                <th className="py-3 px-4 text-right">Variance</th>
                {has2Bhk && <th className="py-3 px-4 text-right">2 BHK</th>}
                <th className="py-3 px-4 text-right">3 BHK</th>
                {has3Plus1Bhk && <th className="py-3 px-4 text-right">3+1 BHK</th>}
                {has4Bhk && <th className="py-3 px-4 text-right">4 BHK</th>}
                <th className="py-3 px-4">Flat Range</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#162033] text-sm tabular-nums">
              {filteredBlocks.map((block) => (
                <tr key={block.id} className="hover:bg-[#131E33]/70 transition-colors">
                  <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">
                    {block.name}
                  </td>
                  {hasPhases && (
                    <td className="py-3 px-4 text-xs font-medium text-amber-300 whitespace-nowrap">
                      {block.phase ?? '—'}
                    </td>
                  )}
                  <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                    {block.categoryLabel}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-300">
                    {block.flatsPerFloor}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-300">
                    {block.totalFloors}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-400">
                    {block.templateSlots}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-white">
                    {block.reraUnits}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono-tabular font-medium ${
                      block.reraVariance === 0
                        ? 'text-slate-500'
                        : block.reraVariance > 0
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                    }`}
                  >
                    {block.reraVariance === 0
                      ? 'Exact'
                      : block.reraVariance > 0
                        ? `+${block.reraVariance}`
                        : block.reraVariance}
                  </td>
                  {has2Bhk && (
                    <td className="py-3 px-4 text-right font-mono-tabular text-emerald-300">
                      {block.bhk2Count}
                      {block.bhk2SqmRange ? (
                        <span className="ml-1.5 text-[11px] text-slate-400">
                          ({block.bhk2SqmRange} m²)
                        </span>
                      ) : null}
                    </td>
                  )}
                  <td className="py-3 px-4 text-right font-mono-tabular text-amber-200">
                    {block.bhk3Count}
                    {block.bhk3SqmRange ? (
                      <span className="ml-1.5 text-[11px] text-slate-400">
                        ({block.bhk3SqmRange} m²)
                      </span>
                    ) : null}
                  </td>
                  {has3Plus1Bhk && (
                    <td className="py-3 px-4 text-right font-mono-tabular text-amber-300">
                      {block.bhk3Plus1Count ?? 0}
                    </td>
                  )}
                  {has4Bhk && (
                    <td className="py-3 px-4 text-right font-mono-tabular text-amber-300">
                      {block.bhk4Count ?? 0}
                    </td>
                  )}
                  <td className="py-3 px-4 font-mono-tabular text-xs text-slate-300 whitespace-nowrap">
                    {block.rangeLabel}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenBlock(block.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-200 bg-[#18253C] hover:bg-[#223454] border border-[#2A3D61] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>View Matrix</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[#24334D] bg-[#0A111D] text-sm font-semibold text-white tabular-nums">
                <td className="py-3.5 px-4">
                  Total ({filteredBlocks.length}{' '}
                  {filteredBlocks.length === 1
                    ? project.groupTerm.toLowerCase()
                    : project.groupPlural.toLowerCase()}
                  )
                </td>
                {hasPhases && (
                  <td className="py-3.5 px-4 text-xs font-normal text-amber-300 whitespace-nowrap">
                    {phaseFilter === 'ALL' ? 'All Phases' : phaseFilter}
                  </td>
                )}
                <td className="py-3.5 px-4 text-xs font-normal text-slate-400">
                  Telangana RERA {project.reraId}
                </td>
                <td className="py-3.5 px-4 text-right text-slate-500">—</td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-300">
                  {project.floorLevels.length} each
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-400">
                  {filteredTotals.templateSlots.toLocaleString()}
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-amber-300">
                  {filteredTotals.reraUnits.toLocaleString()}
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-400">
                  {filteredTotals.reraUnits - filteredTotals.templateSlots === 0
                    ? '0'
                    : filteredTotals.reraUnits - filteredTotals.templateSlots > 0
                      ? `+${filteredTotals.reraUnits - filteredTotals.templateSlots}`
                      : filteredTotals.reraUnits - filteredTotals.templateSlots}
                </td>
                {has2Bhk && (
                  <td className="py-3.5 px-4 text-right font-mono-tabular text-emerald-300">
                    {filteredTotals.bhk2.toLocaleString()}
                  </td>
                )}
                <td className="py-3.5 px-4 text-right font-mono-tabular text-amber-200">
                  {filteredTotals.bhk3.toLocaleString()}
                </td>
                {has3Plus1Bhk && (
                  <td className="py-3.5 px-4 text-right font-mono-tabular text-amber-300">
                    {filteredTotals.bhk3Plus1.toLocaleString()}
                  </td>
                )}
                {has4Bhk && (
                  <td className="py-3.5 px-4 text-right font-mono-tabular text-amber-300">
                    {filteredTotals.bhk4.toLocaleString()}
                  </td>
                )}
                <td className="py-3.5 px-4" colSpan={2}></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Standard Layouts / Stack Schedule Table */}
      {project.layouts && project.layouts.length > 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-white tracking-tight">
              {project.id === 'skypark'
                ? 'Complete Stack-by-Stack Schedule (Stacks 01 to 28)'
                : project.id === 'heights'
                  ? 'Verified Flat Sizes (Super Built-Up Sq.Ft. vs. 2020 RERA Carpet Area)'
                  : project.id === 'brilliance'
                    ? 'All 4 Corner 3 BHK Unit Plans (Stacks 01 to 04)'
                    : project.id === 'glory'
                      ? 'Complete Stack-by-Stack Breakdown (101 to 813 · Stacks 01 to 13)'
                      : project.id === 'delight'
                        ? 'Confirmed Stack-to-Sq.Ft. Mapping (Stacks 01 to 10)'
                        : project.id === 'grand'
                          ? 'Complete Stack-by-Stack Breakdown (S1 to S12 · 101 to 512)'
                          : project.id === 'signet'
                            ? 'All 10 Condo Layouts (Condo 1 to Condo 10 · 101 to 810)'
                            : 'Standard Unit Layouts & Super Built-Up Area Configurations'}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {project.id === 'skypark'
                ? 'Exact RERA area (sq.mt.), super built-up area (sq.ft.), facing, and floor exceptions across all 28 unit stacks.'
                : project.id === 'heights'
                  ? '32 main unit layouts (5 in 2 BHK + 27 in 3 BHK) and 100+ sub-variants across 620 flats. Note: 2020 RERA P02200002234 lists carpet/net area (82–172 sq.m.).'
                  : project.id === 'brilliance'
                    ? 'Every block (A–E) repeats the same 4 fixed corner 3 BHK layouts (101–1004) with 2 covered car parkings.'
                    : project.id === 'glory'
                      ? 'Unit areas vary slightly across three floor-plan tiers (F1 GF, F2 & F6, and F3–F5/F7–F8) due to architectural setbacks.'
                      : project.id === 'delight'
                        ? 'Verified deed-based stack mapping across 101–910 (3 stacks 2 BHK + 7 stacks 3 BHK per floor).'
                        : project.id === 'grand'
                          ? '12 continuous unit stacks per floor across 5 floors. 2020 RERA P02200001668 lists RERA Net / Built-up Area (141.88–199.14 sq.m.), while SBUA spans 2,225–3,040 sq.ft.'
                          : project.id === 'signet'
                            ? 'Every typical floor across Blocks A–D carries 10 condos (6 × 3 BHK from 2,435–3,090 sq.ft. + 4 × 4 BHK from 3,765–3,835 sq.ft.).'
                            : `12 standard floor plan layouts across ${project.name} (plus additional registered configurations).`}
            </p>
          </div>

          <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-[#1A253A] bg-[#0A111D] text-xs font-medium text-slate-400">
                    <th className="py-3 px-4">
                      {project.id === 'skypark' ? 'Flat Stack #' : 'Layout / Stack'}
                    </th>
                    {project.id === 'skypark' && <th className="py-3 px-4">Block / Wing</th>}
                    <th className="py-3 px-4">Configuration</th>
                    {project.id !== 'delight' && project.id !== 'grand' && (
                      <th className="py-3 px-4">Facing</th>
                    )}
                    <th className="py-3 px-4 text-right">Super Built-Up Area</th>
                    <th className="py-3 px-4 text-right">
                      {project.id === 'signet' ? 'Carpet / RERA Area' : 'RERA Area'}
                    </th>
                    <th className="py-3 px-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#162033] text-sm tabular-nums">
                  {project.layouts.map((layout, idx) => (
                    <tr
                      key={`${layout.layoutType}-${layout.configuration}-${idx}`}
                      className="hover:bg-[#131E33]/70 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono-tabular font-semibold text-white">
                        {layout.layoutType}
                      </td>
                      {project.id === 'skypark' && (
                        <td className="py-2.5 px-4 text-slate-300">{layout.blockWing}</td>
                      )}
                      <td
                        className={`py-2.5 px-4 font-medium ${
                          layout.configuration.startsWith('2')
                            ? 'text-emerald-300'
                            : layout.configuration.startsWith('4') ||
                                layout.configuration.startsWith('3+1')
                              ? 'text-amber-300'
                              : 'text-slate-200'
                        }`}
                      >
                        {layout.configuration}
                      </td>
                      {project.id !== 'delight' && project.id !== 'grand' && (
                        <td className="py-2.5 px-4 text-slate-300">{layout.facing ?? '—'}</td>
                      )}
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-white">
                        {layout.areaSqFt}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-400">
                        {layout.areaSqM}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-400">
                        {layout.note ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {project.additionalSizes && project.additionalSizes.length > 0 && (
              <div className="px-4 py-3 bg-[#0A111D] border-t border-[#162033] text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-medium text-white">
                  {project.id === 'skypark'
                    ? 'Summary of All 6 Flat Sizes:'
                    : project.id === 'heights'
                      ? 'RERA Filing & Sub-Layout Notes:'
                      : 'Additional Registry / Listing Sizes:'}
                </span>
                {project.additionalSizes.map((item) => (
                  <span key={item} className="text-slate-300">
                    {item}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
