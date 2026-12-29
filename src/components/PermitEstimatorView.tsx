import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  RotateCcw,
  Scale,
  Sparkles,
} from 'lucide-react';
import {
  IMPACT_META,
  LAW_METADATA,
  STATUTES,
  type EnrichedProject,
} from '../../shared/baajaCatalog';
import {
  NEXUS_OPTIONS,
  SECTOR_OPTIONS,
  STAGE_OPTIONS,
  evaluateBaajaProject,
  type EstimatorBadge,
  type EstimatorInput,
  type EstimatorNexus,
  type EstimatorSector,
  type EstimatorStage,
} from '../../shared/baajaEstimator';
import { MOTION } from '../lib/motion';
import { AnimatedNumber, StatuteHoverPill } from './ui/Primitives';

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
    60
  );
  const beforePct = Math.min(
    100,
    Math.max(8, (result.timelineComparison.beforeMonths / maxMonths) * 100)
  );
  const afterPct = Math.min(
    100,
    Math.max(8, (result.timelineComparison.afterMonths / maxMonths) * 100)
  );
  const monthsSaved = Math.max(
    0,
    result.timelineComparison.beforeMonths - result.timelineComparison.afterMonths
  );

  const isDefault =
    sector === DEFAULT_INPUT.sector &&
    nexus === DEFAULT_INPUT.nexus &&
    stage === DEFAULT_INPUT.stage;

  const selectedSectorLabel =
    SECTOR_OPTIONS.find((o) => o.id === sector)?.label ?? sector;
  const selectedNexusLabel =
    NEXUS_OPTIONS.find((o) => o.id === nexus)?.label ?? nexus;
  const selectedStageLabel =
    STAGE_OPTIONS.find((o) => o.id === stage)?.label ?? stage;

  const handleReset = () => {
    setSector(DEFAULT_INPUT.sector);
    setNexus(DEFAULT_INPUT.nexus);
    setStage(DEFAULT_INPUT.stage);
  };

  const handleAskScenario = () => {
    const citations = result.statuteIds
      .map((id) => STATUTES[id]?.citation)
      .filter(Boolean)
      .join(', ');
    const question = `How does BAAJA (${LAW_METADATA.publicLaw}) apply to a ${selectedSectorLabel} project with "${selectedNexusLabel}" federal nexus currently in "${selectedStageLabel}" stage? Explain the practical permitting pathway, key deadlines, and risks under ${citations}.`;
    onAskAi(question);
  };

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#EFECE6]">
        <div>
          <h2 className="font-serif-editorial text-2xl font-medium text-[#111315]">
            Does BAAJA Apply? Permitting &amp; Timeline Estimator
          </h2>
          <p className="text-sm text-[#666A70] mt-1 max-w-2xl">
            Configure a project’s sector, federal nexus, and review stage to map
            enacted {LAW_METADATA.publicLaw} rules, statutory timelines, and
            litigation protections.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!isDefault && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={MOTION.snappy}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#575B61] hover:text-[#111315] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </motion.button>
          )}
          <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#8A8E94] px-2.5 py-1 rounded-full bg-[#F8F8F6] border border-[#EFECE6]">
            <Scale className="w-3 h-3 text-[#0F766E]" />
            Enacted P.L. 119-155
          </span>
        </div>
      </header>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: 3-Group Compact Selector */}
        <div className="lg:col-span-5 space-y-6">
          {/* Group 1: Sector */}
          <section className="space-y-2.5" aria-labelledby="estimator-sector-label">
            <div className="flex items-baseline justify-between">
              <h3
                id="estimator-sector-label"
                className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[#8A8E94]"
              >
                01 · Project Sector
              </h3>
              <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
                {SECTOR_OPTIONS.length} sectors
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {SECTOR_OPTIONS.map((option) => {
                const active = sector === option.id;
                return (
                  <motion.button
                    key={option.id}
                    type="button"
                    whileTap={{ scale: 0.985 }}
                    transition={MOTION.snappy}
                    onClick={() => setSector(option.id)}
                    aria-pressed={active}
                    className={`relative text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#111315] text-[#111315]'
                        : 'border-[#EFECE6] bg-white hover:bg-[#FAFAF8] hover:border-[#E0DDD4] text-[#4B5056]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="estimator-sector-active"
                        transition={MOTION.morph}
                        className="absolute inset-0 rounded-xl bg-[#F8F8F6] -z-10"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs leading-snug ${
                          active ? 'font-semibold text-[#111315]' : 'font-medium'
                        }`}
                      >
                        {option.label}
                      </span>
                      {active && (
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: tone.dot }}
                        />
                      )}
                    </div>
                    <p className="text-[11px] text-[#8A8E94] mt-0.5 leading-snug">
                      {option.shortHint}
                    </p>
                  </motion.button>
                );
              })}
            </div>
          </section>

          {/* Group 2: Federal Nexus */}
          <section className="space-y-2.5" aria-labelledby="estimator-nexus-label">
            <h3
              id="estimator-nexus-label"
              className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[#8A8E94]"
            >
              02 · Federal Nexus
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {NEXUS_OPTIONS.map((option) => {
                const active = nexus === option.id;
                return (
                  <motion.button
                    key={option.id}
                    type="button"
                    whileTap={{ scale: 0.985 }}
                    transition={MOTION.snappy}
                    onClick={() => setNexus(option.id)}
                    aria-pressed={active}
                    className={`relative text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#111315] text-[#111315]'
                        : 'border-[#EFECE6] bg-white hover:bg-[#FAFAF8] hover:border-[#E0DDD4] text-[#4B5056]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="estimator-nexus-active"
                        transition={MOTION.morph}
                        className="absolute inset-0 rounded-xl bg-[#F8F8F6] -z-10"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs leading-snug ${
                          active ? 'font-semibold text-[#111315]' : 'font-medium'
                        }`}
                      >
                        {option.label}
                      </span>
                      {active && (
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: tone.dot }}
                        />
                      )}
                    </div>
                    <p className="text-[11px] text-[#8A8E94] mt-0.5 leading-snug">
                      {option.shortHint}
                    </p>
                  </motion.button>
                );
              })}
            </div>
          </section>

          {/* Group 3: Current Stage */}
          <section className="space-y-2.5" aria-labelledby="estimator-stage-label">
            <h3
              id="estimator-stage-label"
              className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[#8A8E94]"
            >
              03 · Current Review Stage
            </h3>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F8F8F6] border border-[#EFECE6]">
              {STAGE_OPTIONS.map((option) => {
                const active = stage === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setStage(option.id)}
                    aria-pressed={active}
                    className={`relative text-left px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                      active
                        ? 'text-[#111315]'
                        : 'text-[#666A70] hover:text-[#111315]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="estimator-stage-active"
                        transition={MOTION.morph}
                        className="absolute inset-0 rounded-xl bg-white border border-[#E4E1DA] shadow-[0_1px_2px_rgba(17,19,21,0.04)]"
                      />
                    )}
                    <span className="relative z-10 block text-xs font-medium leading-snug">
                      {option.label}
                    </span>
                    <span className="relative z-10 block text-[10.5px] text-[#8A8E94] mt-0.5 leading-snug">
                      {option.shortHint}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Live Statutory Assessment Brief */}
        <div className="lg:col-span-7">
          <article className="rounded-2xl border border-[#EFECE6] bg-white overflow-hidden">
            {/* Brief Top Verdict Section */}
            <div className="p-6 sm:p-7 border-b border-[#EFECE6] bg-[#FAFAF8]/70 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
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
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#575B61] font-mono-tabular">
                    <CalendarClock className="w-3.5 h-3.5 text-[#8A8E94] shrink-0" />
                    <span className="font-semibold text-[#111315]">
                      {result.nextDeadline.dateLabel}
                    </span>
                    <span className="hidden sm:inline text-[#8A8E94]">·</span>
                    <span className="hidden sm:inline truncate max-w-[260px]">
                      {result.nextDeadline.label}
                    </span>
                  </span>
                )}
              </div>

              <motion.h3
                key={`${sector}-${nexus}-${stage}-headline`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={MOTION.gentle}
                className="font-serif-editorial text-xl sm:text-2xl font-medium text-[#111315] leading-snug"
              >
                {result.headline}
              </motion.h3>

              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 pt-1 text-xs">
                <span className="font-mono-tabular uppercase tracking-wider text-[10.5px] text-[#8A8E94]">
                  Review Pathway
                </span>
                <span className="font-medium text-[#111315]">
                  {result.nepaPathway}
                </span>
              </div>

              {result.nextDeadline && (
                <p className="sm:hidden text-[11px] text-[#666A70] leading-snug">
                  Next statutory milestone:{' '}
                  <span className="font-mono-tabular font-medium text-[#111315]">
                    {result.nextDeadline.dateLabel}
                  </span>{' '}
                  — {result.nextDeadline.label}
                </p>
              )}
            </div>

            {/* Animated Before vs. After Timeline Comparison */}
            <div className="p-6 sm:p-7 border-b border-[#EFECE6] space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[#8A8E94]">
                  Indicative Review &amp; Risk Horizon
                </h4>
                {monthsSaved > 0 && (
                  <span className="font-mono-tabular text-xs font-medium text-[#0F766E]">
                    ~<AnimatedNumber value={monthsSaved} /> mos compressed
                  </span>
                )}
              </div>

              <div className="space-y-3.5">
                {/* Pre-BAAJA Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-[#575B61]">
                      Pre-BAAJA ·{' '}
                      <span className="text-[#8A8E94]">
                        {result.timelineComparison.beforeLabel}
                      </span>
                    </span>
                    <span className="font-mono-tabular font-medium text-[#575B61] shrink-0">
                      ~<AnimatedNumber value={result.timelineComparison.beforeMonths} />{' '}
                      mos
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#F3F2EE] overflow-hidden">
                    <motion.div
                      initial={false}
                      animate={{ width: `${beforePct}%` }}
                      transition={MOTION.smooth}
                      className="h-full rounded-full bg-[#CBC7BE]"
                    />
                  </div>
                </div>

                {/* Under BAAJA Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="font-medium text-[#111315]">
                      Under BAAJA ·{' '}
                      <span className="font-normal text-[#575B61]">
                        {result.timelineComparison.afterLabel}
                      </span>
                    </span>
                    <span
                      className="font-mono-tabular font-semibold shrink-0"
                      style={{ color: tone.bar }}
                    >
                      ~<AnimatedNumber value={result.timelineComparison.afterMonths} />{' '}
                      mos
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

              <p className="text-xs text-[#666A70] leading-relaxed pt-1">
                {result.timelineComparison.note}
              </p>
            </div>

            {/* Key Statutory Rules Checklist */}
            <div className="p-6 sm:p-7 border-b border-[#EFECE6] space-y-4">
              <div className="flex items-baseline justify-between">
                <h4 className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[#8A8E94]">
                  Applicable Statutory Rules
                </h4>
                <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
                  {result.keyRules.length} provisions
                </span>
              </div>

              <ul className="space-y-3.5">
                {result.keyRules.map((rule) => (
                  <li key={rule.title} className="flex items-start gap-3">
                    <CheckCircle2
                      className="w-4 h-4 mt-0.5 shrink-0"
                      style={{ color: tone.dot }}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-[#111315] leading-snug">
                          {rule.title}
                        </span>
                        <span className="font-mono-tabular text-[10.5px] text-[#8A8E94] px-2 py-0.5 rounded-md bg-[#F8F8F6] border border-[#EFECE6]">
                          {rule.timing}
                        </span>
                      </div>
                      <p className="text-xs text-[#666A70] leading-relaxed">
                        {rule.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Governing Statutes */}
            <div className="p-6 sm:p-7 border-b border-[#EFECE6] space-y-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[#8A8E94]">
                  Governing Enacted Statutes
                </h4>
                <span className="text-[11px] text-[#8A8E94]">
                  Hover to inspect · click to filter projects
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {result.statuteIds.map((statuteId) => (
                  <StatuteHoverPill
                    key={statuteId}
                    statuteId={statuteId}
                    onSelectStatute={onSelectStatute}
                  />
                ))}
              </div>

              <div className="divide-y divide-[#EFECE6] border-t border-[#EFECE6] pt-1">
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
            </div>

            {/* Matching Flagship Projects */}
            {matchedProjects.length > 0 && (
              <div className="p-6 sm:p-7 border-b border-[#EFECE6] space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[#8A8E94]">
                    Matching Tracked Flagship Projects
                  </h4>
                  <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
                    {matchedProjects.length} examples
                  </span>
                </div>

                <div className="divide-y divide-[#EFECE6] border border-[#EFECE6] rounded-xl overflow-hidden bg-[#FAFAF8]/50">
                  {matchedProjects.map((project) => {
                    const impactMeta = IMPACT_META[project.impactType];
                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => onSelectProject(project)}
                        className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-white transition-colors group cursor-pointer"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: impactMeta.color }}
                            />
                            <span className="text-sm font-medium text-[#111315] group-hover:text-[#0F766E] truncate transition-colors">
                              {project.name}
                            </span>
                          </div>
                          <p className="text-xs text-[#666A70] truncate pl-3.5">
                            {project.locationLabel} · {project.scale}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="hidden sm:inline font-mono-tabular text-[10.5px] text-[#8A8E94]">
                            {impactMeta.shortLabel}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#8A8E94] group-hover:text-[#0F766E] transition-colors" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer Action Strip */}
            <div className="px-6 py-4 sm:px-7 bg-[#FAFAF8] flex flex-wrap items-center justify-between gap-4">
              <p className="text-[11px] text-[#8A8E94] leading-snug max-w-sm">
                Informational statutory estimator grounded in enacted{' '}
                {LAW_METADATA.publicLaw}; not legal advice.
              </p>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={MOTION.snappy}
                onClick={handleAskScenario}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111315] text-white text-xs font-medium hover:bg-[#1F2328] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#5EEAD4]" />
                <span>Ask AI about this scenario</span>
              </motion.button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
};
