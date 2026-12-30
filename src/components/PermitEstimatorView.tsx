import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import {
  IMPACT_META,
  LAW_METADATA,
  STATUTES,
  type EnrichedProject,
} from '../../shared/baajaCatalog';
import {
  SECTOR_OPTIONS,
  evaluateBaajaProject,
  type EstimatorBadge,
  type EstimatorInput,
  type EstimatorNexus,
  type EstimatorSector,
  type EstimatorStage,
} from '../../shared/baajaEstimator';
import { MOTION } from '../lib/motion';
import { StatuteHoverPill } from './ui/Primitives';

export interface PermitEstimatorViewProps {
  projects: EnrichedProject[];
  onSelectProject: (project: EnrichedProject) => void;
  onSelectStatute: (citation: string) => void;
  onAskAi: (question: string) => void;
}

const DEFAULT_INPUT: EstimatorInput = {
  sector: 'transmission-interstate',
  nexus: 'federal-permit',
  stage: 'pre-nepa',
};

const QUICK_SCENARIOS: {
  id: string;
  label: string;
  input: EstimatorInput;
}[] = [
  {
    id: 'hvdc',
    label: 'Interstate transmission line',
    input: {
      sector: 'transmission-interstate',
      nexus: 'federal-permit',
      stage: 'pre-nepa',
    },
  },
  {
    id: 'ai-dc',
    label: 'AI data center (>20 MW)',
    input: {
      sector: 'data-center-large',
      nexus: 'federal-permit',
      stage: 'pre-nepa',
    },
  },
  {
    id: 'smr',
    label: 'New nuclear / SMR',
    input: {
      sector: 'nuclear',
      nexus: 'federal-permit',
      stage: 'active-review',
    },
  },
  {
    id: 'reconductor',
    label: 'Existing-corridor grid upgrade',
    input: {
      sector: 'transmission-reconductor',
      nexus: 'existing-row',
      stage: 'pre-nepa',
    },
  },
  {
    id: 'lawsuit',
    label: 'Permitted project in court',
    input: {
      sector: 'onshore-renewables',
      nexus: 'issued-permit',
      stage: 'litigation',
    },
  },
];

const PLAIN_NEXUS_OPTIONS: {
  id: EstimatorNexus;
  label: string;
  hint: string;
}[] = [
  {
    id: 'federal-permit',
    label: 'Needs federal permit or land',
    hint: 'NEPA, FERC, NRC, BLM, or USACE review',
  },
  {
    id: 'doe-loan-only',
    label: 'DOE loan or guarantee only',
    hint: 'Private land; federal financing is the only tie',
  },
  {
    id: 'existing-row',
    label: 'Inside an existing utility corridor',
    hint: 'Upgrading lines within a disturbed right-of-way',
  },
  {
    id: 'issued-permit',
    label: 'Federal permit already issued',
    hint: 'Holds a valid Record of Decision or license',
  },
];

const PLAIN_STAGE_OPTIONS: {
  id: EstimatorStage;
  label: string;
}[] = [
  { id: 'pre-nepa', label: 'Planning' },
  { id: 'active-review', label: 'In review' },
  { id: 'permitted', label: 'Permitted' },
  { id: 'litigation', label: 'In court' },
];

const TONE_STYLES: Record<
  EstimatorBadge['tone'],
  { pillBg: string; pillText: string; pillBorder: string; dot: string; bar: string }
> = {
  teal: {
    pillBg: 'bg-[#0F766E]/[0.08]',
    pillText: 'text-[#0F766E]',
    pillBorder: 'border-[#0F766E]/20',
    dot: '#0F766E',
    bar: '#0F766E',
  },
  blue: {
    pillBg: 'bg-[#2563EB]/[0.08]',
    pillText: 'text-[#1D4ED8]',
    pillBorder: 'border-[#2563EB]/20',
    dot: '#2563EB',
    bar: '#2563EB',
  },
  amber: {
    pillBg: 'bg-[#D97706]/[0.09]',
    pillText: 'text-[#B45309]',
    pillBorder: 'border-[#D97706]/25',
    dot: '#D97706',
    bar: '#D97706',
  },
  neutral: {
    pillBg: 'bg-[#F5F4F0]',
    pillText: 'text-[#4B5056]',
    pillBorder: 'border-[#E4E1DA]',
    dot: '#6B7280',
    bar: '#475569',
  },
};

const SECTOR_MATCH_KEYWORDS: Record<EstimatorSector, string[]> = {
  'transmission-interstate': ['hvdc', '500 kv', '525 kv', 'interregional', 'intertie'],
  'transmission-reconductor': ['reconductor', 'interregional', 'pjm', '500 kv', 'transmission'],
  'data-center-large': ['hyperscale', 'ai', 'campus', 'corridor'],
  'data-center-small': ['hyperscale', 'ai', 'cluster', 'corridor'],
  nuclear: ['nuclear', 'smr', 'reactor', 'restart', 'natrium', 'clinch'],
  geothermal: ['geothermal', 'egs', 'cape station', 'kitchen'],
  hydropower: ['hydro', 'pumped'],
  'onshore-renewables': ['solar', 'wind', 'storage'],
  mining: ['lithium', 'copper', 'mineral', 'graphite', 'antimony', 'rare earth'],
  transit: ['rail', 'transit', 'tunnel', 'gateway'],
  'gas-lng': ['lng', 'pipeline', 'gas'],
};

function formatDurationHuman(months: number): string {
  if (months < 12) return `~${months} mo`;
  const yrs = months / 12;
  if (Number.isInteger(yrs)) return `~${yrs} ${yrs === 1 ? 'yr' : 'yrs'}`;
  return `~${yrs.toFixed(1)} yrs`;
}

function selectMatchingProjects(
  projects: EnrichedProject[],
  input: EstimatorInput,
  relatedCategory: string,
  statuteIds: string[]
): EnrichedProject[] {
  const statuteSet = new Set(statuteIds);
  const keywords = SECTOR_MATCH_KEYWORDS[input.sector];

  const scored = projects.map((project) => {
    let score = 0;
    if (project.category === relatedCategory) score += 10;

    const hay = `${project.name} ${project.subSector} ${project.baajaMechanism}`.toLowerCase();
    for (const kw of keywords) {
      if (hay.includes(kw)) {
        score += 6;
        break;
      }
    }

    for (const sid of project.statutes) {
      if (statuteSet.has(sid)) score += 3;
    }

    if (
      (input.nexus === 'issued-permit' || input.stage === 'permitted') &&
      project.impactType === 'protected'
    ) {
      score += 4;
    }

    if (input.sector === 'data-center-large' && project.impactType === 'new-rules') {
      score += 4;
    }

    return { project, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored
    .filter((item) => item.score > 0)
    .slice(0, 3)
    .map((item) => item.project);
}

export const PermitEstimatorView: React.FC<PermitEstimatorViewProps> = ({
  projects,
  onSelectProject,
  onSelectStatute,
  onAskAi,
}) => {
  const [sector, setSector] = useState<EstimatorSector>(DEFAULT_INPUT.sector);
  const [nexus, setNexus] = useState<EstimatorNexus>(DEFAULT_INPUT.nexus);
  const [stage, setStage] = useState<EstimatorStage>(DEFAULT_INPUT.stage);
  const [showCitations, setShowCitations] = useState(false);

  const input = useMemo<EstimatorInput>(
    () => ({ sector, nexus, stage }),
    [sector, nexus, stage]
  );

  const result = useMemo(() => evaluateBaajaProject(input), [input]);

  const matchedProjects = useMemo(
    () =>
      selectMatchingProjects(
        projects,
        input,
        result.relatedCategory,
        result.statuteIds
      ),
    [projects, input, result.relatedCategory, result.statuteIds]
  );

  const tone = TONE_STYLES[result.badge.tone];
  const maxMonths = Math.max(
    result.timelineComparison.beforeMonths,
    result.timelineComparison.afterMonths,
    48
  );
  const beforePct = Math.min(
    100,
    Math.max(10, (result.timelineComparison.beforeMonths / maxMonths) * 100)
  );
  const afterPct = Math.min(
    100,
    Math.max(10, (result.timelineComparison.afterMonths / maxMonths) * 100)
  );
  const monthsSaved = Math.max(
    0,
    result.timelineComparison.beforeMonths - result.timelineComparison.afterMonths
  );

  const selectedSectorLabel =
    SECTOR_OPTIONS.find((o) => o.id === sector)?.label ?? sector;
  const selectedNexusLabel =
    PLAIN_NEXUS_OPTIONS.find((o) => o.id === nexus)?.label ?? nexus;
  const selectedStageLabel =
    PLAIN_STAGE_OPTIONS.find((o) => o.id === stage)?.label ?? stage;

  const activePresetId = useMemo(
    () =>
      QUICK_SCENARIOS.find(
        (p) =>
          p.input.sector === sector &&
          p.input.nexus === nexus &&
          p.input.stage === stage
      )?.id ?? null,
    [sector, nexus, stage]
  );

  const handleAskScenario = () => {
    const citations = result.statuteIds
      .map((id) => STATUTES[id]?.citation)
      .filter(Boolean)
      .join(', ');
    const question = `How does BAAJA (${LAW_METADATA.publicLaw}) apply to a ${selectedSectorLabel} project (${selectedNexusLabel}, ${selectedStageLabel})? Explain the practical permitting pathway, key deadlines, and risks under ${citations}.`;
    onAskAi(question);
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header + One-Click Real-World Scenarios */}
      <header className="space-y-4 pb-5 border-b border-[#EFECE6]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif-editorial text-2xl sm:text-[28px] font-medium text-[#111315] leading-tight">
              Does BAAJA apply to your project?
            </h2>
            <p className="text-xs sm:text-sm text-[#666A70] mt-1">
              Answer three quick questions to see how {LAW_METADATA.publicLaw} changes
              permitting speed, litigation risk, and grid cost rules.
            </p>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
            Enacted Dec 3, 2026
          </span>
        </div>

        {/* One-Click Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#8A8E94] mr-1">Try an example:</span>
          {QUICK_SCENARIOS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setSector(preset.input.sector);
                  setNexus(preset.input.nexus);
                  setStage(preset.input.stage);
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#111315] text-white'
                    : 'bg-[#F8F8F6] border border-[#EAE8E2] text-[#575B61] hover:text-[#111315] hover:border-[#D4D1C9]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main 2-Column Layout — All 3 questions fit comfortably above the fold */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Column: 3 Plain-English Questions */}
        <div className="lg:col-span-5 space-y-6">
          {/* Question 1 */}
          <section className="space-y-2.5" aria-labelledby="q1-sector">
            <h3
              id="q1-sector"
              className="text-xs font-semibold text-[#111315]"
            >
              1. What are you building?
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {SECTOR_OPTIONS.map((option) => {
                const active = sector === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSector(option.id)}
                    aria-pressed={active}
                    className={`relative px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#111315] text-white'
                        : 'border-[#EAE8E2] bg-white text-[#4B5056] hover:text-[#111315] hover:bg-[#FAFAF8]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="est-sector-pill"
                        transition={MOTION.morph}
                        className="absolute inset-0 rounded-[11px] bg-[#111315]"
                      />
                    )}
                    <span className="relative z-10">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Question 2 */}
          <section className="space-y-2.5" aria-labelledby="q2-nexus">
            <h3
              id="q2-nexus"
              className="text-xs font-semibold text-[#111315]"
            >
              2. What federal approval is involved?
            </h3>
            <div className="space-y-1.5">
              {PLAIN_NEXUS_OPTIONS.map((option) => {
                const active = nexus === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setNexus(option.id)}
                    aria-pressed={active}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      active
                        ? 'border-[#111315] bg-[#F8F8F6]'
                        : 'border-[#EFECE6] bg-white hover:bg-[#FAFAF8] hover:border-[#DCD9D0]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs ${
                          active
                            ? 'font-semibold text-[#111315]'
                            : 'font-medium text-[#2A2E33]'
                        }`}
                      >
                        {option.label}
                      </div>
                      <div className="text-[11px] text-[#8A8E94] mt-0.5">
                        {option.hint}
                      </div>
                    </div>
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 transition-opacity ${
                        active ? 'opacity-100' : 'opacity-0'
                      }`}
                      style={{ backgroundColor: tone.dot }}
                    />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Question 3 */}
          <section className="space-y-2.5" aria-labelledby="q3-stage">
            <h3
              id="q3-stage"
              className="text-xs font-semibold text-[#111315]"
            >
              3. Where is the project today?
            </h3>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F8F8F6] border border-[#EAE8E2]">
              {PLAIN_STAGE_OPTIONS.map((option) => {
                const active = stage === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setStage(option.id)}
                    aria-pressed={active}
                    className={`relative py-2 px-2 rounded-lg text-xs font-medium text-center transition-colors cursor-pointer ${
                      active
                        ? 'text-white'
                        : 'text-[#575B61] hover:text-[#111315]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="est-stage-pill"
                        transition={MOTION.morph}
                        className="absolute inset-0 rounded-lg bg-[#111315]"
                      />
                    )}
                    <span className="relative z-10">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Plain-English Assessment Brief */}
        <div className="lg:col-span-7">
          <article className="rounded-2xl border border-[#E8E6DF] bg-white overflow-hidden">
            {/* At-a-Glance Summary Strip */}
            <div className="p-6 border-b border-[#EFECE6] bg-[#FAFAF8] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border text-xs font-medium ${tone.pillBg} ${tone.pillText} ${tone.pillBorder}`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: tone.dot }}
                  />
                  {result.badge.label}
                </span>

                {result.nextDeadline && (
                  <span className="font-mono-tabular text-[11px] text-[#666A70]">
                    Next deadline:{' '}
                    <strong className="font-semibold text-[#111315]">
                      {result.nextDeadline.dateLabel}
                    </strong>
                  </span>
                )}
              </div>

              <motion.h3
                key={`${sector}-${nexus}-${stage}-headline`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={MOTION.gentle}
                className="font-serif-editorial text-[22px] sm:text-2xl font-medium text-[#111315] leading-snug"
              >
                {result.headline}
              </motion.h3>

              {/* 3 Big Scannable Takeaways */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#ECEAE4]">
                <div>
                  <div className="text-[11px] text-[#8A8E94]">Review pathway</div>
                  <div className="text-xs sm:text-sm font-medium text-[#111315] mt-0.5 leading-snug">
                    {result.nepaPathway}
                  </div>
                </div>
                <div className="border-l border-[#ECEAE4] pl-4">
                  <div className="text-[11px] text-[#8A8E94]">Est. time saved</div>
                  <div
                    className="font-mono-tabular text-sm sm:text-base font-semibold mt-0.5"
                    style={{ color: monthsSaved > 0 ? tone.bar : '#111315' }}
                  >
                    {monthsSaved > 0
                      ? `${formatDurationHuman(monthsSaved)} faster`
                      : 'No cap change'}
                  </div>
                </div>
                <div className="border-l border-[#ECEAE4] pl-4">
                  <div className="text-[11px] text-[#8A8E94]">Lawsuit window</div>
                  <div className="font-mono-tabular text-sm sm:text-base font-semibold text-[#111315] mt-0.5">
                    150 days max
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Visual Before vs. Under BAAJA Timeline */}
            <div className="p-6 border-b border-[#EFECE6] space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-xs font-semibold text-[#111315]">
                  Typical timeline comparison
                </h4>
                <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
                  Indicative federal review &amp; court risk
                </span>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-[#666A70]">
                      Before BAAJA{' '}
                      <span className="text-[#8A8E94]">
                        ({result.timelineComparison.beforeLabel})
                      </span>
                    </span>
                    <span className="font-mono-tabular font-semibold text-[#575B61] shrink-0">
                      {formatDurationHuman(result.timelineComparison.beforeMonths)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#F3F2EE] overflow-hidden">
                    <motion.div
                      initial={false}
                      animate={{ width: `${beforePct}%` }}
                      transition={MOTION.smooth}
                      className="h-full rounded-full bg-[#CFCBC2]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="font-medium text-[#111315]">
                      Under BAAJA{' '}
                      <span className="font-normal text-[#666A70]">
                        ({result.timelineComparison.afterLabel})
                      </span>
                    </span>
                    <span
                      className="font-mono-tabular font-semibold shrink-0"
                      style={{ color: tone.bar }}
                    >
                      {formatDurationHuman(result.timelineComparison.afterMonths)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#F3F2EE] overflow-hidden">
                    <motion.div
                      initial={false}
                      animate={{ width: `${afterPct}%` }}
                      transition={MOTION.smooth}
                      className="h-full rounded-full"
                      style={{ backgroundColor: tone.bar }}
                    />
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#666A70] leading-relaxed">
                {result.timelineComparison.note}
              </p>
            </div>

            {/* Plain-English Takeaways ("What changes in practice") */}
            <div className="p-6 border-b border-[#EFECE6] space-y-3.5">
              <h4 className="text-xs font-semibold text-[#111315]">
                What changes in practice
              </h4>

              <ul className="space-y-3">
                {result.keyRules.map((rule) => (
                  <li key={rule.title} className="flex items-start gap-2.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: tone.dot }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-[13px] font-medium text-[#111315]">
                          {rule.title}
                        </span>
                        <span className="font-mono-tabular text-[10.5px] text-[#8A8E94]">
                          {rule.timing}
                        </span>
                      </div>
                      <p className="text-xs text-[#666A70] mt-0.5 leading-relaxed">
                        {rule.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Real Tracked Examples */}
            {matchedProjects.length > 0 && (
              <div className="p-6 border-b border-[#EFECE6] space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-xs font-semibold text-[#111315]">
                    Similar tracked U.S. projects
                  </h4>
                  <span className="text-[11px] text-[#8A8E94]">
                    Click to inspect full dossier
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {matchedProjects.map((project) => {
                    const impactMeta = IMPACT_META[project.impactType];
                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => onSelectProject(project)}
                        className="group text-left p-3 rounded-xl bg-[#FAFAF8] border border-[#EAE8E2] hover:border-[#0F766E]/45 hover:bg-white transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: impactMeta.color }}
                          />
                          <span className="text-xs font-medium text-[#111315] group-hover:text-[#0F766E] truncate transition-colors">
                            {project.name}
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[10.5px] text-[#8A8E94] mt-1 pl-3 truncate">
                          {project.states.join(', ')} · {impactMeta.shortLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Collapsible Legal Citations (keeps main view clean & jargon-free) */}
            <div className="px-6 py-4 border-b border-[#EFECE6]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#8A8E94] mr-1">
                    Statutes:
                  </span>
                  {result.statuteIds.map((statuteId) => (
                    <StatuteHoverPill
                      key={statuteId}
                      statuteId={statuteId}
                      onSelectStatute={onSelectStatute}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowCitations((prev) => !prev)}
                  className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
                >
                  {showCitations ? 'Hide details' : 'Show statute details'}
                </button>
              </div>

              <AnimatePresence initial={false}>
                {showCitations && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={MOTION.gentle}
                    className="overflow-hidden"
                  >
                    <div className="divide-y divide-[#EFECE6] pt-3 mt-3 border-t border-[#EFECE6]">
                      {result.statuteIds.map((statuteId) => {
                        const statute = STATUTES[statuteId];
                        if (!statute) return null;
                        return (
                          <button
                            key={statute.id}
                            type="button"
                            onClick={() => onSelectStatute(statute.citation)}
                            className="w-full py-2.5 flex items-baseline justify-between gap-4 text-left hover:bg-[#FAFAF8] px-2 -mx-2 rounded-lg transition-colors group cursor-pointer"
                          >
                            <div className="min-w-0">
                              <span className="font-mono-tabular text-xs font-semibold text-[#111315] group-hover:text-[#0F766E] transition-colors">
                                {statute.citation}
                              </span>
                              <span className="text-xs text-[#666A70] ml-2">
                                {statute.title}
                              </span>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-[#8A8E94] group-hover:text-[#0F766E] shrink-0 transition-colors" />
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Quiet Footer CTA */}
            <div className="px-6 py-4 bg-[#FAFAF8] flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-[#8A8E94]">
                Grounded in enacted {LAW_METADATA.publicLaw}; informational estimate, not
                legal advice.
              </p>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={MOTION.snappy}
                onClick={handleAskScenario}
                className="px-4 py-2 rounded-xl bg-[#111315] text-white text-xs font-medium hover:bg-[#1F2328] transition-colors cursor-pointer"
              >
                Ask AI about this scenario
              </motion.button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
};
