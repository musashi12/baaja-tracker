import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  LAW_METADATA,
  STATUTES,
  type EnrichedProject,
  type StatuteRef,
} from '../../shared/baajaCatalog';

interface StatutesViewProps {
  projects: EnrichedProject[];
  onSelectStatuteProjects: (statuteCitation: string) => void;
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
}) => {
  const { groups, projectCountByStatuteId, totalStatutes } = useMemo(() => {
    const allStatutes = Object.values(STATUTES);
    const counts = new Map<string, number>();

    for (const statute of allStatutes) {
      counts.set(statute.id, 0);
    }
    for (const project of projects) {
      for (const statuteId of project.statutes) {
        counts.set(statuteId, (counts.get(statuteId) ?? 0) + 1);
      }
    }

    const divisionGroups: DivisionGroup[] = [
      {
        divisionKey: 'Division A (EPW)',
        heading: 'Division A — Environment & Public Works (EPW)',
        subtitle:
          'Cross-sector NEPA caps, 150-day litigation limits, Clean Water Act & ESA timelines, and Title IV permit durability.',
        statutes: allStatutes.filter((s) => s.division === 'Division A (EPW)'),
      },
      {
        divisionKey: 'Division B (ENR)',
        heading: 'Division B — Energy & Natural Resources (ENR)',
        subtitle:
          'Interstate transmission siting, data center cost allocation, onshore/offshore power, nuclear, geothermal, hydro, and transit.',
        statutes: allStatutes.filter((s) => s.division === 'Division B (ENR)'),
      },
    ];

    return {
      groups: divisionGroups,
      projectCountByStatuteId: counts,
      totalStatutes: allStatutes.length,
    };
  }, [projects]);

  return (
    <div className="space-y-12">
      {/* Editorial Header */}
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
        <span className="font-mono-tabular text-xs text-[#8A8E94]">
          Signed {LAW_METADATA.signedDate} · {LAW_METADATA.pages} pages
        </span>
      </header>

      {/* Division Sections */}
      {groups.map((group) => (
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
                  className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-baseline hover:bg-[#FAFAF8] px-2 -mx-2 rounded-lg transition-colors"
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

                  {/* Tracked Project Count & Action */}
                  <div className="md:col-span-3 md:text-right flex md:flex-col md:items-end justify-between gap-1">
                    <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
                      {count} tracked {count === 1 ? 'project' : 'projects'}
                    </span>
                    {count > 0 ? (
                      <button
                        type="button"
                        onClick={() => onSelectStatuteProjects(statute.citation)}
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
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
