import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  LAW_METADATA,
  NATIONAL_QUEUE_DATA,
  type FederalFiling,
  type RolloutMilestone,
} from '../../shared/baajaCatalog';
import { MOTION } from '../lib/motion';
import { downloadMilestoneIcs, isExactCalendarDate } from '../lib/calendar';

interface RolloutTimelineViewProps {
  milestones: RolloutMilestone[];
  today: Date;
  feed?: FederalFiling[];
  onNotify?: (title: string, detail?: string) => void;
}

const FERC_COMMENT_MAILTO =
  'mailto:BAAJA@ferc.gov?subject=BAAJA%20(P.L.%20119-155)%20Implementation%20Comments';

function isFercCommentMilestone(m: RolloutMilestone): boolean {
  return (
    m.id === 'm-ferc-comment' ||
    m.id === 'm-ferc-comments' ||
    m.title.toLowerCase().includes('baaja@ferc.gov')
  );
}

interface MilestoneMatchRule {
  agencies: string[];
  keywords: string[];
  requireKeyword?: boolean;
}

function getMilestoneRule(m: RolloutMilestone): MilestoneMatchRule {
  switch (m.id) {
    case 'm-intro':
    case 'm-passed':
      return {
        agencies: [],
        keywords: ['baaja', '119-155', 'h.r. 2347', 'affordability and jobs'],
        requireKeyword: true,
      };
    case 'm-ferc-advisor':
      return {
        agencies: ['federal energy regulatory', 'ferc'],
        keywords: ['baaja', 'advisor', 'implementation', 'notice of inquiry', 'stakeholder'],
        requireKeyword: true,
      };
    case 'm-ferc-comment':
    case 'm-ferc-comments':
      return {
        agencies: ['federal energy regulatory', 'ferc'],
        keywords: [
          'baaja',
          'comment',
          'notice of inquiry',
          'technical conference',
          'rulemaking',
          'implementation',
          'prioritization',
        ],
        requireKeyword: true,
      };
    case 'm-ferc-2107':
      return {
        agencies: ['federal energy regulatory', 'ferc'],
        keywords: [
          '2107',
          'data center',
          'large load',
          'computational',
          'pricing',
          'cost allocation',
          'rate',
          'tariff',
          'transmission',
        ],
      };
    case 'm-ferc-tx':
      return {
        agencies: [
          'federal energy regulatory',
          'ferc',
          'environmental protection',
          'council on environmental quality',
          'ceq',
          'energy department',
          'land management',
        ],
        keywords: [
          'nepa',
          'national environmental policy',
          'environmental impact',
          'categorical exclusion',
          'transmission',
          'siting',
          'backstop',
          'corridor',
          '2101',
          '2103',
          'permitting',
        ],
        requireKeyword: true,
      };
    case 'm-agency-180':
      return {
        agencies: [
          'land management',
          'interior',
          'permitting improvement',
          'energy information',
          'energy department',
        ],
        keywords: [
          'geothermal',
          'fast-41',
          'permitting dashboard',
          'transparency',
          'eia',
          'data center',
          'electricity survey',
          'load',
          'right-of-way',
          'leasing',
        ],
        requireKeyword: true,
      };
    case 'm-ferc-2028':
      return {
        agencies: ['federal energy regulatory', 'ferc'],
        keywords: [
          'interconnection',
          'queue',
          '2106',
          '2110',
          'planning',
          'generator',
          'transmission',
        ],
        requireKeyword: true,
      };
    case 'm-oversight':
      return {
        agencies: [
          'council on environmental quality',
          'permitting improvement',
          'environmental protection',
        ],
        keywords: ['nepa', 'fast-41', 'oversight', 'permitting', 'environmental review', 'report'],
        requireKeyword: true,
      };
    default: {
      const agencyLower = m.agency.toLowerCase();
      const agencies: string[] = [];
      if (agencyLower.includes('ferc')) agencies.push('federal energy regulatory', 'ferc');
      if (agencyLower.includes('epa')) agencies.push('environmental protection');
      if (agencyLower.includes('ceq')) agencies.push('council on environmental quality');
      if (agencyLower.includes('doi') || agencyLower.includes('blm')) {
        agencies.push('land management', 'interior');
      }
      if (agencyLower.includes('doe') || agencyLower.includes('eia')) {
        agencies.push('energy department', 'energy information');
      }
      if (agencyLower.includes('nrc')) agencies.push('nuclear regulatory');
      if (agencyLower.includes('fpisc')) agencies.push('permitting improvement');
      const text = `${m.title} ${m.description}`.toLowerCase();
      const keywords = [
        'transmission',
        'interconnection',
        'nepa',
        'geothermal',
        'data center',
        'permitting',
        'baaja',
      ].filter((kw) => text.includes(kw));
      return { agencies, keywords, requireKeyword: keywords.length > 0 };
    }
  }
}

function matchFilingsForMilestone(
  milestone: RolloutMilestone,
  feed: FederalFiling[]
): FederalFiling[] {
  if (!feed || feed.length === 0) return [];
  const rule = getMilestoneRule(milestone);
  const scored: { filing: FederalFiling; score: number }[] = [];
  const seen = new Set<string>();

  for (const filing of feed) {
    if (seen.has(filing.documentNumber)) continue;
    const agencyText = filing.agency.toLowerCase();
    const contentText = `${filing.title} ${filing.abstract ?? ''}`.toLowerCase();

    const agencyMatch =
      rule.agencies.length === 0 ||
      rule.agencies.some((a) => agencyText.includes(a));
    if (!agencyMatch) continue;

    let keywordHits = 0;
    for (const kw of rule.keywords) {
      if (contentText.includes(kw)) {
        keywordHits += 1;
      }
    }

    if (rule.requireKeyword && keywordHits === 0) continue;
    if (rule.agencies.length === 0 && keywordHits === 0) continue;

    const score = (rule.agencies.length > 0 ? 2 : 0) + keywordHits * 5;
    seen.add(filing.documentNumber);
    scored.push({ filing, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.filing.publicationDate.localeCompare(a.filing.publicationDate);
  });

  return scored.slice(0, 2).map((s) => s.filing);
}

function getCountdown(targetIso: string, today: Date): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetIso)) return null;
  const target = new Date(`${targetIso}T12:00:00Z`);
  const now = new Date(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0)
  );
  const diff = Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diff === 0) return 'Today';
  if (diff < 0) return `${Math.abs(diff)}d ago`;
  if (diff <= 400) return `In ${diff}d`;
  return `In ~${(diff / 365).toFixed(1)}y`;
}

export const RolloutTimelineView: React.FC<RolloutTimelineViewProps> = ({
  milestones,
  today,
  feed,
  onNotify,
}) => {
  const [hoveredFuel, setHoveredFuel] = useState<string | null>(null);

  const matchedByMilestone = useMemo(() => {
    const map = new Map<string, FederalFiling[]>();
    if (!feed || feed.length === 0) return map;
    for (const m of milestones) {
      map.set(m.id, matchFilingsForMilestone(m, feed));
    }
    return map;
  }, [milestones, feed]);

  const activeFuel =
    NATIONAL_QUEUE_DATA.breakdown.find((b) => b.label === hoveredFuel) ?? null;

  return (
    <div className="space-y-12">
      {/* Statutory Timeline */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#EFECE6]">
          <div>
            <h2 className="font-serif-editorial text-2xl font-medium text-[#111315]">
              Statutory Implementation Timeline
            </h2>
            <p className="text-sm text-[#666A70] mt-1">
              {LAW_METADATA.publicLaw} ({LAW_METADATA.billNumber}) · Senate{' '}
              {LAW_METADATA.senateVote} · House {LAW_METADATA.houseVote} ·{' '}
              {LAW_METADATA.pages} pages
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-[#666A70]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#0F766E]" />
              Enacted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
              Active
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" />
              Upcoming
            </span>
          </div>
        </div>

        <div className="relative">
          {/* Subtle vertical spine on desktop */}
          <div
            aria-hidden="true"
            className="hidden md:block absolute left-[5px] top-6 bottom-6 w-px bg-[#ECEAE4]"
          />

          <div className="divide-y divide-[#EFECE6]">
            {milestones.map((m, idx) => {
              const rel = getCountdown(m.date, today);
              const dotColor =
                m.status === 'enacted'
                  ? '#0F766E'
                  : m.status === 'active'
                  ? '#2563EB'
                  : '#D97706';

              const matchedNotices = matchedByMilestone.get(m.id) ?? [];
              const showCalendarAction =
                (m.status === 'upcoming' || m.status === 'active') &&
                isExactCalendarDate(m.date);
              const showEmailFerc = isFercCommentMilestone(m);

              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...MOTION.gentle, delay: Math.min(idx * 0.03, 0.25) }}
                  className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-baseline hover:bg-[#FAFAF8] px-2 -mx-2 rounded-xl transition-colors"
                >
                  <div className="md:col-span-3 flex items-center gap-2.5 md:pl-0.5">
                    <span
                      className="relative z-10 w-2.5 h-2.5 rounded-full shrink-0 ring-4 ring-white"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span className="font-mono-tabular text-xs font-semibold text-[#111315]">
                      {m.dateLabel}
                    </span>
                    {rel && (
                      <span
                        className={`font-mono-tabular text-[10.5px] px-1.5 py-0.5 rounded-md ${
                          m.status === 'upcoming'
                            ? 'bg-[#D97706]/[0.09] text-[#B45309]'
                            : m.status === 'active'
                            ? 'bg-[#2563EB]/[0.09] text-[#1D4ED8]'
                            : 'bg-[#F4F3EE] text-[#666A70]'
                        }`}
                      >
                        {rel}
                      </span>
                    )}
                  </div>

                  <div className="md:col-span-6 space-y-1 min-w-0">
                    <h3 className="text-sm font-medium text-[#111315]">{m.title}</h3>
                    <p className="text-xs text-[#666A70] leading-relaxed">
                      {m.description}
                    </p>
                    {matchedNotices.length > 0 && (
                      <div className="pt-1.5 space-y-1">
                        {matchedNotices.map((filing) => (
                          <a
                            key={filing.documentNumber}
                            href={filing.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`${filing.agency} · FR ${filing.documentNumber}`}
                            className="group flex items-baseline gap-1.5 text-[11.5px] text-[#575B61] hover:text-[#0F766E] transition-colors min-w-0"
                          >
                            <span className="font-mono-tabular text-[11px] text-[#8A8E94] group-hover:text-[#0F766E] shrink-0">
                              {filing.publicationDate}
                            </span>
                            <span className="text-[#C7C4BC] shrink-0" aria-hidden="true">
                              ·
                            </span>
                            <span className="truncate">{filing.title}</span>
                            <span
                              className="shrink-0 text-[11px] text-[#8A8E94] group-hover:text-[#0F766E]"
                              aria-hidden="true"
                            >
                              ↗
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-3 md:text-right text-xs text-[#666A70]">
                    <div className="font-medium text-[#111315]">{m.agency}</div>
                    <div className="font-mono-tabular text-[11px] text-[#8A8E94] mt-0.5">
                      {m.section}
                    </div>
                    {(showCalendarAction || showEmailFerc) && (
                      <div className="mt-2 flex items-center md:justify-end gap-3 text-[11.5px]">
                        {showEmailFerc && (
                          <a
                            href={FERC_COMMENT_MAILTO}
                            className="font-medium text-[#575B61] hover:text-[#111315] hover:underline transition-colors"
                          >
                            Email FERC
                          </a>
                        )}
                        {showCalendarAction && (
                          <button
                            type="button"
                            onClick={() => {
                              downloadMilestoneIcs(m);
                              onNotify?.('Saved calendar reminder', m.dateLabel);
                            }}
                            className="font-medium text-[#0F766E] hover:underline transition-colors cursor-pointer"
                          >
                            + Calendar
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Split Bar: National U.S. Interconnection Queue Context */}
      <section className="pt-8 border-t border-[#EFECE6] space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-serif-editorial text-xl font-medium text-[#111315]">
              National U.S. Interconnection Queue Context
            </h3>
            <p className="text-xs text-[#666A70] mt-0.5">
              {NATIONAL_QUEUE_DATA.totalGW.toLocaleString()} GW across ~
              {NATIONAL_QUEUE_DATA.totalProjects.toLocaleString()} projects · Median wait{' '}
              {NATIONAL_QUEUE_DATA.medianWaitYears} · {NATIONAL_QUEUE_DATA.source}
            </p>
          </div>

          {/* Live Readout Pill */}
          <div className="font-mono-tabular text-xs px-3 py-1.5 rounded-xl bg-[#F8F8F6] border border-[#E8E6DF] min-w-[220px] text-right">
            {activeFuel ? (
              <span className="inline-flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: activeFuel.color }}
                />
                <span className="font-medium text-[#111315]">{activeFuel.label}</span>
                <span className="text-[#575B61]">
                  {activeFuel.gw} GW (
                  {((activeFuel.gw / NATIONAL_QUEUE_DATA.totalGW) * 100).toFixed(1)}%)
                </span>
                <span
                  className={
                    activeFuel.yoy.startsWith('+')
                      ? 'text-[#B45309]'
                      : 'text-[#8A8E94]'
                  }
                >
                  {activeFuel.yoy}
                </span>
              </span>
            ) : (
              <span className="text-[#8A8E94]">Hover any segment to inspect share</span>
            )}
          </div>
        </div>

        {/* Interactive Split Bar */}
        <div
          className="h-4 w-full rounded-full overflow-hidden flex bg-[#F0EFEA] p-[2px] gap-[2px]"
          onMouseLeave={() => setHoveredFuel(null)}
        >
          {NATIONAL_QUEUE_DATA.breakdown.map((b) => {
            const pct = (b.gw / NATIONAL_QUEUE_DATA.totalGW) * 100;
            const isHovered = hoveredFuel === b.label;
            const isDimmed = hoveredFuel !== null && !isHovered;

            return (
              <motion.button
                key={b.label}
                type="button"
                onMouseEnter={() => setHoveredFuel(b.label)}
                onFocus={() => setHoveredFuel(b.label)}
                onBlur={() => setHoveredFuel(null)}
                animate={{
                  flexGrow: isHovered ? pct * 1.18 : pct,
                  opacity: isDimmed ? 0.35 : 1,
                }}
                transition={MOTION.snappy}
                style={{
                  backgroundColor: b.color,
                  flexBasis: 0,
                }}
                aria-label={`${b.label}: ${b.gw} GW (${pct.toFixed(1)}%)`}
                className="h-full first:rounded-l-full last:rounded-r-full cursor-pointer"
              />
            );
          })}
        </div>

        {/* Interactive Legend */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {NATIONAL_QUEUE_DATA.breakdown.map((b) => {
            const isHovered = hoveredFuel === b.label;
            const isDimmed = hoveredFuel !== null && !isHovered;

            return (
              <button
                key={b.label}
                type="button"
                onMouseEnter={() => setHoveredFuel(b.label)}
                onMouseLeave={() => setHoveredFuel(null)}
                className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer ${
                  isHovered
                    ? 'bg-[#F8F8F6] border-[#111315]/25 shadow-2xs'
                    : 'bg-white border-[#EFECE6] hover:border-[#D4D1C9]'
                } ${isDimmed ? 'opacity-45' : 'opacity-100'}`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: b.color }}
                />
                <span className="text-[#111315] font-medium">{b.label}</span>
                <span className="font-mono-tabular text-[#666A70]">{b.gw} GW</span>
                <span
                  className={`font-mono-tabular text-[11px] ${
                    b.yoy.startsWith('+') ? 'text-[#B45309]' : 'text-[#8A8E94]'
                  }`}
                >
                  {b.yoy}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
