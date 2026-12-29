import { useEffect, useMemo, useState } from 'react';
import { Search, ArrowUpRight, RotateCcw } from 'lucide-react';
import {
  CATEGORIES,
  IMPACT_META,
  STATUTES,
  type CategoryId,
  type DashboardPayload,
  type EnrichedProject,
  type ImpactType,
} from '../shared/baajaCatalog';
import { STATE_CODE_TO_NAME } from './data/usStates';
import { API_BASE, fetchDashboard, getFallbackDashboard, triggerSync } from './lib/api';
import { USProjectMap } from './components/USProjectMap';
import { ProjectDetailDrawer } from './components/ProjectDetailDrawer';
import { FederalFeedView } from './components/FederalFeedView';
import { RolloutTimelineView } from './components/RolloutTimelineView';
import { SourcesModal } from './components/SourcesModal';
import { StateSummaryPanel } from './components/StateSummaryPanel';
import { ExportMenu } from './components/ExportMenu';
import { StatutesView } from './components/StatutesView';

type TabId = 'projects' | 'statutes' | 'feed' | 'timeline';

function formatRelativeSync(iso: string | null): string {
  if (!iso) return 'Static snapshot';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'Synced just now';
  if (mins < 60) return `Synced ${mins}m ago`;
  const hrs = Math.round(mins / 60);
  return `Synced ${hrs}h ago`;
}

export default function App() {
  const [data, setData] = useState<DashboardPayload>(() => getFallbackDashboard());
  const [activeTab, setActiveTab] = useState<TabId>('projects');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [selectedImpact, setSelectedImpact] = useState<ImpactType | 'all'>('all');
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);

  const today = useMemo(() => new Date(), []);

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

  const handleSyncNow = async () => {
    setData((prev) => ({ ...prev, sync: { ...prev.sync, isSyncing: true } }));
    try {
      await triggerSync();
      const fresh = await fetchDashboard();
      setData(fresh);
    } catch {
      setData((prev) => ({ ...prev, sync: { ...prev.sync, isSyncing: false } }));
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

  const daysToFercRule = useMemo(() => {
    const target = new Date('2027-03-03T12:00:00Z');
    const now = new Date(
      Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0)
    );
    return Math.max(0, Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  }, [today]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.projects.filter((p) => {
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
  }, [data.projects, selectedCategory, selectedImpact, selectedState, searchQuery]);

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

  const selectedStateProjects = useMemo(() => {
    if (!selectedState) return [];
    return data.projects.filter((p) => p.states.includes(selectedState));
  }, [data.projects, selectedState]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111315]">
      {/* Slim Editorial Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#EFECE6]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-14 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-baseline gap-2.5">
            <span className="font-serif-editorial text-lg font-semibold tracking-tight text-[#111315]">
              BAAJA Tracker
            </span>
            <span className="font-mono-tabular text-[11px] text-[#8A8E94] hidden sm:inline">
              P.L. 119-155
            </span>
          </div>

          {/* Minimal Underline Tabs */}
          <nav className="flex items-center gap-6 h-full" aria-label="Views">
            {[
              { id: 'projects' as const, label: 'Projects' },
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
                  className={`relative h-full inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-[#111315]'
                      : 'text-[#666A70] hover:text-[#111315]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
                      {tab.count}
                    </span>
                  )}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#111315]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Live Sync Indicator & Sources */}
          <button
            onClick={() => setSourcesOpen(true)}
            className="inline-flex items-center gap-2 text-xs text-[#666A70] hover:text-[#111315] transition-colors cursor-pointer"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                data.sync.lastSyncedAt ? 'bg-[#0F766E]' : 'bg-[#D97706]'
              }`}
            />
            <span className="hidden md:inline">
              {formatRelativeSync(data.sync.lastSyncedAt)}
            </span>
            <span className="md:hidden">Sources</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 pt-7 pb-16 space-y-7">
        {/* Clean Editorial Hero + Borderless Metrics */}
        {activeTab === 'projects' && (
          <section className="space-y-5">
            <div className="max-w-2xl space-y-1.5">
              <h1 className="font-serif-editorial text-3xl sm:text-[34px] font-medium tracking-tight text-[#111315] leading-[1.15]">
                How BAAJA is reshaping U.S. infrastructure projects.
              </h1>
              <p className="text-sm text-[#666A70] leading-relaxed">
                Tracking major federal energy, transmission, mining, and AI data center projects
                under the Bipartisan American Affordability &amp; Jobs Act (signed Dec 3, 2026),
                paired with live U.S. Federal Register filings.
              </p>
            </div>

            {/* 4 Borderless Inline Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-4 border-t border-[#EFECE6]">
              <div>
                <div className="font-mono-tabular text-2xl font-semibold text-[#111315]">
                  {data.projects.length}
                </div>
                <div className="text-xs text-[#666A70] mt-0.5">
                  Flagship projects across {stateCount} states
                </div>
              </div>
              <div className="sm:border-l sm:border-[#EFECE6] sm:pl-6">
                <div className="font-mono-tabular text-2xl font-semibold text-[#111315]">
                  {data.queue.totalGW.toLocaleString()} GW
                </div>
                <div className="text-xs text-[#666A70] mt-0.5">
                  Active U.S. grid queue · LBNL 2026
                </div>
              </div>
              <div className="sm:border-l sm:border-[#EFECE6] sm:pl-6">
                <div className="font-mono-tabular text-2xl font-semibold text-[#0F766E]">
                  150 days
                </div>
                <div className="text-xs text-[#666A70] mt-0.5">
                  New NEPA &amp; CWA litigation cap
                </div>
              </div>
              <div className="sm:border-l sm:border-[#EFECE6] sm:pl-6">
                <div className="font-mono-tabular text-2xl font-semibold text-[#111315]">
                  Mar 3, 2027
                </div>
                <div className="text-xs text-[#666A70] mt-0.5">
                  FERC §2107 rule ({daysToFercRule}d left)
                </div>
              </div>
            </div>
          </section>
        )}

        {/* PROJECTS TAB: Single-Row Controls → Full-Width Map → Clean Editorial Table */}
        {activeTab === 'projects' && (
          <div className="space-y-8">
            {/* Minimal Single-Row Filter Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-[#111315] text-white'
                      : 'text-[#575B61] hover:bg-[#F4F3EF] hover:text-[#111315]'
                  }`}
                >
                  All
                </button>
                {CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategory(active ? 'all' : cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#111315] text-white'
                          : 'text-[#575B61] hover:bg-[#F4F3EF] hover:text-[#111315]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#8A8E94] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search projects, states, §2107…"
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8F8F6] border border-[#EAE9E4] rounded-lg text-[#111315] placeholder:text-[#8A8E94] focus:outline-none focus:border-[#111315] focus:bg-white transition-colors"
                  />
                </div>
                {hasFilters && (
                  <button
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[#575B61] hover:text-[#111315] hover:bg-[#F4F3EF] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Full-Width Uncluttered U.S. Map */}
            <USProjectMap
              projects={filteredProjects}
              selectedProjectId={selectedProjectId}
              selectedState={selectedState}
              selectedImpact={selectedImpact}
              onSelectProject={handleOpenProject}
              onSelectState={setSelectedState}
              onSelectImpact={setSelectedImpact}
            />

            {/* Contextual State Summary Strip (shown when a state is clicked on the map) */}
            {selectedState && (
              <StateSummaryPanel
                stateCode={selectedState}
                stateName={STATE_CODE_TO_NAME[selectedState] ?? selectedState}
                projects={selectedStateProjects}
                onClearState={() => setSelectedState(null)}
                onSelectProject={handleOpenProject}
                apiBase={API_BASE}
              />
            )}

            {/* Clean Editorial Project Table */}
            <section className="pt-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="font-serif-editorial text-xl font-medium text-[#111315]">
                    Tracked Projects
                  </h2>
                  <span className="font-mono-tabular text-xs text-[#8A8E94]">
                    {filteredProjects.length} of {data.projects.length}
                  </span>
                </div>
                <ExportMenu
                  apiBase={API_BASE}
                  stateFilter={selectedState}
                  categoryFilter={selectedCategory}
                  impactFilter={selectedImpact}
                />
              </div>

              {filteredProjects.length === 0 ? (
                <div className="py-14 text-center border-t border-b border-[#EFECE6] space-y-2">
                  <p className="text-sm text-[#111315]">No projects match these filters.</p>
                  <button
                    onClick={resetFilters}
                    className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
                  >
                    Clear all filters
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto border-t border-[#EFECE6]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#EFECE6] text-[11px] font-medium uppercase tracking-wider text-[#8A8E94]">
                        <th className="py-3 pr-4 font-medium">Project</th>
                        <th className="py-3 px-3 font-medium">States</th>
                        <th className="py-3 px-3 font-medium hidden md:table-cell">Sector</th>
                        <th className="py-3 px-3 font-medium">BAAJA Effect</th>
                        <th className="py-3 pl-3 font-medium text-right hidden sm:table-cell">
                          Latest Filing / Agency
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFEA] text-xs">
                      {filteredProjects.map((project) => {
                        const impact = IMPACT_META[project.impactType];
                        const latestFiling = project.liveFilings[0];

                        return (
                          <tr
                            key={project.id}
                            onClick={() => handleOpenProject(project)}
                            className="group hover:bg-[#FAFAF8] transition-colors cursor-pointer"
                          >
                            <td className="py-3.5 pr-4 align-top">
                              <div className="font-medium text-sm text-[#111315] group-hover:text-[#0F766E] transition-colors flex items-center gap-1">
                                <span>{project.name}</span>
                                <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                              </div>
                              <div className="text-xs text-[#666A70] mt-0.5">
                                {project.sponsor} · {project.scale}
                              </div>
                            </td>

                            <td className="py-3.5 px-3 align-top font-mono-tabular text-xs text-[#575B61] whitespace-nowrap">
                              {project.states.join(', ')}
                            </td>

                            <td className="py-3.5 px-3 align-top text-[#666A70] whitespace-nowrap hidden md:table-cell">
                              {project.subSector}
                            </td>

                            <td className="py-3.5 px-3 align-top max-w-sm">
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

                            <td className="py-3.5 pl-3 align-top text-right whitespace-nowrap hidden sm:table-cell">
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

        {/* BILL & STATUTES TAB */}
        {activeTab === 'statutes' && (
          <StatutesView
            projects={data.projects}
            onSelectStatuteProjects={handleSelectStatuteProjects}
          />
        )}

        {/* LIVE FEDERAL FEED TAB */}
        {activeTab === 'feed' && (
          <FederalFeedView
            feed={data.feed}
            projects={data.projects}
            sync={data.sync}
            onSyncNow={handleSyncNow}
            onSelectProject={(proj) => setSelectedProjectId(proj.id)}
          />
        )}

        {/* STATUTORY TIMELINE TAB */}
        {activeTab === 'timeline' && (
          <RolloutTimelineView milestones={data.milestones} today={today} />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#EFECE6]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#8A8E94]">
          <span>
            Public Law 119-155 (BAAJA) · Live filings synced from federalregister.gov
          </span>
          <button
            onClick={() => setSourcesOpen(true)}
            className="text-[#575B61] hover:text-[#111315] transition-colors cursor-pointer"
          >
            Sources &amp; architecture
          </button>
        </div>
      </footer>

      {/* Project Slide-Over Sheet */}
      <ProjectDetailDrawer
        project={selectedProject}
        onClose={() => setSelectedProjectId(null)}
      />

      {/* Sources Modal */}
      <SourcesModal
        isOpen={sourcesOpen}
        projectCount={data.projects.length}
        stateCount={stateCount}
        sync={data.sync}
        onClose={() => setSourcesOpen(false)}
      />
    </div>
  );
}
