import React, { useMemo, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import {
  LAW_METADATA,
  STATUTES,
  type CongressActionItem,
  type EnrichedProject,
  type StatuteRef,
} from '../../shared/baajaCatalog';

interface StatutesViewProps {
  projects: EnrichedProject[];
  onSelectStatuteProjects: (statuteCitation: string) => void;
  onAskAiStatute?: (citation: string, title: string) => void;
  congressActions?: CongressActionItem[];
}

interface DivisionGroup {
  divisionKey: StatuteRef['division'];
  heading: string;
  subtitle: string;
  statutes: StatuteRef[];
}

export const StatutesView: React.FC<StatutesViewProps> = ({
  projects,
  onSelectStatuteProjects,
  onAskAiStatute,
  congressActions,
}) => {
  const [query, setQuery] = useState('');
  const [recordExpanded, setRecordExpanded] = useState(false);

  const { groups, projectCountByStatuteId, totalStatutes } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const allStatutes = Object.values(STATUTES);
    const filtered = q
      ? allStatutes.filter((s) =>
          `${s.citation} ${s.title} ${s.summary} ${s.effectiveTiming}`
            .toLowerCase()
            .includes(q)
        )
      : allStatutes;

    const counts = new Map<string, number>();
    for (const statute of allStatutes) {
      counts.set(statute.id, 0);
    }
    for (const project of projects) {
      for (const statuteId of project.statutes) {
        counts.set(statuteId, (counts.get(statuteId) ?? 0) + 1);
      }
    }

    const allGroups: DivisionGroup[] = [
      {
        divisionKey: 'Division A (EPW)',
        heading: 'Division A — Environment & Public Works (EPW)',
        subtitle:
          'Cross-sector NEPA caps, 150-day litigation limits, Clean Water Act & ESA timelines, and Title IV permit durability.',
        statutes: filtered.filter((s) => s.division === 'Division A (EPW)'),
      },
      {
        divisionKey: 'Division B (ENR)',
        heading: 'Division B — Energy & Natural Resources (ENR)',
        subtitle:
          'Interstate transmission siting, data center cost allocation, onshore/offshore power, nuclear, geothermal, hydro, and transit.',
        statutes: filtered.filter((s) => s.division === 'Division B (ENR)'),
      },
    ];
    const divisionGroups = allGroups.filter((g) => g.statutes.length > 0);

    return {
      groups: divisionGroups,
      projectCountByStatuteId: counts,
      totalStatutes: allStatutes.length,
    };
  }, [projects, query]);

  return (
    <div className="space-y-10">
      {/* Editorial Header + Inline Search */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#EFECE6]">
        <div>
          <h2 className="font-serif-editorial text-2xl font-medium text-[#111315]">
            Enacted BAAJA Statutory Reference
          </h2>
          <p className="text-sm text-[#666A70] mt-1">
            {LAW_METADATA.publicLaw} ({LAW_METADATA.billNumber}) ·{' '}
            {LAW_METADATA.fullName} · {totalStatutes} core provisions across 2
            divisions
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#8A8E94] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter sections (§2107, NEPA…)"
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#F8F8F6] border border-[#E8E6DF] rounded-xl text-[#111315] placeholder:text-[#8A8E94] focus:border-[#111315] focus:bg-white transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[#8A8E94] hover:text-[#111315] cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </header>

      {/* Division Sections */}
      {groups.length === 0 ? (
        <div className="py-14 text-center text-sm text-[#666A70] border border-[#EFECE6] rounded-2xl bg-[#FAFAF8]">
          No statutory sections match “{query}”.
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.divisionKey} className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h3 className="font-serif-editorial text-xl font-medium text-[#111315]">
                  {group.heading}
                </h3>
                <p className="text-xs text-[#666A70] mt-1">{group.subtitle}</p>
              </div>
              <span className="font-mono-tabular text-xs text-[#8A8E94]">
                {group.statutes.length}{' '}
                {group.statutes.length === 1 ? 'section' : 'sections'}
              </span>
            </div>

            <div className="divide-y divide-[#EFECE6] border-t border-b border-[#EFECE6]">
              {group.statutes.map((statute) => {
                const count = projectCountByStatuteId.get(statute.id) ?? 0;
                const isImmediate = statute.effectiveTiming
                  .toLowerCase()
                  .startsWith('immediate');

                return (
                  <div
                    key={statute.id}
                    className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-baseline hover:bg-[#FAFAF8] px-3 -mx-3 rounded-xl transition-colors"
                  >
                    {/* Citation & Effective Timing */}
                    <div className="md:col-span-3 space-y-1">
                      <div className="font-mono-tabular text-xs font-semibold text-[#111315]">
                        {statute.citation}
                      </div>
                      <div className="inline-flex items-center gap-1.5 text-[11px] text-[#8A8E94]">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: isImmediate ? '#0F766E' : '#D97706',
                          }}
                        />
                        <span className="font-mono-tabular">
                          {statute.effectiveTiming}
                        </span>
                      </div>
                    </div>

                    {/* Title & Plain-English Summary */}
                    <div className="md:col-span-6 space-y-1">
                      <h4 className="text-sm font-medium text-[#111315]">
                        {statute.title}
                      </h4>
                      <p className="text-xs text-[#666A70] leading-relaxed">
                        {statute.summary}
                      </p>
                    </div>

                    {/* Tracked Project Count & Actions */}
                    <div className="md:col-span-3 md:text-right flex md:flex-col md:items-end justify-between gap-1.5">
                      <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
                        {count} tracked {count === 1 ? 'project' : 'projects'}
                      </span>
                      <div className="flex items-center gap-3">
                        {onAskAiStatute && (
                          <button
                            type="button"
                            onClick={() =>
                              onAskAiStatute(statute.citation, statute.title)
                            }
                            className="text-xs font-medium text-[#575B61] hover:text-[#111315] transition-colors cursor-pointer"
                          >
                            Explain
                          </button>
                        )}
                        {count > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectStatuteProjects(statute.citation)
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
                          >
                            <span>
                              View {count} {count === 1 ? 'project' : 'projects'}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-xs text-[#8A8E94]">
                            No projects mapped
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}

      {/* Official Congress.gov Legislative Record */}
      {congressActions && congressActions.length > 0 && (
        <section className="pt-8 border-t border-[#EFECE6] space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h3 className="font-serif-editorial text-xl font-medium text-[#111315]">
                Official Legislative Record ({LAW_METADATA.billNumber} · P.L. 119-155)
              </h3>
              <p className="text-xs text-[#666A70] mt-1">
                Legislative Record · Congress.gov
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <span className="font-mono-tabular text-[#8A8E94]">
                {congressActions.length}{' '}
                {congressActions.length === 1 ? 'official action' : 'official actions'}
              </span>
              <button
                type="button"
                aria-expanded={recordExpanded}
                onClick={() => setRecordExpanded((prev) => !prev)}
                className="font-medium text-[#0F766E] hover:underline transition-colors cursor-pointer"
              >
                {recordExpanded ? 'Hide actions' : 'Show actions'}
              </button>
            </div>
          </div>

          {recordExpanded && (
            <div className="divide-y divide-[#EFECE6] border-t border-b border-[#EFECE6]">
              {congressActions.map((action, idx) => (
                <div
                  key={`${action.actionDate}-${idx}`}
                  className="py-3.5 grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-4 items-baseline hover:bg-[#FAFAF8] px-3 -mx-3 rounded-xl transition-colors"
                >
                  <div className="md:col-span-3 flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-medium text-[#111315]">
                      {action.actionDate}
                    </span>
                    {action.chamber && (
                      <span className="px-1.5 py-0.5 rounded bg-[#F8F8F6] border border-[#EFECE6] font-mono-tabular text-[10.5px] text-[#575B61]">
                        {action.chamber}
                      </span>
                    )}
                  </div>

                  <p className="md:col-span-7 text-xs text-[#111315] leading-relaxed">
                    {action.text}
                  </p>

                  <div className="md:col-span-2 md:text-right">
                    <a
                      href={action.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#575B61] hover:text-[#0F766E] transition-colors whitespace-nowrap"
                    >
                      <span>Congress.gov</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
