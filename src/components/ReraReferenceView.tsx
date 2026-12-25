import React from 'react';
import { ProjectSpec } from '../data/projects';

interface ReraReferenceViewProps {
  project: ProjectSpec;
}

export const ReraReferenceView: React.FC<ReraReferenceViewProps> = ({ project }) => {
  const adjustedBlocks = project.blocks.filter((b) => b.reraVariance !== 0);

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
          {project.name} — Telangana RERA &amp; Numbering Reference
        </h1>
        <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
          Reference guide for {project.name} ({project.location} · Registration ID{' '}
          <span className="font-mono-tabular text-slate-200">{project.reraId}</span>), covering{' '}
          <span className="tabular-nums text-slate-200">
            {project.totalReraUnits.toLocaleString()}
          </span>{' '}
          official units across {project.groupRangeLabel} and {project.levelsLabel}.
        </p>
      </div>

      {/* Section 1: Confirmed Pattern */}
      <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-white">
          {project.id === 'skypark'
            ? '01. Podium Elevation & Floor + Stack Numbering (01 to 28)'
            : project.id === 'heights'
              ? '01. Stilt + 10 Residential Floors (101 to 1008) & Carpet Area Note'
              : project.id === 'brilliance'
                ? '01. All-Corner 4-Unit Layout Across Blocks A to E (101 to 1004)'
                : project.id === 'glory'
                  ? '01. Single-Tower 8-Floor Layout & 3 Architectural Tiers (101 to 813)'
                  : project.id === 'delight'
                    ? '01. Symmetrical 3-Block Layout (101 to 910) & Carpet Area Note'
                    : project.id === 'grand'
                      ? '01. Single-Building 12-Stack Layout (101 to 512) & RERA Net Area'
                      : project.id === 'signet'
                        ? '01. 4 Condominium Blocks (101 to 810) + Standalone Clubhouse'
                        : '01. Flat Numbering Convention Across 15 Levels'}
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          {project.id === 'skypark' ? (
            <>
              Residential living at Om Sree Skypark begins 40 feet above ground over 4 basement/podium levels, spanning 10 residential levels (RERA GF + Floors 1 to 9, totaling 11 structural slabs). In RERA, the connected building is listed under Tower A, while site plans lay it out as Block A (North, stacks 01–14) and Block B (South, stacks 15–28). Public RERA, deed, and resident records confirm{' '}
              <span className="font-mono-tabular text-amber-200">{project.confirmedExamplesSummary}</span>.
            </>
          ) : project.id === 'heights' ? (
            <>
              Unlike Prithvi and Gallaxy (which begin at G01), Om Sree Heights starts residential floors at 1st Floor (<span className="font-mono-tabular text-white">101</span>) above stilt parking and runs through 10th Floor (<span className="font-mono-tabular text-white">1001–1008</span>) across Blocks A to J. Its 2020 RERA filing (<span className="font-mono-tabular text-amber-200">P02200002234</span>) records carpet/net areas (<span className="font-mono-tabular text-white">82.0–172.0 sq.m.</span>) rather than gross SBUA (<span className="font-mono-tabular text-white">1,280–2,950 sq.ft.</span>). Confirmed records include{' '}
              <span className="font-mono-tabular text-amber-200">{project.confirmedExamplesSummary}</span>.
            </>
          ) : project.id === 'brilliance' ? (
            <>
              Om Sree Brilliance features 5 identical blocks (A to E) with 4 all-corner 3 BHK homes per floor across 10 residential floors (12 structural slabs in RERA), numbered <span className="font-mono-tabular text-white">101–1004</span> in every block (200 residential apartments total). Confirmed transaction and address records include{' '}
              <span className="font-mono-tabular text-amber-200">{project.confirmedExamplesSummary}</span>.
            </>
          ) : project.id === 'glory' ? (
            <>
              Om Sree Glory is a single-tower luxury project spanning 8 residential floors above 3 basements + ground (11 slabs in RERA), grouped into three architectural floor-plan tiers: 1st Floor (RERA GF, <span className="font-mono-tabular text-white">101–112+</span>), 2nd &amp; 6th Floors (<span className="font-mono-tabular text-white">2xx, 6xx</span>), and Typical Floors 3–5, 7–8. Confirmed RERA examples include{' '}
              <span className="font-mono-tabular text-amber-200">{project.confirmedExamplesSummary}</span>.
            </>
          ) : project.id === 'delight' ? (
            <>
              Om Sree Delight comprises 3 symmetrical blocks (A, B, and C) with 10 flats per floor across 9 residential floors (10 slabs in RERA), numbered <span className="font-mono-tabular text-white">101–910</span> in each block (no G series). Like Om Sree Heights, its 2020 RERA filing (<span className="font-mono-tabular text-amber-200">P02200001809</span>) lists carpet area (<span className="font-mono-tabular text-white">74–115 sq.m.</span>) while SBUA spans <span className="font-mono-tabular text-white">1,235–1,920 sq.ft.</span> Confirmed deed records include{' '}
              <span className="font-mono-tabular text-amber-200">{project.confirmedExamplesSummary}</span>.
            </>
          ) : project.id === 'grand' ? (
            <>
              Om Sree Grand is registered in Telangana RERA (<span className="font-mono-tabular text-amber-200">P02200001668</span>) as 1 Building (<span className="text-white font-medium">OM SREE GRAND</span>) over ~1.50 acres (6,070.17 sq.m.), with 1 Basement + Stilt + 5 residential floors and continuous flat numbers <span className="font-mono-tabular text-white">101–512</span> (stacks S1–S12, no A/B prefix). RERA classifies it as Mixed Development and discloses RERA Net / Built-up Areas (<span className="font-mono-tabular text-white">141.88–199.14 sq.m.</span>, with <span className="font-mono-tabular text-white">1,363.16 sq.m.</span> mortgaged in RERA), while brochure &amp; deed SBUA spans <span className="font-mono-tabular text-white">2,225–3,040 sq.ft.</span> Confirmed records include{' '}
              <span className="font-mono-tabular text-amber-200">{project.confirmedExamplesSummary}</span>.
            </>
          ) : project.id === 'signet' ? (
            <>
              Om Sree Signet spans ~8.08 acres (32,703.97 sq.m. under GHMC permit <span className="font-mono-tabular text-white">1/C28/06466/2019</span>, completed April–May 2023) with 4 residential blocks (<span className="font-mono-tabular text-white">A–D</span>) and a ~39,000 sq.ft. standalone Clubhouse (1 Ground + 3 Floors). Residential numbering starts at 1st Floor (<span className="font-mono-tabular text-white">101–110</span>) over varying stilt levels (1 Stilt in Block A; 2 Stilts in B; 3 Stilts in C &amp; D) up to 8th Floor (<span className="font-mono-tabular text-white">801–810</span>). Confirmed records include{' '}
              <span className="font-mono-tabular text-amber-200">{project.confirmedExamplesSummary}</span>.
            </>
          ) : (
            <>
              Every residential {project.groupTerm.toLowerCase()} spans 15 levels: Ground / Podium (
              <span className="font-mono-tabular text-white">G01–G04 / G06 / G08</span>) followed by 1st Floor through 14th Floor (
              <span className="font-mono-tabular text-white">101–1404 / 1406 / 1408</span>). Public RERA and registration records for {project.name} explicitly confirm unit records such as{' '}
              <span className="font-mono-tabular text-amber-200">{project.confirmedExamplesSummary}</span>.
            </>
          )}
        </p>

        <div className="grid sm:grid-cols-3 gap-4 pt-2">
          {project.kpiCards.slice(1).map((card) => (
            <div
              key={card.label}
              className="p-4 rounded-lg bg-[#0A111D] border border-[#182438]"
            >
              <div className="text-xs text-slate-400">{card.label}</div>
              <div className="mt-1 text-base font-semibold text-white tabular-nums">
                {card.value}
              </div>
              <div className="mt-1 text-xs text-slate-300">{card.subtext}</div>
            </div>
          ))}
        </div>

        {project.id === 'prithvi' && (
          <div className="grid sm:grid-cols-2 gap-4 pt-1">
            <div className="p-4 rounded-lg bg-[#0A111D] border border-[#182438]">
              <div className="text-xs font-medium text-amber-300">Phase 1 · 6 Blocks</div>
              <div className="mt-1 text-base font-semibold text-white tabular-nums">
                Blocks A, B, C, D, E, K
              </div>
              <div className="mt-1 text-xs text-slate-300 tabular-nums">
                471 RERA units · 59 × 2 BHK + 412 × 3 BHK
              </div>
            </div>
            <div className="p-4 rounded-lg bg-[#0A111D] border border-[#182438]">
              <div className="text-xs font-medium text-amber-300">Phase 2 · 5 Blocks</div>
              <div className="mt-1 text-base font-semibold text-white tabular-nums">
                Blocks F, G, H, I, J
              </div>
              <div className="mt-1 text-xs text-slate-300 tabular-nums">
                421 RERA units · 60 × 2 BHK + 361 × 3 BHK
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Section 2: RERA-Adjusted Blocks / Floor Exceptions */}
      {adjustedBlocks.length > 0 && (
        <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">
            {project.id === 'skypark'
              ? '02. Lower-Level Omissions & RERA Floor 1 Tagging (272 Units)'
              : project.id === 'brilliance'
                ? '02. Block A Mixed Commercial / Non-Residential RERA Entries'
                : project.id === 'glory'
                  ? '02. 102-Unit RERA Adjustment vs. 8 × 13 Grid (104 Slots)'
                  : `02. ${project.groupTerm}-Specific RERA Adjustments (${adjustedBlocks
                      .map((b) => b.id)
                      .join(', ')})`}
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            {project.id === 'skypark' ? (
              <>
                On the first two residential levels — RERA GF (numbered 101–128) and RERA Floor 1 (numbered 201–228) — stacks <span className="font-mono-tabular text-white">10, 11, 18, and 19</span> are omitted (24 units each). Upper levels 2 to 9 (301–1028) carry all 28 units per floor (8 × 28 = 224). Additionally, on RERA Floor 1, the four 241.54 sq.m. (2,600 sq.ft.) units (<span className="font-mono-tabular text-amber-200">207, 208, 221, 222</span>) are tagged as 3 BHK in RERA, yielding exactly <span className="text-white font-medium">196 × 3 BHK</span> and <span className="text-white font-medium">76 × 4 BHK</span>.
              </>
            ) : project.id === 'brilliance' ? (
              <>
                Telangana RERA (<span className="font-mono-tabular text-amber-200">P02200002235</span>) classifies Om Sree Brilliance as Mixed (Residential &amp; Commercial) with <span className="text-white font-medium">211 total registered units</span>: it lists 51 units under Block A (40 residential 3 BHK apartments + 11 non-residential/commercial entries) and 40 residential units each in Blocks B, C, D, and E.
              </>
            ) : project.id === 'glory' ? (
              <>
                Across 8 residential floors and stacks 01 to 13 (104 grid slots), Telangana RERA (<span className="font-mono-tabular text-amber-200">P02200006472</span>) registers <span className="text-white font-medium">102 units</span> (<span className="text-white font-medium">73 × 3 BHK</span> + <span className="text-white font-medium">29 × 4 BHK</span>), omitting 2 slots (and 3 slots across x13 / 1st floor) from a full 104-slot grid. Click any unit in the matrix to mark verified omitted slots locally.
              </>
            ) : project.id === 'signet' ? (
              <>
                While early brochures advertised 5 blocks / 320 condos, the sanctioned GHMC permit and Telangana RERA filing (<span className="font-mono-tabular text-amber-200">P02200001040</span>) register 4 residential blocks (Blocks A–D) + 1 Clubhouse with <span className="text-white font-medium">319 total units</span> (average area <span className="font-mono-tabular text-white">235.58 sq.m.</span>), omitting 1 unit in Block A out of 80 nominal slots (not publicly specified which slot). Click any unit in Block A to mark the excluded slot locally.
              </>
            ) : (
              <>
                Public summaries confirm exact unit totals per {project.groupTerm.toLowerCase()}, though they do not publicly index which individual floor slots are omitted or added. In the interactive matrix, you can click any unit and mark it as{' '}
                <span className="text-rose-300 font-medium">RERA Omitted</span> once verified against the official sheet; your markings save automatically in your browser.
              </>
            )}
          </p>

          <div className="divide-y divide-[#162033] border-t border-[#162033]">
            {adjustedBlocks.map((b) => (
              <div
                key={b.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-white min-w-[96px]">{b.name}</span>
                  <span className="font-mono-tabular text-amber-300 font-medium">
                    {b.reraUnits} RERA units ({b.reraVariance > 0 ? `+${b.reraVariance}` : b.reraVariance} vs. {b.templateSlots})
                  </span>
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  {[
                    b.bhk2Count > 0 ? `${b.bhk2Count} × 2 BHK` : null,
                    b.bhk3Count > 0 ? `${b.bhk3Count} × 3 BHK` : null,
                    b.bhk4Count ? `${b.bhk4Count} × 4 BHK` : null,
                  ]
                    .filter(Boolean)
                    .join(' + ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 3: How to fetch the official row-by-row list */}
      <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl p-6 space-y-3">
        <h2 className="text-base font-semibold text-white">
          {adjustedBlocks.length > 0 ? '03.' : '02.'} Accessing the Official{' '}
          {project.totalReraUnits.toLocaleString()}-Row Telangana RERA Table
        </h2>
        <ol className="list-decimal list-inside space-y-2 text-sm text-slate-300 leading-relaxed">
          <li>
            Visit <span className="font-mono-tabular text-white">rera.telangana.gov.in</span> and open{' '}
            <span className="text-white font-medium">Search Registered Projects</span>.
          </li>
          <li>
            Enter registration number{' '}
            <span className="font-mono-tabular text-amber-300">{project.reraId}</span> for {project.name}.
          </li>
          <li>{project.portalNote}</li>
          {project.contactLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </div>
    </div>
  );
};
