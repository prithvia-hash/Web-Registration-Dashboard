import React from 'react';
import {
  Share2,
  Search,
  X,
  ArrowUpDown,
  LayoutGrid,
  ChevronDown,
  Check,
  Copy,
  Link2,
  LayoutDashboard,
  Building2,
  Sun,
  Moon,
  Clock,
  FileCheck2,
  KeyRound,
  ClipboardCheck,
  FileDown,
  Loader2,
} from 'lucide-react';
import {
  FlatUnit,
  LocalUnitAnnotation,
  PROJECTS,
  PROJECT_FLATS,
  PROJECT_LIST,
  ProjectId,
  UnitType,
} from './data/projects';
import { BlockCard } from './components/BlockCard';
import { UnitInspectorDrawer } from './components/UnitInspectorDrawer';
import { OverviewPage } from './components/overview/OverviewPage';
import { InprogressPage } from './components/overview/InprogressPage';
import { RegistrationPage } from './components/overview/RegistrationPage';
import { HandoversPage } from './components/overview/HandoversPage';
import { UnitReadinessPage } from './components/overview/UnitReadinessPage';
import { DrillDownModal, UnitDetailModal } from './components/overview/OverviewModals';
import { useOverviewDataset } from './hooks/useOverviewDataset';
import { ParsedUnitRow } from './types/overview';
import {
  BlockStatusFilter,
  FlatLiveInfo,
  LiveUnitType,
  accumulateLiveCounts,
  buildProjectLiveFlatMap,
  matchesStatusFilter,
  matchesUnitTypeFilter,
} from './utils/blockUnitStatus';
import {
  PageSlice,
  buildPdfFileName,
  captureElementSlices,
  exportSectionsToPdf,
  saveSlicesToPdf,
  waitForLayoutSettled,
} from './utils/exportDashboardPdf';

type ActiveTab = 'overview' | 'inprogress' | 'registration' | 'handovers' | 'readiness' | 'matrix';

const STORAGE_KEY_V2 = 'omsree_inventory_annotations_v2';
const LEGACY_STORAGE_KEY_V1 = 'omsree_prithvi_annotations_v1';
const THEME_STORAGE_KEY = 'omsree_theme_v2';

type ThemeMode = 'dark' | 'light';

function loadTheme(): ThemeMode {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function loadAnnotations(): Record<string, LocalUnitAnnotation> {
  try {
    const rawV2 = window.localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      return JSON.parse(rawV2) as Record<string, LocalUnitAnnotation>;
    }
    const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as Record<string, LocalUnitAnnotation>;
      const migrated: Record<string, LocalUnitAnnotation> = {};
      for (const [k, v] of Object.entries(parsedV1)) {
        migrated[`prithvi:${k}`] = v;
      }
      return migrated;
    }
    return {};
  } catch {
    return {};
  }
}

function getInitialRouteParams(): { tab: ActiveTab; project: ProjectId } {
  try {
    const params = new URLSearchParams(window.location.search);
    const rawTab = params.get('tab');
    const tab: ActiveTab =
      rawTab === 'matrix' ||
      rawTab === 'inprogress' ||
      rawTab === 'registration' ||
      rawTab === 'handovers' ||
      rawTab === 'readiness'
        ? rawTab
        : 'overview';
    const rawProject = params.get('project') as ProjectId | null;
    const project: ProjectId =
      rawProject && rawProject in PROJECTS ? rawProject : 'prithvi';
    return { tab, project };
  } catch {
    return { tab: 'overview', project: 'prithvi' };
  }
}

export default function App() {
  const initialRoute = React.useMemo(() => getInitialRouteParams(), []);
  const [projectId, setProjectId] = React.useState<ProjectId>(initialRoute.project);
  const [projectMenuOpen, setProjectMenuOpen] = React.useState(false);
  const [shareMenuOpen, setShareMenuOpen] = React.useState(false);
  const [pdfMenuOpen, setPdfMenuOpen] = React.useState(false);
  const [pdfExporting, setPdfExporting] = React.useState(false);
  const [pdfProgress, setPdfProgress] = React.useState<string>('');
  const [pdfError, setPdfError] = React.useState<string | null>(null);
  const [pdfStageTab, setPdfStageTab] = React.useState<ActiveTab | null>(null);
  const [shareCopyState, setShareCopyState] = React.useState<
    'idle' | 'current' | 'overview' | 'failed'
  >('idle');
  const [activeTab, setActiveTab] = React.useState<ActiveTab>(initialRoute.tab);
  const [selectedBlock, setSelectedBlock] = React.useState<'ALL' | string>('ALL');
  const [phaseFilter, setPhaseFilter] = React.useState<'ALL' | 'Phase 1' | 'Phase 2'>('ALL');
  const [bhkFilter, setBhkFilter] = React.useState<'ALL' | UnitType>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<BlockStatusFilter>('ALL');
  const [unitTypeFilter, setUnitTypeFilter] = React.useState<'ALL' | LiveUnitType>('ALL');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [sortOrder, setSortOrder] = React.useState<'top-down' | 'bottom-up'>('top-down');
  const [selectedFlat, setSelectedFlat] = React.useState<FlatUnit | null>(null);
  const [detailUnitRow, setDetailUnitRow] = React.useState<ParsedUnitRow | null>(null);
  const [blockDrillDown, setBlockDrillDown] = React.useState<{
    title: string;
    subtitle: string;
    rows: ParsedUnitRow[];
  } | null>(null);
  const [annotations, setAnnotations] = React.useState<Record<string, LocalUnitAnnotation>>(() =>
    loadAnnotations()
  );
  const [theme, setTheme] = React.useState<ThemeMode>(() => loadTheme());
  const overviewData = useOverviewDataset();

  const liveFlatMap = React.useMemo(
    () => buildProjectLiveFlatMap(overviewData.dataset, projectId),
    [overviewData.dataset, projectId]
  );

  const projectLiveCounts = React.useMemo(() => {
    const items: FlatLiveInfo[] = [];
    const flatsByBlock = PROJECT_FLATS[projectId];
    for (const block of PROJECTS[projectId].blocks) {
      const flats = flatsByBlock[block.id] ?? [];
      for (const f of flats) {
        if (f.isStructuralVoid) continue;
        const info = liveFlatMap.get(f.id);
        if (info) items.push(info);
      }
    }
    return accumulateLiveCounts(items);
  }, [liveFlatMap, projectId]);

  React.useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const projectMenuRef = React.useRef<HTMLDivElement | null>(null);
  const shareMenuRef = React.useRef<HTMLDivElement | null>(null);
  const pdfMenuRef = React.useRef<HTMLDivElement | null>(null);
  const shareInputRef = React.useRef<HTMLInputElement | null>(null);
  const mainRef = React.useRef<HTMLElement | null>(null);
  const pdfStageRef = React.useRef<HTMLDivElement | null>(null);
  const project = PROJECTS[projectId];

  // Keep URL query parameters in sync so shared links open the exact same view.
  React.useEffect(() => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', activeTab);
      if (activeTab === 'matrix') {
        url.searchParams.set('project', projectId);
      } else {
        url.searchParams.delete('project');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history API restrictions
    }
  }, [activeTab, projectId]);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(annotations));
    } catch {
      // Ignore storage quota issues
    }
  }, [annotations]);

  React.useEffect(() => {
    if (!projectMenuOpen && !shareMenuOpen && !pdfMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        projectMenuOpen &&
        projectMenuRef.current &&
        !projectMenuRef.current.contains(e.target as Node)
      ) {
        setProjectMenuOpen(false);
      }
      if (
        shareMenuOpen &&
        shareMenuRef.current &&
        !shareMenuRef.current.contains(e.target as Node)
      ) {
        setShareMenuOpen(false);
      }
      if (
        pdfMenuOpen &&
        pdfMenuRef.current &&
        !pdfMenuRef.current.contains(e.target as Node)
      ) {
        setPdfMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProjectMenuOpen(false);
        setShareMenuOpen(false);
        setPdfMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [projectMenuOpen, shareMenuOpen, pdfMenuOpen]);

  const handleSelectProject = (nextId: ProjectId) => {
    setProjectId(nextId);
    setSelectedBlock('ALL');
    setPhaseFilter('ALL');
    setSearchQuery('');
    setBhkFilter('ALL');
    setStatusFilter('ALL');
    setUnitTypeFilter('ALL');
    setSelectedFlat(null);
    setDetailUnitRow(null);
    setBlockDrillDown(null);
    setProjectMenuOpen(false);
  };

  const handleUpdateAnnotation = (flatId: string, next: LocalUnitAnnotation) => {
    const key = `${projectId}:${flatId}`;
    setAnnotations((prev) => {
      const updated = { ...prev };
      if (next.status === 'unmarked' && !next.note.trim()) {
        delete updated[key];
      } else {
        updated[key] = next;
      }
      return updated;
    });
  };

  const getShareUrl = (targetTab?: ActiveTab): string => {
    try {
      const url = new URL(window.location.href);
      if (url.hostname.startsWith('ais-dev-')) {
        url.hostname = url.hostname.replace(/^ais-dev-/, 'ais-pre-');
      }
      const t = targetTab ?? activeTab;
      url.searchParams.set('tab', t);
      if (t === 'matrix') {
        url.searchParams.set('project', projectId);
      } else {
        url.searchParams.delete('project');
      }
      return url.toString();
    } catch {
      return window.location.href;
    }
  };

  const handleCopyShareLink = async (targetTab?: ActiveTab) => {
    const url = getShareUrl(targetTab);
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const el = document.createElement('textarea');
        el.value = url;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.focus();
        el.select();
        copied = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setShareCopyState(targetTab === 'overview' ? 'overview' : 'current');
      window.setTimeout(() => setShareCopyState('idle'), 2000);
    } else {
      setShareCopyState('failed');
      window.setTimeout(() => {
        shareInputRef.current?.focus();
        shareInputRef.current?.select();
      }, 0);
    }
  };

  const handleNativeShare = async () => {
    const url = getShareUrl();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title:
            activeTab === 'overview'
              ? 'Portfolio Overview Dashboard'
              : activeTab === 'inprogress'
                ? 'Inprogress Deep-Dive Analysis'
                : activeTab === 'registration'
                  ? 'Registration Deep-Dive Analysis'
                  : activeTab === 'handovers'
                    ? 'Handovers Deep-Dive Analysis'
                    : activeTab === 'readiness'
                      ? 'Unit Readiness Analysis'
                      : `${project.name} — Block & Flat Inventory`,
          url,
        });
        setShareMenuOpen(false);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Blocked in embedded preview iframe — fall back to copying link.
      }
    }
    await handleCopyShareLink();
  };

  const getTabTitle = (tab: ActiveTab): string => {
    switch (tab) {
      case 'overview':
        return 'Portfolio Overview';
      case 'inprogress':
        return 'Inprogress';
      case 'registration':
        return 'Registration';
      case 'handovers':
        return 'Handovers';
      case 'readiness':
        return 'Unit Readiness';
      case 'matrix':
        return `${project.name} — ${project.groupPlural} Floor Matrix`;
    }
  };

  const handleDownloadCurrentPdf = async () => {
    setPdfMenuOpen(false);
    if (pdfExporting || !mainRef.current) return;
    setPdfError(null);
    setPdfExporting(true);
    setPdfProgress(`Capturing ${getTabTitle(activeTab)}…`);
    try {
      await waitForLayoutSettled(120);
      await exportSectionsToPdf(
        [
          {
            title: getTabTitle(activeTab),
            subtitle: 'Om Sree Portfolio Dashboard',
            element: mainRef.current,
          },
        ],
        {
          fileName: buildPdfFileName(`omsree-${activeTab}`),
          theme,
          pixelRatio: 2,
          selectedFY: overviewData.selectedFY,
          onProgress: (_cur, _tot, label) => setPdfProgress(`Rendering ${label}…`),
        }
      );
    } catch (err) {
      console.error('PDF export failed:', err);
      setPdfError('Could not generate the PDF. Please try again.');
    } finally {
      setPdfExporting(false);
      setPdfProgress('');
    }
  };

  const handleDownloadFullDashboardPdf = async () => {
    setPdfMenuOpen(false);
    if (pdfExporting) return;
    setPdfError(null);
    setPdfExporting(true);

    const tabsToExport: ActiveTab[] = [
      'overview',
      'inprogress',
      'registration',
      'handovers',
      'readiness',
      'matrix',
    ];

    try {
      const allSlices: PageSlice[] = [];

      for (let i = 0; i < tabsToExport.length; i++) {
        const tab = tabsToExport[i];
        const label = getTabTitle(tab);
        setPdfProgress(`Capturing ${i + 1}/${tabsToExport.length}: ${label}…`);
        setPdfStageTab(tab);
        await waitForLayoutSettled(320);

        const stageEl = pdfStageRef.current;
        if (!stageEl) continue;

        const tabSlices = await captureElementSlices(
          {
            title: label,
            subtitle: 'Om Sree Portfolio Dashboard',
            element: stageEl,
          },
          theme,
          1.5
        );
        allSlices.push(...tabSlices);
      }

      setPdfStageTab(null);
      setPdfProgress('Building PDF file…');
      saveSlicesToPdf(allSlices, {
        fileName: buildPdfFileName('omsree-full-dashboard'),
        theme,
        selectedFY: overviewData.selectedFY,
      });
    } catch (err) {
      console.error('Full dashboard PDF export failed:', err);
      setPdfError('Could not generate the full dashboard PDF. Please try again.');
    } finally {
      setPdfStageTab(null);
      setPdfExporting(false);
      setPdfProgress('');
    }
  };

  const hasPhases = React.useMemo(
    () => project.blocks.some((b) => Boolean(b.phase)),
    [project.blocks]
  );

  const phaseBlocks = React.useMemo(() => {
    if (!hasPhases || phaseFilter === 'ALL') return project.blocks;
    return project.blocks.filter((b) => b.phase === phaseFilter);
  }, [project.blocks, hasPhases, phaseFilter]);

  const visibleBlocks = React.useMemo(() => {
    if (selectedBlock === 'ALL') return phaseBlocks;
    return phaseBlocks.filter((b) => b.id === selectedBlock);
  }, [phaseBlocks, selectedBlock]);

  const matchingBlocksAndCount = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const flatsByBlock = PROJECT_FLATS[project.id];
    let totalMatches = 0;

    const matchedBlocks = visibleBlocks.filter((block) => {
      const flats = flatsByBlock[block.id] ?? [];
      const matches = flats.filter((flat) => {
        if (flat.isStructuralVoid) return false;
        if (bhkFilter !== 'ALL' && flat.unitType !== bhkFilter) return false;
        const info = liveFlatMap.get(flat.id);
        if (!matchesStatusFilter(info, statusFilter)) return false;
        if (!matchesUnitTypeFilter(info, unitTypeFilter)) return false;
        if (!query) return true;
        const haystack = `${flat.id} ${flat.flatCode} ${flat.blockId}-${flat.flatCode} ${flat.blockId}${flat.flatCode} ${flat.floorFullLabel} ${flat.unitType} ${flat.areaSqFt ?? ''} ${flat.facing ?? ''} ${info?.row.customerName ?? ''} ${info?.unitType ?? ''} ${info?.statusLabel ?? ''}`.toLowerCase();
        return haystack.includes(query);
      });
      totalMatches += matches.length;
      return matches.length > 0;
    });

    return { matchedBlocks, totalMatches };
  }, [project.id, visibleBlocks, bhkFilter, statusFilter, unitTypeFilter, searchQuery, liveFlatMap]);

  const handlePhaseChange = (nextPhase: 'ALL' | 'Phase 1' | 'Phase 2') => {
    setPhaseFilter(nextPhase);
    if (nextPhase !== 'ALL' && selectedBlock !== 'ALL') {
      const match = project.blocks.find((b) => b.id === selectedBlock);
      if (!match || match.phase !== nextPhase) {
        setSelectedBlock('ALL');
      }
    }
  };

  const resetFilters = () => {
    setPhaseFilter('ALL');
    setSelectedBlock('ALL');
    setBhkFilter('ALL');
    setStatusFilter('ALL');
    setUnitTypeFilter('ALL');
    setSearchQuery('');
  };

  const markedCount = React.useMemo(() => {
    const prefix = `${projectId}:`;
    return Object.keys(annotations).filter((k) => k.startsWith(prefix)).length;
  }, [annotations, projectId]);

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'inprogress', label: 'Inprogress', icon: Clock },
    { id: 'registration', label: 'Registration', icon: FileCheck2 },
    { id: 'handovers', label: 'Handovers', icon: KeyRound },
    { id: 'readiness', label: 'Unit Readiness', icon: ClipboardCheck },
    { id: 'matrix', label: `All ${project.groupPlural}`, icon: Building2 },
  ];

  const searchPlaceholder =
    project.id === 'prithvi'
      ? 'Find flat (e.g. B-401, G05)'
      : project.id === 'gallaxy'
        ? 'Find flat (e.g. N-G02, O-505)'
        : project.id === 'skypark'
          ? 'Find flat (e.g. 901, A-903, 2850)'
          : project.id === 'heights'
            ? 'Find flat (e.g. A-501, I-1004)'
            : project.id === 'brilliance'
              ? 'Find flat (e.g. B-201, D-402, 2200)'
              : project.id === 'glory'
                ? 'Find flat (e.g. 601, 803, 3546)'
                : project.id === 'delight'
                  ? 'Find flat (e.g. B-103, A-506, 1920)'
                  : project.id === 'grand'
                    ? 'Find flat (e.g. 211, 305, 3040)'
                    : 'Find flat (e.g. A-305, B-201, 3835)';

  const projectSelector = (
    <div className="relative shrink-0" ref={projectMenuRef}>
      <button
        type="button"
        onClick={() => setProjectMenuOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={projectMenuOpen}
        aria-label="Select Project"
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0E1625] hover:bg-[#142036] border border-[#22314D] text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        <span className="text-xs font-medium text-slate-400">Project</span>
        <span className="text-xs sm:text-sm font-semibold tracking-tight text-white">
          {project.name}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
            projectMenuOpen ? 'rotate-180 text-amber-300' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {projectMenuOpen && (
        <div
          role="listbox"
          aria-label="Available projects"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-[#0D1524] border border-[#243452] shadow-xl overflow-hidden z-50"
        >
          <div className="px-3.5 py-2 border-b border-[#1A253A] text-xs font-medium text-slate-400">
            Select Residential Project
          </div>
          <div className="p-1.5 space-y-1 max-h-[70vh] overflow-y-auto">
            {PROJECT_LIST.map((item) => {
              const isActive = item.id === projectId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => handleSelectProject(item.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#17243C] text-white'
                      : 'hover:bg-[#121D30] text-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400 tabular-nums">
                      {item.blocks.length}{' '}
                      {item.blocks.length === 1 ? item.groupTerm : item.groupPlural} ·{' '}
                      {item.totalReraUnits.toLocaleString()} units · {item.reraId}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                      {item.location}
                    </div>
                  </div>
                  {isActive && (
                    <Check
                      className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const shareButton = (
    <div className="relative flex items-center shrink-0" ref={shareMenuRef}>
      <button
        type="button"
        onClick={() => {
          setShareCopyState('idle');
          setShareMenuOpen((prev) => !prev);
        }}
        aria-expanded={shareMenuOpen}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Share</span>
      </button>

      {shareMenuOpen && (
        <div
          role="menu"
          aria-label="Share dashboard"
          className="absolute right-0 top-full mt-2 w-72 rounded-xl bg-[#0D1524] border border-[#243452] shadow-xl p-3 space-y-2.5 z-50"
        >
          <div className="text-xs font-semibold text-white">
            Share Dashboard View
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-[#080D17] border border-[#1E2B42] px-2.5 py-1.5">
            <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <input
              ref={shareInputRef}
              type="text"
              readOnly
              value={getShareUrl()}
              aria-label="Shareable link"
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 bg-transparent text-[11px] font-mono-tabular text-slate-300 focus:outline-none"
            />
          </div>
          {shareCopyState === 'failed' && (
            <p className="text-[11px] text-amber-300">
              Clipboard access is blocked here — press Ctrl/Cmd+C to copy the selected link.
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => handleCopyShareLink()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg transition-colors cursor-pointer"
            >
              {shareCopyState === 'current' ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Current View Link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleCopyShareLink('overview')}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium bg-[#131F34] hover:bg-[#1C2C49] text-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              {shareCopyState === 'overview' ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Overview Link Copied</span>
                </>
              ) : (
                <span>Copy Overview Link</span>
              )}
            </button>
            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium bg-[#131F34] hover:bg-[#1C2C49] text-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Send via Device</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const themeToggle = (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0D1524] border border-[#1E2B42] hover:border-[#2E4266] text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      {theme === 'dark' ? (
        <>
          <Sun className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
          <span>Light</span>
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
          <span>Dark</span>
        </>
      )}
    </button>
  );

  const downloadPdfButton = (
    <div className="relative flex items-center shrink-0" ref={pdfMenuRef} data-pdf-hide="true">
      <button
        type="button"
        disabled={pdfExporting}
        onClick={() => {
          setPdfError(null);
          setShareMenuOpen(false);
          setPdfMenuOpen((prev) => !prev);
        }}
        aria-expanded={pdfMenuOpen}
        aria-haspopup="menu"
        title="Download dashboard as PDF"
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#0D1524] border border-[#1E2B42] hover:border-amber-400/70 text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        {pdfExporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" aria-hidden="true" />
        ) : (
          <FileDown className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
        )}
        <span>{pdfExporting ? 'Exporting…' : 'Download PDF'}</span>
      </button>

      {pdfMenuOpen && !pdfExporting && (
        <div
          role="menu"
          aria-label="Download PDF options"
          className="absolute right-0 top-full mt-2 w-64 rounded-xl bg-[#0D1524] border border-[#243452] shadow-xl p-2 space-y-1 z-50"
        >
          <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
            Export Dashboard PDF
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={handleDownloadFullDashboardPdf}
            className="w-full text-left px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Entire Dashboard (All Views)</span>
            </div>
            <div className="text-[10.5px] text-slate-800 mt-0.5">
              Overview, Inprogress, Registration, Handovers, Readiness &amp; Matrix
            </div>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleDownloadCurrentPdf}
            className="w-full text-left px-3 py-2 rounded-lg bg-[#131F34] hover:bg-[#1C2C49] text-slate-100 transition-colors cursor-pointer"
          >
            <div className="text-xs font-medium">Current View Only</div>
            <div className="text-[10.5px] text-slate-400 mt-0.5">
              {getTabTitle(activeTab)}
            </div>
          </button>
        </div>
      )}
    </div>
  );

  const overviewHeaderActions = (
    <div className="flex flex-wrap items-center gap-2 shrink-0" data-pdf-hide="true">
      {themeToggle}
      {shareButton}
      {downloadPdfButton}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#080D17] text-slate-100 flex flex-col">
      {/* Compact mobile-only navigation row */}
      <header className="md:hidden sticky top-0 z-30 bg-[#080D17]/95 backdrop-blur-sm border-b border-[#182338] px-4 py-2 flex items-center gap-2 overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                if (item.id !== 'matrix') setProjectMenuOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-[#111C30]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
              <span>{item.label}</span>
            </button>
          );
        })}
        <div className="ml-auto shrink-0">{themeToggle}</div>
      </header>

      {/* Body: Left Vertical Sidebar + Main Content */}
      <div className="flex-1 flex min-w-0">
        <aside
          aria-label="Dashboard views"
          className="hidden md:flex flex-col w-56 lg:w-60 shrink-0 bg-[#0B1220] border-r border-[#182338] px-3 py-4 md:sticky md:top-0 md:h-screen overflow-y-auto"
        >
          <div className="px-3 mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Dashboard Views
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id !== 'matrix') setProjectMenuOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors text-left cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white font-semibold shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-[#131F34]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-400'
                    }`}
                    aria-hidden={true}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          <main ref={mainRef} className="flex-1 w-full px-4 sm:px-5 lg:px-6 py-4 space-y-4">
        {activeTab === 'overview' && (
          <OverviewPage data={overviewData} headerAction={overviewHeaderActions} />
        )}
        {activeTab === 'inprogress' && (
          <InprogressPage data={overviewData} headerAction={overviewHeaderActions} />
        )}
        {activeTab === 'registration' && (
          <RegistrationPage data={overviewData} headerAction={overviewHeaderActions} />
        )}
        {activeTab === 'handovers' && (
          <HandoversPage data={overviewData} headerAction={overviewHeaderActions} />
        )}
        {activeTab === 'readiness' && (
          <UnitReadinessPage data={overviewData} headerAction={overviewHeaderActions} />
        )}

        {activeTab === 'matrix' && (
          <>
            {/* Intro + Inline Project Selector + Share + 4-Column KPI Strip */}
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight text-balance">
                    {project.name} — {project.groupPlural} Floor Matrix
                  </h1>

                  <div className="flex flex-wrap items-center gap-2 shrink-0" data-pdf-hide="true">
                    {projectSelector}
                    {themeToggle}
                    {shareButton}
                    {downloadPdfButton}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-400 tabular-nums">
                    <span>{project.location}</span>
                    <span aria-hidden="true">·</span>
                    <span>Telangana RERA {project.reraId}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project.groupRangeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project.levelsLabel}</span>
                    {markedCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300 font-medium">
                          {markedCount} {markedCount === 1 ? 'unit' : 'units'} marked locally
                        </span>
                      </>
                    )}
                  </div>

                  {/* Live Status Color Legend */}
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="w-3 h-3 rounded border bg-[#2C210F] border-amber-400/85" aria-hidden="true" />
                      Inprogress
                    </span>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="w-3 h-3 rounded border bg-[#0E273B] border-sky-400/85" aria-hidden="true" />
                      HO Pending (Reg.)
                    </span>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="w-3 h-3 rounded border bg-[#0F2C22] border-emerald-400/85" aria-hidden="true" />
                      Handover Done
                    </span>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="w-3 h-3 rounded border bg-[#32131E] border-rose-400/90" aria-hidden="true" />
                      HO w/o Reg.
                    </span>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="w-3 h-3 rounded border bg-[#233148] border-[#384D70]" aria-hidden="true" />
                      Not in Sheet
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Lifecycle Status Summary Strip (click any card to filter blocks) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {(
                  [
                    {
                      key: 'inprogress' as BlockStatusFilter,
                      label: 'Inprogress',
                      value: projectLiveCounts.inprogress,
                      tone: 'text-amber-300',
                      activeBorder: 'border-amber-400/80 ring-1 ring-amber-400/40',
                      sub: 'Active under approvals',
                    },
                    {
                      key: 'registered' as BlockStatusFilter,
                      label: 'Registered',
                      value: projectLiveCounts.registered,
                      tone: 'text-blue-300',
                      activeBorder: 'border-blue-400/80 ring-1 ring-blue-400/40',
                      sub: 'HO Done + HO Pending',
                    },
                    {
                      key: 'handover' as BlockStatusFilter,
                      label: 'Handover Done',
                      value: projectLiveCounts.handover,
                      tone: 'text-emerald-300',
                      activeBorder: 'border-emerald-400/80 ring-1 ring-emerald-400/40',
                      sub: 'Registered & handed over',
                    },
                    {
                      key: 'ho_pending' as BlockStatusFilter,
                      label: 'Handover Pending',
                      value: projectLiveCounts.hoPending,
                      tone: 'text-sky-300',
                      activeBorder: 'border-sky-400/80 ring-1 ring-sky-400/40',
                      sub: 'Awaiting handover',
                    },
                    {
                      key: 'ho_without_reg' as BlockStatusFilter,
                      label: 'HO w/o Reg.',
                      value: projectLiveCounts.hoWithoutReg,
                      tone: 'text-rose-300',
                      activeBorder: 'border-rose-400/80 ring-1 ring-rose-400/40',
                      sub: 'Handed over, no reg. date',
                    },
                  ] as const
                ).map((card) => {
                  const isActive = statusFilter === card.key;
                  return (
                    <button
                      key={card.key}
                      type="button"
                      onClick={() =>
                        setStatusFilter((prev) => (prev === card.key ? 'ALL' : card.key))
                      }
                      className={`text-left bg-[#0D1524] border rounded-xl px-4 py-3 transition-colors cursor-pointer ${
                        isActive
                          ? card.activeBorder
                          : 'border-[#1E2B42] hover:border-[#2E4266]'
                      }`}
                    >
                      <div className="text-xs text-slate-400">{card.label}</div>
                      <div className={`mt-1 text-xl font-semibold font-mono-tabular ${card.tone}`}>
                        {card.value.toLocaleString()}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                        {card.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Workspace Toolbar: Block/Tower Tabs + Search + BHK + Floor Order */}
            <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl p-4 space-y-3">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                {/* Block/Tower Switcher */}
                <div
                  className="flex items-center gap-1 overflow-x-auto pb-1 xl:pb-0"
                  role="tablist"
                  aria-label={`Select ${project.groupTerm.toLowerCase()}`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedBlock === 'ALL'}
                    onClick={() => setSelectedBlock('ALL')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedBlock === 'ALL'
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'bg-[#131F34] text-slate-300 hover:text-white hover:bg-[#1A2A46]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {phaseBlocks.length === 1
                        ? phaseBlocks[0].name
                        : phaseFilter === 'ALL'
                          ? `All ${phaseBlocks.length} ${project.groupPlural}`
                          : `All ${phaseBlocks.length} ${phaseFilter} ${project.groupPlural}`}
                    </span>
                  </button>
                  {phaseBlocks.length > 1 &&
                    phaseBlocks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        role="tab"
                        aria-selected={selectedBlock === b.id}
                        onClick={() => setSelectedBlock(b.id)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono-tabular ${
                          selectedBlock === b.id
                            ? 'bg-amber-400 text-slate-950 font-semibold'
                            : 'bg-[#131F34] text-slate-300 hover:text-white hover:bg-[#1A2A46]'
                        }`}
                      >
                        {project.id === 'skypark' ? b.name : b.id}
                      </button>
                    ))}
                </div>

                {/* Search + Phase + BHK + Sort Controls */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {hasPhases && (
                    <div
                      className="inline-flex items-center gap-1 p-0.5 bg-[#080D17] border border-[#1E2B42] rounded-lg"
                      role="group"
                      aria-label="Filter by phase"
                    >
                      {(['ALL', 'Phase 1', 'Phase 2'] as const).map((phase) => (
                        <button
                          key={phase}
                          type="button"
                          onClick={() => handlePhaseChange(phase)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            phaseFilter === phase
                              ? 'bg-[#1D2B44] text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {phase === 'ALL' ? 'All Phases' : phase}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="relative flex-1 sm:flex-initial sm:w-60">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={searchPlaceholder}
                      aria-label="Search flat number"
                      className="w-full pl-8 pr-8 py-1.5 text-xs bg-[#080D17] border border-[#1E2B42] rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* BHK Segmented Control */}
                  <div
                    className="inline-flex items-center gap-1 p-0.5 bg-[#080D17] border border-[#1E2B42] rounded-lg"
                    role="group"
                    aria-label="Filter by unit type"
                  >
                    {(['ALL', ...project.availableBhkFilters] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setBhkFilter(type)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          bhkFilter === type
                            ? 'bg-[#1D2B44] text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {type === 'ALL' ? 'All BHK' : type}
                      </button>
                    ))}
                  </div>

                  {/* Floor Direction Toggle */}
                  <button
                    type="button"
                    onClick={() =>
                      setSortOrder((prev) =>
                        prev === 'top-down' ? 'bottom-up' : 'top-down'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#080D17] border border-[#1E2B42] hover:border-[#2E4266] text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    title="Toggle floor stacking direction"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      {sortOrder === 'top-down'
                        ? project.floorSortLabels.topDown
                        : project.floorSortLabels.bottomUp}
                    </span>
                  </button>
                </div>
              </div>

              {/* Second Toolbar Row: Unit Type (Sheet) + Status Filters */}
              <div className="pt-2.5 border-t border-[#162033] flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-slate-400 font-medium">Unit Type:</span>
                  <div
                    className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-[#080D17] border border-[#1E2B42] rounded-lg"
                    role="group"
                    aria-label="Filter by sheet unit type"
                  >
                    {(['ALL', 'Builder', 'Landlord', 'AGPA', 'Mortgage'] as const).map((ut) => {
                      const count =
                        ut === 'ALL'
                          ? projectLiveCounts.totalTracked
                          : projectLiveCounts.byUnitType[ut] ?? 0;
                      return (
                        <button
                          key={ut}
                          type="button"
                          onClick={() => setUnitTypeFilter(ut)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono-tabular ${
                            unitTypeFilter === ut
                              ? 'bg-[#1D2B44] text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {ut === 'ALL' ? `All (${count})` : `${ut} (${count})`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-slate-400 font-medium">Status:</span>
                  <div
                    className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-[#080D17] border border-[#1E2B42] rounded-lg"
                    role="group"
                    aria-label="Filter by lifecycle status"
                  >
                    {(
                      [
                        { key: 'ALL', label: 'All' },
                        { key: 'inprogress', label: 'Inprogress' },
                        { key: 'registered', label: 'Registered' },
                        { key: 'handover', label: 'Handover' },
                        { key: 'ho_pending', label: 'HO Pending' },
                        { key: 'ho_without_reg', label: 'HO w/o Reg.' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setStatusFilter(opt.key)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          statusFilter === opt.key
                            ? 'bg-amber-400 text-slate-950 font-semibold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {(statusFilter !== 'ALL' || unitTypeFilter !== 'ALL' || bhkFilter !== 'ALL' || searchQuery) && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-xs text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Matrix Content */}
            {matchingBlocksAndCount.matchedBlocks.length === 0 ? (
              <div className="bg-[#0D1524] border border-[#1E2B42] rounded-xl p-10 text-center space-y-3">
                <p className="text-base font-medium text-white">
                  No flats match your current filter
                </p>
                <p className="text-sm text-slate-400">
                  {project.id === 'prithvi'
                    ? 'Note that Blocks B, J, and K contain 3 BHK units only, with no 2 BHK flats.'
                    : 'Try clearing your flat search or switching the BHK filter.'}
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div
                className={
                  selectedBlock === 'ALL'
                    ? 'grid grid-cols-1 xl:grid-cols-2 gap-6'
                    : 'grid grid-cols-1 gap-6'
                }
              >
                {matchingBlocksAndCount.matchedBlocks.map((block) => (
                  <BlockCard
                    key={`${project.id}-${block.id}`}
                    project={project}
                    block={block}
                    sortOrder={sortOrder}
                    bhkFilter={bhkFilter}
                    statusFilter={statusFilter}
                    unitTypeFilter={unitTypeFilter}
                    searchQuery={searchQuery}
                    selectedFlatId={selectedFlat?.id ?? null}
                    annotations={annotations}
                    liveFlatMap={liveFlatMap}
                    isFocusedView={selectedBlock !== 'ALL'}
                    onSelectFlat={(flat, liveInfo) => {
                      if (liveInfo) {
                        setSelectedFlat(null);
                        setDetailUnitRow(liveInfo.row);
                      } else {
                        setDetailUnitRow(null);
                        setSelectedFlat(flat);
                      }
                    }}
                    onFocusBlock={
                      selectedBlock === 'ALL'
                        ? (id) => {
                            setSelectedBlock(id);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }
                        : undefined
                    }
                    onOpenBlockDetails={(title, subtitle, rows) =>
                      setBlockDrillDown({ title, subtitle, rows })
                    }
                  />
                ))}
              </div>
            )}
          </>
        )}

      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-[#141E30] mt-12">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-end gap-4 text-xs text-slate-500">
          <span>Click any highlighted unit or block status chip for complete Overview details</span>
        </div>
      </footer>
        </div>
      </div>

      {/* Unit Inspector Drawer (fallback for units not yet in Google Sheet) */}
      <UnitInspectorDrawer
        project={project}
        flat={selectedFlat}
        annotation={selectedFlat ? annotations[`${projectId}:${selectedFlat.id}`] : undefined}
        onClose={() => setSelectedFlat(null)}
        onUpdateAnnotation={handleUpdateAnnotation}
      />

      {/* Overview-style Complete Unit Detail Modal (opened when clicking any tracked flat tile) */}
      {detailUnitRow && (
        <UnitDetailModal
          row={detailUnitRow}
          onBack={() => setDetailUnitRow(null)}
          onClose={() => setDetailUnitRow(null)}
        />
      )}

      {/* Overview-style Block Unit List Modal (opened when clicking Block Details or status count chips) */}
      {blockDrillDown && (
        <DrillDownModal
          title={blockDrillDown.title}
          subtitle={blockDrillDown.subtitle}
          rows={blockDrillDown.rows}
          onClose={() => setBlockDrillDown(null)}
        />
      )}

      {/* Off-screen desktop-width stage used only during Entire Dashboard PDF export */}
      {pdfStageTab && (
        <div
          aria-hidden="true"
          className="fixed top-0 -left-[12000px] w-[1440px] pointer-events-none z-[-1] bg-[#080D17] text-slate-100"
        >
          <div ref={pdfStageRef} className="w-[1440px] bg-[#080D17] text-slate-100 px-6 py-5 space-y-4">
            {pdfStageTab === 'overview' && <OverviewPage data={overviewData} />}
            {pdfStageTab === 'inprogress' && <InprogressPage data={overviewData} />}
            {pdfStageTab === 'registration' && <RegistrationPage data={overviewData} />}
            {pdfStageTab === 'handovers' && <HandoversPage data={overviewData} />}
            {pdfStageTab === 'readiness' && <UnitReadinessPage data={overviewData} />}
            {pdfStageTab === 'matrix' && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-2xl font-semibold text-white tracking-tight">
                    {project.name} — {project.groupPlural} Floor Matrix
                  </h1>
                  <div className="mt-1 text-sm text-slate-400 tabular-nums">
                    {project.location} · Telangana RERA {project.reraId} · {project.groupRangeLabel} · {project.levelsLabel}
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-3">
                  {[
                    { label: 'Inprogress', value: projectLiveCounts.inprogress, tone: 'text-amber-300', sub: 'Active under approvals' },
                    { label: 'Registered', value: projectLiveCounts.registered, tone: 'text-blue-300', sub: 'HO Done + HO Pending' },
                    { label: 'Handover Done', value: projectLiveCounts.handover, tone: 'text-emerald-300', sub: 'Registered & handed over' },
                    { label: 'Handover Pending', value: projectLiveCounts.hoPending, tone: 'text-sky-300', sub: 'Awaiting handover' },
                    { label: 'HO w/o Reg.', value: projectLiveCounts.hoWithoutReg, tone: 'text-rose-300', sub: 'Handed over, no reg. date' },
                  ].map((card) => (
                    <div key={card.label} className="bg-[#0D1524] border border-[#1E2B42] rounded-xl px-4 py-3">
                      <div className="text-xs text-slate-400">{card.label}</div>
                      <div className={`mt-1 text-xl font-semibold font-mono-tabular ${card.tone}`}>
                        {card.value.toLocaleString()}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400 truncate">{card.sub}</div>
                    </div>
                  ))}
                </div>
                <div
                  className={
                    selectedBlock === 'ALL'
                      ? 'grid grid-cols-2 gap-6'
                      : 'grid grid-cols-1 gap-6'
                  }
                >
                  {matchingBlocksAndCount.matchedBlocks.map((block) => (
                    <BlockCard
                      key={`pdf-${project.id}-${block.id}`}
                      project={project}
                      block={block}
                      sortOrder={sortOrder}
                      bhkFilter={bhkFilter}
                      statusFilter={statusFilter}
                      unitTypeFilter={unitTypeFilter}
                      searchQuery={searchQuery}
                      selectedFlatId={null}
                      annotations={annotations}
                      liveFlatMap={liveFlatMap}
                      isFocusedView={selectedBlock !== 'ALL'}
                      onSelectFlat={() => {}}
                      onOpenBlockDetails={() => {}}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Non-blocking PDF export status / error toast */}
      {(pdfExporting || pdfError) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl bg-[#0D1524] border border-[#243452] shadow-2xl px-4 py-2.5 text-xs text-slate-100"
        >
          {pdfExporting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" aria-hidden="true" />
              <span className="font-medium">{pdfProgress || 'Preparing PDF…'}</span>
            </>
          ) : (
            <>
              <span className="text-rose-400 font-medium">{pdfError}</span>
              <button
                type="button"
                onClick={() => setPdfError(null)}
                aria-label="Dismiss message"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
