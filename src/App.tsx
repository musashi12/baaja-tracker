import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Search,
  ArrowUpRight,
  RotateCcw,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  IMPACT_META,
  STATUTES,
  type CategoryId,
  type DashboardPayload,
  type EnrichedProject,
  type ImpactType,
} from '../shared/baajaCatalog';
import {
  aggregateEconomics,
  formatBillionsRange,
  formatJobsRange,
  getProjectEconomics,
} from '../shared/baajaEconomics';
import { STATE_CODE_TO_NAME } from './data/usStates';
import { EIA_BASELINE_STATE_RATES } from './data/eiaBaselineRates';
import { API_BASE, fetchDashboard, getFallbackDashboard, triggerSync } from './lib/api';
import { MOTION } from './lib/motion';
import { readUrlState, writeUrlState, type AppUrlState } from './lib/urlState';
import { USProjectMap, type MapLayerMode } from './components/USProjectMap';
import { ProjectDetailDrawer } from './components/ProjectDetailDrawer';
import { StateSummaryPanel } from './components/StateSummaryPanel';
import { ExportMenu } from './components/ExportMenu';
import { AiChatDrawer } from './components/AiChatDrawer';

const PermitEstimatorView = lazy(() =>
  import('./components/PermitEstimatorView').then((m) => ({
    default: m.PermitEstimatorView,
  }))
);
const StatutesView = lazy(() =>
  import('./components/StatutesView').then((m) => ({
    default: m.StatutesView,
  }))
);
const FederalFeedView = lazy(() =>
  import('./components/FederalFeedView').then((m) => ({
    default: m.FederalFeedView,
  }))
);
const RolloutTimelineView = lazy(() =>
  import('./components/RolloutTimelineView').then((m) => ({
    default: m.RolloutTimelineView,
  }))
);
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({
    default: m.CommandPalette,
  }))
);
const SourcesModal = lazy(() =>
  import('./components/SourcesModal').then((m) => ({
    default: m.SourcesModal,
  }))
);
import {
  AnimatedNumber,
  HoverExplain,
  Kbd,
  StatusDot,
  StatuteHoverPill,
  ToastStack,
  useToasts,
} from './components/ui/Primitives';

type TabId = AppUrlState['tab'];
type SortColumn = 'name' | 'states' | 'sector' | 'impact' | 'value' | 'filing';
type SortDir = 'asc' | 'desc';

function formatRelativeSync(iso: string | null): string {
  if (!iso) return 'Static snapshot';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'Synced just now';
  if (mins < 60) return `Synced ${mins}m ago`;
  const hrs = Math.round(mins / 60);
  return `Synced ${hrs}h ago`;
}

export default function App() {
  const initialUrl = useMemo(() => readUrlState(), []);
  const [data, setData] = useState<DashboardPayload>(() => getFallbackDashboard());
  const [activeTab, setActiveTab] = useState<TabId>(initialUrl.tab);
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>(
    initialUrl.category
  );
  const [selectedImpact, setSelectedImpact] = useState<ImpactType | 'all'>(
    initialUrl.impact
  );
  const [selectedState, setSelectedState] = useState<string | null>(
    initialUrl.state
  );
  const [searchQuery, setSearchQuery] = useState(initialUrl.q);
  const [mapLayer, setMapLayer] = useState<MapLayerMode>(initialUrl.layer);
  const [sortCol, setSortCol] = useState<SortColumn | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    initialUrl.project
  );
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [pendingAiQuestion, setPendingAiQuestion] = useState<string | null>(null);

  const { toasts, pushToast } = useToasts();
  const today = useMemo(() => new Date(), []);

  // Keep shareable URL query params in sync with active view, filters, map layer, and project drawer
  useEffect(() => {
    writeUrlState({
      tab: activeTab,
      category: selectedCategory,
      impact: selectedImpact,
      state: selectedState,
      q: searchQuery,
      project: selectedProjectId,
      layer: mapLayer,
    });
  }, [
    activeTab,
    selectedCategory,
    selectedImpact,
    selectedState,
    searchQuery,
    selectedProjectId,
    mapLayer,
  ]);

  // Restore state on browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const next = readUrlState();
      setActiveTab(next.tab);
      setSelectedCategory(next.category);
      setSelectedImpact(next.impact);
      setSelectedState(next.state);
      setSearchQuery(next.q);
      setSelectedProjectId(next.project);
      setMapLayer(next.layer);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let active = true;
    fetchDashboard()
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch(() => {
        // Fallback catalog remains rendered cleanly if API is unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  // Global keyboard shortcuts: ⌘K Command Palette, ⌘J AI Analyst
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setChatOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSyncNow = async () => {
    setData((prev) => ({ ...prev, sync: { ...prev.sync, isSyncing: true } }));
    try {
      await triggerSync();
      const fresh = await fetchDashboard();
      setData(fresh);
      pushToast({
        title: 'Federal Register synced',
        detail: `${fresh.feed.length} notices`,
        tone: 'success',
      });
    } catch {
      setData((prev) => ({ ...prev, sync: { ...prev.sync, isSyncing: false } }));
      pushToast({ title: 'Sync unavailable right now' });
    }
  };

  const selectedProject = useMemo(
    () => data.projects.find((p) => p.id === selectedProjectId) ?? null,
    [data.projects, selectedProjectId]
  );

  const stateCount = useMemo(() => {
    const s = new Set<string>();
    for (const p of data.projects) {
      for (const code of p.states) s.add(code);
    }
    return s.size;
  }, [data.projects]);

  const daysToNextDeadline = useMemo(() => {
    const target = new Date('2027-01-15T12:00:00Z');
    const now = new Date(
      Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0)
    );
    return Math.max(0, Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  }, [today]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = data.projects.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (selectedImpact !== 'all' && p.impactType !== selectedImpact) return false;
      if (selectedState && !p.states.includes(selectedState)) return false;
      if (q) {
        const hay = [
          p.name,
          p.sponsor,
          p.subSector,
          p.locationLabel,
          p.leadAgency,
          p.impactSummary,
          p.docketOrId ?? '',
          ...p.states,
          ...p.states.map((c) => STATE_CODE_TO_NAME[c] ?? ''),
          ...p.statutes.map((id) => STATUTES[id]?.citation ?? ''),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!sortCol) return list;

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortCol) {
        case 'name':
          return a.name.localeCompare(b.name) * dir;
        case 'states':
          return a.states.join(',').localeCompare(b.states.join(',')) * dir;
        case 'sector':
          return a.subSector.localeCompare(b.subSector) * dir;
        case 'impact':
          return IMPACT_META[a.impactType].shortLabel.localeCompare(
            IMPACT_META[b.impactType].shortLabel
          ) * dir;
        case 'value': {
          const ea = getProjectEconomics(a);
          const eb = getProjectEconomics(b);
          const va = (ea.capexLowB + ea.capexHighB) / 2;
          const vb = (eb.capexLowB + eb.capexHighB) / 2;
          return (va - vb) * dir;
        }
        case 'filing': {
          const da = a.liveFilings[0]?.publicationDate ?? '';
          const db = b.liveFilings[0]?.publicationDate ?? '';
          if (da !== db) return da.localeCompare(db) * dir;
          return a.leadAgency.localeCompare(b.leadAgency) * dir;
        }
      }
    });
  }, [data.projects, selectedCategory, selectedImpact, selectedState, searchQuery, sortCol, sortDir]);

  const toggleSort = (col: SortColumn) => {
    if (sortCol !== col) {
      setSortCol(col);
      setSortDir(col === 'filing' || col === 'value' ? 'desc' : 'asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortCol(null);
      setSortDir('asc');
    }
  };

  const hasFilters =
    selectedCategory !== 'all' ||
    selectedImpact !== 'all' ||
    selectedState !== null ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedImpact('all');
    setSelectedState(null);
    setSearchQuery('');
  };

  const handleOpenProject = (project: EnrichedProject) => {
    setSelectedProjectId(project.id);
  };

  const handleSelectStatuteProjects = (statuteCitation: string) => {
    setSelectedCategory('all');
    setSelectedImpact('all');
    setSelectedState(null);
    setSearchQuery(statuteCitation);
    setActiveTab('projects');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAskAi = (question: string) => {
    setSelectedProjectId(null);
    setChatOpen(true);
    if (question.trim()) {
      setPendingAiQuestion(question.trim());
    }
  };

  const selectedStateProjects = useMemo(() => {
    if (!selectedState) return [];
    return data.projects.filter((p) => p.states.includes(selectedState));
  }, [data.projects, selectedState]);

  const portfolioEconomics = useMemo(
    () => aggregateEconomics(data.projects),
    [data.projects]
  );

  const capexByCategory = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const subset = data.projects.filter((p) => p.category === cat.id);
      const rollup = aggregateEconomics(subset);
      return {
        label: cat.label,
        count: subset.length,
        range: formatBillionsRange(rollup.capexLowB, rollup.capexHighB),
        mid: (rollup.capexLowB + rollup.capexHighB) / 2,
      };
    })
      .filter((c) => c.count > 0)
      .sort((a, b) => b.mid - a.mid);
  }, [data.projects]);

  const filteredEconomics = useMemo(
    () => aggregateEconomics(filteredProjects),
    [filteredProjects]
  );

  const syncDotStatus = data.sync.isSyncing
    ? 'syncing'
    : data.sync.lastSyncedAt
    ? 'live'
    : 'fallback';

  const renderSortIcon = (col: SortColumn) => {
    if (sortCol !== col) {
      return <ArrowUpDown className="w-3 h-3 opacity-35 group-hover/th:opacity-75 transition-opacity" />;
    }
    return sortDir === 'asc' ? (
      <ChevronUp className="w-3.5 h-3.5 text-[#0F766E]" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-[#0F766E]" />
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-white text-[#111315]">
        {/* Slim Editorial Navigation Bar (Responsive 2-row on mobile, 1-row on desktop) */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#EFECE6]">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 h-12 md:h-14 flex items-center justify-between gap-4">
            {/* Brand */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('projects');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2 font-serif-editorial text-lg font-semibold tracking-tight text-[#111315] cursor-pointer shrink-0"
            >
              <span>BAAJA Tracker</span>
              <span className="hidden lg:inline-block font-mono-tabular text-[10.5px] font-normal text-[#8A8E94] px-1.5 py-0.5 rounded bg-[#F6F5F1] border border-[#EAE8E2]">
                P.L. 119-155
              </span>
            </button>

            {/* Desktop Gliding Underline Tabs */}
            <nav
              className="hidden md:flex items-center gap-6 h-full"
              aria-label="Views"
            >
              {[
                { id: 'projects' as const, label: 'Projects' },
                { id: 'estimator' as const, label: 'Estimator' },
                { id: 'statutes' as const, label: 'Statutes' },
                {
                  id: 'feed' as const,
                  label: 'Federal Feed',
                  count: data.feed.length > 0 ? data.feed.length : undefined,
                },
                { id: 'timeline' as const, label: 'Timeline' },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`relative h-full inline-flex items-center gap-1.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'text-[#111315]'
                        : 'text-[#666A70] hover:text-[#111315]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <AnimatedNumber
                        value={tab.count}
                        className="text-[11px] text-[#8A8E94]"
                      />
                    )}
                    {active && (
                      <motion.span
                        layoutId="header-tab-underline"
                        transition={MOTION.morph}
                        className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#111315] rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right Controls: ⌘K Trigger & Live Sync Status */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F8F8F6] border border-[#EAE8E2] hover:border-[#D4D1C9] hover:bg-white text-xs text-[#666A70] hover:text-[#111315] transition-colors cursor-pointer"
                aria-label="Open command palette"
              >
                <Search className="w-3.5 h-3.5 text-[#8A8E94]" />
                <span className="hidden lg:inline text-[11.5px]">Search or ask…</span>
                <Kbd className="hidden sm:inline-flex">⌘K</Kbd>
              </button>

              <button
                type="button"
                onClick={() => setSourcesOpen(true)}
                className="inline-flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-[#666A70] hover:text-[#111315] hover:bg-[#F8F8F6] transition-colors cursor-pointer"
              >
                <StatusDot status={syncDotStatus} />
                <span className="hidden lg:inline">
                  {data.sync.isSyncing
                    ? 'Syncing…'
                    : formatRelativeSync(data.sync.lastSyncedAt)}
                </span>
                <span className="lg:hidden">Sources</span>
              </button>
            </div>
          </div>

          {/* Mobile Scrollable Tab Rail */}
          <nav
            className="md:hidden border-t border-[#F3F1EC] overflow-x-auto no-scrollbar"
            aria-label="Mobile views"
          >
            <div className="px-4 h-10 flex items-center gap-5 min-w-max">
              {[
                { id: 'projects' as const, label: 'Projects' },
                { id: 'estimator' as const, label: 'Estimator' },
                { id: 'statutes' as const, label: 'Statutes' },
                {
                  id: 'feed' as const,
                  label: 'Federal Feed',
                  count: data.feed.length > 0 ? data.feed.length : undefined,
                },
                { id: 'timeline' as const, label: 'Timeline' },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`relative h-full inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'text-[#111315]'
                        : 'text-[#666A70] hover:text-[#111315]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span className="font-mono-tabular text-[10.5px] text-[#8A8E94]">
                        {tab.count}
                      </span>
                    )}
                    {active && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#111315] rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 pt-7 pb-20 space-y-7">
          {/* Editorial Hero + Borderless Metrics */}
          {activeTab === 'projects' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1">
                  <h1 className="font-serif-editorial text-3xl sm:text-[36px] font-medium tracking-tight text-[#111315] leading-[1.12]">
                    U.S. Projects Under BAAJA
                  </h1>
                  <p className="text-xs sm:text-[13px] text-[#666A70]">
                    Tracking permitting reform, grid siting, and live Federal Register
                    filings under Public Law 119-155.
                  </p>
                </div>
              </div>

              {/* 4 Borderless Inline Metrics with Rolling Numerals */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-4 border-t border-[#EFECE6]">
                <div>
                  <div className="text-2xl font-semibold text-[#111315] tracking-tight">
                    <AnimatedNumber value={data.projects.length} />
                  </div>
                  <div className="text-xs text-[#666A70] mt-0.5">
                    Tracked projects · {stateCount} states
                  </div>
                </div>
                <div className="sm:border-l sm:border-[#EFECE6] sm:pl-6">
                  <div className="font-mono-tabular text-2xl font-semibold text-[#111315] tracking-tight">
                    <HoverExplain
                      side="bottom"
                      align="left"
                      widthClass="w-80"
                      content={
                        <div className="space-y-2.5 text-[11.5px] leading-relaxed">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-semibold text-[#111315]">
                              Tracked Portfolio CapEx
                            </span>
                            <span className="font-mono-tabular text-[10.5px] text-[#0F766E]">
                              {portfolioEconomics.reportedCount}/
                              {portfolioEconomics.totalCount} reported
                            </span>
                          </div>
                          <p className="text-[#575B61]">
                            Sum of publicly disclosed project costs (sponsor, DOE, FERC,
                            FAST-41, DOT) plus NREL ATB / LBNL sector benchmarks for the{' '}
                            {portfolioEconomics.benchmarkCount} undisclosed projects.
                          </p>
                          <div className="pt-2 border-t border-[#EFECE6] space-y-1">
                            {capexByCategory.map((row) => (
                              <div
                                key={row.label}
                                className="flex items-center justify-between text-[11px]"
                              >
                                <span className="text-[#575B61]">
                                  {row.label}{' '}
                                  <span className="text-[#8A8E94]">({row.count})</span>
                                </span>
                                <span className="font-mono-tabular font-medium text-[#111315]">
                                  {row.range}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="pt-2 border-t border-[#EFECE6] flex items-center justify-between text-[11px] text-[#666A70]">
                            <span>Est. construction jobs</span>
                            <span className="font-mono-tabular font-medium text-[#111315]">
                              {formatJobsRange(
                                portfolioEconomics.constructionJobsLow,
                                portfolioEconomics.constructionJobsHigh
                              )}{' '}
                              job-yrs
                            </span>
                          </div>
                        </div>
                      }
                    >
                      {formatBillionsRange(
                        portfolioEconomics.capexLowB,
                        portfolioEconomics.capexHighB
                      )}
                    </HoverExplain>
                  </div>
                  <div className="text-xs text-[#666A70] mt-0.5">
                    Tracked CapEx ({portfolioEconomics.reportedCount}/
                    {portfolioEconomics.totalCount} reported)
                  </div>
                </div>
                <div className="sm:border-l sm:border-[#EFECE6] sm:pl-6">
                  <div className="font-mono-tabular text-2xl font-semibold text-[#0F766E] tracking-tight">
                    <HoverExplain
                      side="bottom"
                      align="center"
                      widthClass="w-84"
                      content={
                        <div className="space-y-2.5 text-[11.5px] leading-relaxed">
                          <div className="font-semibold text-[#111315]">
                            How Est. BAAJA Value Is Calculated
                          </div>
                          <p className="text-[#575B61]">
                            Conservative two-layer estimate of economic value attributable to
                            P.L. 119-155—separate from total project CapEx:
                          </p>
                          <div className="pt-2 border-t border-[#EFECE6] space-y-2">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-[#111315] font-medium">
                                Permitting &amp; Title IV unlock
                              </span>
                              <span className="font-mono-tabular font-semibold text-[#0F766E]">
                                {formatBillionsRange(
                                  portfolioEconomics.permittingUnlockLowB,
                                  portfolioEconomics.permittingUnlockHighB
                                )}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#666A70] -mt-1">
                              1.0–2.5 yrs saved × 5–7%/yr carrying cost (OMB Circular A-94)
                              for accelerated reviews; 3–6% vacatur stay-avoidance for Title
                              IV protected permits.
                            </p>

                            <div className="flex items-baseline justify-between gap-2 pt-1">
                              <span className="text-[#111315] font-medium">
                                §2107 ratepayer cost shielded
                              </span>
                              <span className="font-mono-tabular font-semibold text-[#B45309]">
                                {formatBillionsRange(
                                  portfolioEconomics.ratepayerShieldLowB,
                                  portfolioEconomics.ratepayerShieldHighB
                                )}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#666A70] -mt-1">
                              Large (&gt;20 MW) AI load MW × $150k–$350k/MW of grid upgrade
                              costs kept off residential bills.
                            </p>
                          </div>
                          <div className="pt-2 border-t border-[#EFECE6] text-[10.5px] text-[#8A8E94]">
                            2026 baseline benchmarks are assigned $0 incremental unlock.
                          </div>
                        </div>
                      }
                    >
                      {formatBillionsRange(
                        portfolioEconomics.baajaValueLowB,
                        portfolioEconomics.baajaValueHighB
                      )}
                    </HoverExplain>
                  </div>
                  <div className="text-xs text-[#666A70] mt-0.5">
                    Est. BAAJA value · 150d cap
                  </div>
                </div>
                <div className="sm:border-l sm:border-[#EFECE6] sm:pl-6">
                  <div className="font-mono-tabular text-2xl font-semibold text-[#111315] tracking-tight">
                    Jan 15, 2027
                  </div>
                  <div className="text-xs text-[#666A70] mt-0.5">
                    Next FERC deadline (
                    <AnimatedNumber value={daysToNextDeadline} />
                    d)
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* PROJECTS TAB */}
          {activeTab === 'projects' && (
            <div className="space-y-8">
              {/* Gliding Category Filter Strip + Search */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F8F8F6] border border-[#ECEAE4]">
                  {[
                    { id: 'all' as const, label: 'All' },
                    ...CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
                  ].map((item) => {
                    const active = selectedCategory === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setSelectedCategory(
                            active && item.id !== 'all' ? 'all' : item.id
                          )
                        }
                        className={`relative px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'text-white'
                            : 'text-[#575B61] hover:text-[#111315]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="category-filter-pill"
                            transition={MOTION.morph}
                            className="absolute inset-0 rounded-lg bg-[#111315] shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-60">
                    <Search className="w-3.5 h-3.5 text-[#8A8E94] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter projects, states, §2107…"
                      className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#F8F8F6] border border-[#E8E6DF] rounded-xl text-[#111315] placeholder:text-[#8A8E94] focus:border-[#111315] focus:bg-white transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear filter text"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[#8A8E94] hover:text-[#111315] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <AnimatePresence>
                    {hasFilters && (
                      <motion.button
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.92 }}
                        transition={MOTION.snappy}
                        onClick={resetFilters}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#575B61] hover:text-[#111315] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Full-Width Interactive U.S. Map */}
              <USProjectMap
                projects={filteredProjects}
                selectedProjectId={selectedProjectId}
                selectedState={selectedState}
                selectedImpact={selectedImpact}
                onSelectProject={handleOpenProject}
                onSelectState={setSelectedState}
                onSelectImpact={setSelectedImpact}
                stateRates={data.stateRates}
                mapLayer={mapLayer}
                onChangeMapLayer={setMapLayer}
              />

              {/* Contextual State Summary Strip */}
              <AnimatePresence>
                {selectedState && (
                  <StateSummaryPanel
                    key={selectedState}
                    stateCode={selectedState}
                    stateName={STATE_CODE_TO_NAME[selectedState] ?? selectedState}
                    projects={selectedStateProjects}
                    stateRate={
                      data.stateRates?.[selectedState] ??
                      EIA_BASELINE_STATE_RATES[selectedState] ??
                      null
                    }
                    onClearState={() => setSelectedState(null)}
                    onSelectProject={handleOpenProject}
                    onAskAiAboutState={(name) =>
                      handleAskAi(
                        `Summarize all tracked BAAJA projects in ${name}, how the law impacts them, and any recent Federal Register filings.`
                      )
                    }
                    onExportCsv={() =>
                      pushToast({
                        title: `Exported ${selectedState} CSV`,
                        detail: `${selectedStateProjects.length} projects`,
                        tone: 'success',
                      })
                    }
                    onNotify={(title, detail) =>
                      pushToast({ title, detail, tone: 'success' })
                    }
                    apiBase={API_BASE}
                  />
                )}
              </AnimatePresence>

              {/* Sortable Editorial Project Table */}
              <section className="pt-2 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <h2 className="font-serif-editorial text-xl font-medium text-[#111315]">
                      Tracked Projects
                    </h2>
                    <span className="font-mono-tabular text-xs text-[#8A8E94]">
                      <AnimatedNumber value={filteredProjects.length} /> of{' '}
                      {data.projects.length}
                    </span>
                    {filteredProjects.length > 0 && (
                      <span className="font-mono-tabular text-xs text-[#666A70]">
                        ·{' '}
                        {formatBillionsRange(
                          filteredEconomics.capexLowB,
                          filteredEconomics.capexHighB
                        )}{' '}
                        CapEx
                      </span>
                    )}
                  </div>
                  <ExportMenu
                    apiBase={API_BASE}
                    stateFilter={selectedState}
                    categoryFilter={selectedCategory}
                    impactFilter={selectedImpact}
                    onExported={(kind) =>
                      pushToast({
                        title: `Downloaded ${kind}`,
                        detail: `${filteredProjects.length} projects`,
                        tone: 'success',
                      })
                    }
                  />
                </div>

                {filteredProjects.length === 0 ? (
                  <div className="py-16 text-center border-t border-b border-[#EFECE6] space-y-2.5">
                    <p className="font-serif-editorial text-lg text-[#111315]">
                      No tracked projects match these filters.
                    </p>
                    <p className="text-xs text-[#666A70]">
                      Try clearing your active sector, state, or search filters.
                    </p>
                    <button
                      onClick={resetFilters}
                      className="inline-flex items-center gap-1.5 mt-1 px-3 py-1.5 rounded-lg bg-[#111315] text-white text-xs font-medium hover:bg-[#23272B] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Clear all filters
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto lg:overflow-visible border-t border-[#EFECE6]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#EFECE6] text-[11px] font-medium text-[#8A8E94]">
                          <th className="py-3 pr-4 font-medium">
                            <button
                              type="button"
                              onClick={() => toggleSort('name')}
                              className="group/th inline-flex items-center gap-1 hover:text-[#111315] transition-colors cursor-pointer"
                            >
                              <span>Project</span>
                              {renderSortIcon('name')}
                            </button>
                          </th>
                          <th className="py-3 px-3 font-medium">
                            <button
                              type="button"
                              onClick={() => toggleSort('states')}
                              className="group/th inline-flex items-center gap-1 hover:text-[#111315] transition-colors cursor-pointer"
                            >
                              <span>States</span>
                              {renderSortIcon('states')}
                            </button>
                          </th>
                          <th className="py-3 px-3 font-medium hidden md:table-cell">
                            <button
                              type="button"
                              onClick={() => toggleSort('sector')}
                              className="group/th inline-flex items-center gap-1 hover:text-[#111315] transition-colors cursor-pointer"
                            >
                              <span>Sector</span>
                              {renderSortIcon('sector')}
                            </button>
                          </th>
                          <th className="py-3 px-3 font-medium">
                            <button
                              type="button"
                              onClick={() => toggleSort('impact')}
                              className="group/th inline-flex items-center gap-1 hover:text-[#111315] transition-colors cursor-pointer"
                            >
                              <span>BAAJA Effect</span>
                              {renderSortIcon('impact')}
                            </button>
                          </th>
                          <th className="py-3 px-3 font-medium text-right hidden lg:table-cell">
                            <button
                              type="button"
                              onClick={() => toggleSort('value')}
                              className="group/th inline-flex items-center gap-1 ml-auto hover:text-[#111315] transition-colors cursor-pointer"
                            >
                              <span>Est. CapEx / Value</span>
                              {renderSortIcon('value')}
                            </button>
                          </th>
                          <th className="py-3 pl-3 font-medium text-right hidden sm:table-cell">
                            <button
                              type="button"
                              onClick={() => toggleSort('filing')}
                              className="group/th inline-flex items-center gap-1 ml-auto hover:text-[#111315] transition-colors cursor-pointer"
                            >
                              <span>Latest Filing / Agency</span>
                              {renderSortIcon('filing')}
                            </button>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1EFEA] text-xs">
                        {filteredProjects.map((project) => {
                          const impact = IMPACT_META[project.impactType];
                          const latestFiling = project.liveFilings[0];
                          const econ = getProjectEconomics(project);

                          return (
                            <tr
                              key={project.id}
                              onClick={() => handleOpenProject(project)}
                              className="group hover:bg-[#FAFAF8] transition-colors cursor-pointer"
                            >
                              <td className="py-4 pr-4 align-top">
                                <div className="font-medium text-sm text-[#111315] group-hover:text-[#0F766E] transition-colors flex items-center gap-1">
                                  <span>{project.name}</span>
                                  <ArrowUpRight className="w-3.5 h-3.5 opacity-0 -translate-x-0.5 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0" />
                                </div>
                                <div className="text-xs text-[#666A70] mt-0.5">
                                  {project.sponsor} · {project.scale}
                                </div>
                                {project.statutes.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1 mt-2">
                                    {project.statutes.slice(0, 2).map((stId) => (
                                      <StatuteHoverPill
                                        key={stId}
                                        statuteId={stId}
                                        onSelectStatute={handleSelectStatuteProjects}
                                      />
                                    ))}
                                  </div>
                                )}
                              </td>

                              <td className="py-4 px-3 align-top font-mono-tabular text-xs text-[#575B61] whitespace-nowrap">
                                {project.states.join(', ')}
                              </td>

                              <td className="py-4 px-3 align-top text-[#666A70] whitespace-nowrap hidden md:table-cell">
                                {project.subSector}
                              </td>

                              <td className="py-4 px-3 align-top max-w-sm">
                                <div className="inline-flex items-center gap-1.5 font-medium text-[#111315]">
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: impact.color }}
                                  />
                                  {impact.shortLabel}
                                </div>
                                <p className="text-xs text-[#666A70] mt-0.5 leading-relaxed">
                                  {project.impactSummary}
                                </p>
                              </td>

                              <td className="py-4 px-3 align-top text-right whitespace-nowrap hidden lg:table-cell">
                                <HoverExplain
                                  side="top"
                                  align="right"
                                  widthClass="w-80"
                                  content={
                                    <div className="space-y-2 text-[11px] leading-relaxed">
                                      <div className="flex items-baseline justify-between gap-2">
                                        <span className="font-semibold text-[#111315]">
                                          {project.name}
                                        </span>
                                        <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-[#F5F4F0] text-[#575B61] shrink-0">
                                          {econ.capexBasis === 'reported'
                                            ? 'Reported'
                                            : 'Benchmarked'}
                                        </span>
                                      </div>
                                      <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-[#EFECE6]">
                                        <div>
                                          <div className="text-[10px] text-[#8A8E94]">
                                            Project CapEx
                                          </div>
                                          <div className="font-mono-tabular font-semibold text-[#111315]">
                                            {formatBillionsRange(
                                              econ.capexLowB,
                                              econ.capexHighB
                                            )}
                                          </div>
                                        </div>
                                        <div>
                                          <div className="text-[10px] text-[#8A8E94]">
                                            {econ.baajaValueLabel}
                                          </div>
                                          <div className="font-mono-tabular font-semibold text-[#0F766E]">
                                            {formatBillionsRange(
                                              econ.baajaValueLowB,
                                              econ.baajaValueHighB
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="text-[#575B61]">
                                        <span className="font-medium text-[#111315]">
                                          Source:{' '}
                                        </span>
                                        {econ.capexSource}
                                      </div>
                                      <p className="text-[#575B61] pt-1.5 border-t border-[#EFECE6]">
                                        {econ.methodologyNote}
                                      </p>
                                      <div className="text-[10.5px] text-[#8A8E94] font-mono-tabular">
                                        Est. jobs:{' '}
                                        {formatJobsRange(
                                          econ.constructionJobsLow,
                                          econ.constructionJobsHigh
                                        )}{' '}
                                        construction ·{' '}
                                        {formatJobsRange(
                                          econ.permanentJobsLow,
                                          econ.permanentJobsHigh
                                        )}{' '}
                                        O&amp;M
                                      </div>
                                    </div>
                                  }
                                >
                                  <div className="text-right">
                                    <div className="font-mono-tabular text-xs font-medium text-[#111315]">
                                      {formatBillionsRange(econ.capexLowB, econ.capexHighB)}
                                    </div>
                                    <div className="font-mono-tabular text-[11px] text-[#0F766E] mt-0.5">
                                      {econ.baajaValueHighB > 0
                                        ? `+${formatBillionsRange(
                                            econ.baajaValueLowB,
                                            econ.baajaValueHighB
                                          )}`
                                        : 'Baseline'}
                                    </div>
                                  </div>
                                </HoverExplain>
                              </td>

                              <td className="py-4 pl-3 align-top text-right whitespace-nowrap hidden sm:table-cell">
                                {latestFiling ? (
                                  <div>
                                    <div className="font-mono-tabular text-xs font-medium text-[#0F766E]">
                                      {latestFiling.publicationDate}
                                    </div>
                                    <div className="font-mono-tabular text-[11px] text-[#8A8E94] mt-0.5">
                                      FR {latestFiling.documentNumber}
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    <div className="text-xs text-[#575B61]">
                                      {project.leadAgency}
                                    </div>
                                    <div className="text-[11px] text-[#8A8E94] mt-0.5">
                                      {project.registryProgram}
                                    </div>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* SECONDARY VIEWS (CODE-SPLIT) */}
          {activeTab !== 'projects' && (
            <Suspense
              fallback={
                <div className="py-16 text-center text-xs text-[#8A8E94]">
                  Loading view…
                </div>
              }
            >
              {activeTab === 'estimator' && (
                <PermitEstimatorView
                  projects={data.projects}
                  onSelectProject={handleOpenProject}
                  onSelectStatute={handleSelectStatuteProjects}
                  onAskAi={handleAskAi}
                />
              )}

              {activeTab === 'statutes' && (
                <StatutesView
                  projects={data.projects}
                  congressActions={data.congressActions}
                  onSelectStatuteProjects={handleSelectStatuteProjects}
                  onAskAiStatute={(citation, title) =>
                    handleAskAi(
                      `Explain ${citation} (${title}) under BAAJA and which tracked projects it affects most.`
                    )
                  }
                />
              )}

              {activeTab === 'feed' && (
                <FederalFeedView
                  feed={data.feed}
                  projects={data.projects}
                  sync={data.sync}
                  onSyncNow={handleSyncNow}
                  onSelectProject={(proj) => setSelectedProjectId(proj.id)}
                />
              )}

              {activeTab === 'timeline' && (
                <RolloutTimelineView
                  milestones={data.milestones}
                  today={today}
                  feed={data.feed}
                  onNotify={(title, detail) =>
                    pushToast({ title, detail, tone: 'success' })
                  }
                />
              )}
            </Suspense>
          )}
        </main>

        {/* Quiet Editorial Footer */}
        <footer className="border-t border-[#EFECE6]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#8A8E94]">
            <span>Live filings via federalregister.gov · Press ⌘K to search or ask AI</span>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setPaletteOpen(true)}
                className="text-[#575B61] hover:text-[#111315] transition-colors cursor-pointer"
              >
                Quick search
              </button>
              <button
                onClick={() => setSourcesOpen(true)}
                className="text-[#575B61] hover:text-[#111315] transition-colors cursor-pointer"
              >
                Sources
              </button>
            </div>
          </div>
        </footer>

        {/* Global Command Palette (⌘K, Lazy-Loaded) */}
        {paletteOpen && (
          <Suspense fallback={null}>
            <CommandPalette
              open={paletteOpen}
              onClose={() => setPaletteOpen(false)}
              projects={data.projects}
              onSelectProject={handleOpenProject}
              onSelectState={(code) => {
                setActiveTab('projects');
                setSelectedState(code);
              }}
              onSelectStatute={handleSelectStatuteProjects}
              onSwitchTab={(tab) => {
                setActiveTab(tab);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onToggleEiaMap={() => {
                setActiveTab('projects');
                setMapLayer((prev) => (prev === 'projects' ? 'eia-res' : 'projects'));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onAskAi={handleAskAi}
              onSyncNow={handleSyncNow}
              onOpenSources={() => setSourcesOpen(true)}
            />
          </Suspense>
        )}

        {/* AI Data Analyst Drawer (⌘J) */}
        <AiChatDrawer
          open={chatOpen}
          onOpenChange={setChatOpen}
          pendingQuestion={pendingAiQuestion}
          onConsumePendingQuestion={() => setPendingAiQuestion(null)}
          projectCount={data.projects.length}
          onSelectProjectId={setSelectedProjectId}
          onNotify={(title, detail) =>
            pushToast({ title, detail, tone: 'success' })
          }
        />

        {/* Project Slide-Over Drawer */}
        <ProjectDetailDrawer
          project={selectedProject}
          onClose={() => setSelectedProjectId(null)}
          onAskAi={(project) =>
            handleAskAi(
              `Give me a concise brief on ${project.name} (${project.states.join(', ')}), how BAAJA changes its permitting timeline, and any recent filings.`
            )
          }
          onNotify={(title, detail) =>
            pushToast({ title, detail, tone: 'success' })
          }
          apiBase={API_BASE}
        />

        {/* Sources Dialog (Lazy-Loaded) */}
        {sourcesOpen && (
          <Suspense fallback={null}>
            <SourcesModal
              isOpen={sourcesOpen}
              projectCount={data.projects.length}
              stateCount={stateCount}
              sync={data.sync}
              onClose={() => setSourcesOpen(false)}
            />
          </Suspense>
        )}

        {/* Editorial Toast Stack */}
        <ToastStack toasts={toasts} />
      </div>
    </MotionConfig>
  );
}
