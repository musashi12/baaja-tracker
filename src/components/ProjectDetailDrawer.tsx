import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, ExternalLink } from 'lucide-react';
import {
  IMPACT_META,
  STATUTES,
  type EnrichedProject,
} from '../../shared/baajaCatalog';
import {
  formatBillionsRange,
  formatJobsRange,
  formatUsdCompact,
  getProjectEconomics,
} from '../../shared/baajaEconomics';
import { MOTION } from '../lib/motion';
import { buildShareUrl } from '../lib/urlState';
import { CopyButton, HoverExplain } from './ui/Primitives';

interface ProjectDetailDrawerProps {
  project: EnrichedProject | null;
  onClose: () => void;
  onAskAi?: (project: EnrichedProject) => void;
  onNotify?: (title: string, detail?: string) => void;
  apiBase?: string;
}

export const ProjectDetailDrawer: React.FC<ProjectDetailDrawerProps> = ({
  project,
  onClose,
  onAskAi,
  onNotify,
  apiBase = '',
}) => {
  const [linkCopied, setLinkCopied] = useState(false);
  const [showMethodology, setShowMethodology] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setLinkCopied(false);
    setShowMethodology(false);
    if (copyTimerRef.current) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, [project?.id]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, onClose]);

  const handleCopyShareLink = async () => {
    if (!project) return;
    const url = buildShareUrl({ tab: 'projects', project: project.id });
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      onNotify?.('Link copied', project.name);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      // Clipboard unavailable in insecure contexts
    }
  };

  const normalizedBase = apiBase.replace(/\/$/, '');
  const projectRssHref = project
    ? `${normalizedBase}/api/feed.xml?project=${encodeURIComponent(project.id)}`
    : '';
  const economics = project ? getProjectEconomics(project) : null;
  const totalAwardsUsd = project?.federalAwards?.reduce(
    (sum, a) => sum + a.awardAmount,
    0
  );

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          key="project-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex justify-end bg-[#111315]/24 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.aside
            key={project.id}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={MOTION.smooth}
            className="w-full max-w-lg bg-white h-full shadow-[-16px_0_48px_rgba(17,19,21,0.12)] border-l border-[#E6E4DD] flex flex-col"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Details for ${project.name}`}
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#EFECE6] flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#666A70]">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: IMPACT_META[project.impactType].color }}
                  />
                  <span className="font-medium text-[#111315]">
                    {IMPACT_META[project.impactType].label}
                  </span>
                  <span>·</span>
                  <span>{project.subSector}</span>
                </div>
                <h2 className="font-serif-editorial text-2xl font-medium text-[#111315] mt-1.5 leading-snug">
                  {project.name}
                </h2>
                <p className="text-xs text-[#666A70] mt-1">
                  {project.sponsor} · {project.locationLabel}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  transition={MOTION.snappy}
                  onClick={handleCopyShareLink}
                  aria-label={linkCopied ? 'Link copied' : `Copy link to ${project.name}`}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    linkCopied
                      ? 'border-[#0F766E]/25 bg-[#0F766E]/[0.08] text-[#0F766E]'
                      : 'border-[#E6E4DD] bg-white text-[#575B61] hover:text-[#111315] hover:bg-[#F8F8F6]'
                  }`}
                >
                  {linkCopied ? 'Copied' : 'Share'}
                </motion.button>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-[#666A70] hover:text-[#111315] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                  aria-label="Close panel"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto editorial-scroll px-6 py-6 space-y-7">
              {/* Clean Key-Value Strip */}
              <div className="grid grid-cols-2 gap-y-4 gap-x-6 pb-6 border-b border-[#EFECE6] text-xs">
                <div>
                  <div className="text-[#8A8E94]">Scale / Capacity</div>
                  <div className="font-medium text-[#111315] mt-0.5">{project.scale}</div>
                </div>
                <div>
                  <div className="text-[#8A8E94]">Federal Lead</div>
                  <div className="font-medium text-[#111315] mt-0.5">
                    {project.leadAgency} ({project.registryProgram})
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#8A8E94]">Status (Dec 2026)</span>
                    {project.docketOrId && (
                      <CopyButton
                        value={project.docketOrId}
                        label={`Docket ${project.docketOrId}`}
                        onCopied={() =>
                          onNotify?.('Copied docket ID', project.docketOrId)
                        }
                      />
                    )}
                  </div>
                  <div className="text-[#111315] mt-0.5 leading-relaxed">
                    {project.currentStatus}
                  </div>
                </div>
              </div>

              {/* BAAJA Impact Explanation */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8E94]">
                    How BAAJA (P.L. 119-155) Affects This Project
                  </h3>
                  {onAskAi && (
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      transition={MOTION.snappy}
                      type="button"
                      onClick={() => onAskAi(project)}
                      className="px-2.5 py-1 rounded-full bg-[#0F766E]/[0.08] text-[#0F766E] text-[11px] font-medium hover:bg-[#0F766E]/[0.15] transition-colors cursor-pointer"
                    >
                      Ask AI
                    </motion.button>
                  )}
                </div>
                <p className="text-sm text-[#111315] leading-relaxed">
                  {project.baajaMechanism}
                </p>
              </div>

              {/* Before vs After */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#F8F8F6] border border-[#ECEBE6]">
                  <div className="text-[11px] font-medium text-[#8A8E94] mb-1">
                    Before BAAJA
                  </div>
                  <p className="text-xs text-[#4B5056] leading-relaxed">
                    {project.beforeAfter.before}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0F766E]/[0.045] border border-[#0F766E]/20">
                  <div className="text-[11px] font-medium text-[#0F766E] mb-1">
                    Under BAAJA
                  </div>
                  <p className="text-xs text-[#111315] leading-relaxed">
                    {project.beforeAfter.after}
                  </p>
                </div>
              </div>

              {/* Project CapEx & Illustrative Sensitivity */}
              {economics && (
                <div className="rounded-xl bg-[#FAFAF8] border border-[#ECEAE4] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8E94]">
                      Project CapEx &amp; Modeled Context
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowMethodology((v) => !v)}
                      className="text-[11px] font-medium text-[#0F766E] hover:underline cursor-pointer"
                    >
                      {showMethodology ? 'Hide methodology' : 'Methodology'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <div className="text-[11px] text-[#8A8E94]">Project CapEx</div>
                      <div className="font-mono-tabular text-sm font-semibold text-[#111315] mt-0.5">
                        <HoverExplain
                          side="top"
                          align="left"
                          widthClass="w-72"
                          content={
                            <div className="space-y-1.5 text-[11px] leading-relaxed">
                              <div className="font-semibold text-[#111315]">
                                {economics.capexBasis === 'reported'
                                  ? 'Publicly Disclosed CapEx'
                                  : 'Federal Sector Benchmark CapEx'}
                              </div>
                              <p className="text-[#575B61]">
                                <span className="font-medium text-[#111315]">Source: </span>
                                {economics.capexSource}
                              </p>
                              <p className="text-[#666A70]">
                                Direct capital investment for {project.scale}.
                              </p>
                            </div>
                          }
                        >
                          {formatBillionsRange(economics.capexLowB, economics.capexHighB)}
                        </HoverExplain>
                      </div>
                      <div className="text-[10.5px] text-[#666A70] mt-0.5">
                        {economics.capexBasis === 'reported' ? 'Disclosed' : 'Benchmarked'}
                      </div>
                    </div>

                    <div className="border-l border-[#ECEAE4] pl-3">
                      <div className="text-[11px] text-[#8A8E94]">
                        {project.impactType === 'new-rules'
                          ? '§2107 Tariff Rule'
                          : 'Delay Sensitivity'}
                      </div>
                      <div
                        className={`font-mono-tabular text-sm font-semibold mt-0.5 ${
                          economics.baajaValueHighB > 0
                            ? 'text-[#0F766E]'
                            : 'text-[#666A70]'
                        }`}
                      >
                        <HoverExplain
                          side="top"
                          align="center"
                          widthClass="w-72"
                          content={
                            <div className="space-y-1.5 text-[11px] leading-relaxed">
                              <div className="font-semibold text-[#111315]">
                                {economics.baajaValueLabel}
                              </div>
                              <p className="text-[#575B61]">
                                {economics.methodologyNote}
                              </p>
                            </div>
                          }
                        >
                          {project.impactType === 'new-rules'
                            ? 'Pending rule'
                            : project.impactType === 'benchmark'
                            ? 'Baseline'
                            : formatBillionsRange(
                                economics.baajaValueLowB,
                                economics.baajaValueHighB
                              )}
                        </HoverExplain>
                      </div>
                      <div className="text-[10.5px] text-[#666A70] mt-0.5 leading-tight">
                        {project.impactType === 'new-rules'
                          ? 'NOPR Mar 3, 2027'
                          : project.impactType === 'benchmark'
                          ? 'Pre-BAAJA 2026'
                          : 'Modeled · not verified'}
                      </div>
                    </div>

                    <div className="border-l border-[#ECEAE4] pl-3">
                      <div className="text-[11px] text-[#8A8E94]">Est. Jobs</div>
                      <div className="font-mono-tabular text-sm font-semibold text-[#111315] mt-0.5">
                        <HoverExplain
                          side="top"
                          align="right"
                          widthClass="w-72"
                          content={
                            <div className="space-y-1.5 text-[11px] leading-relaxed">
                              <div className="font-semibold text-[#111315]">
                                Direct Construction &amp; O&amp;M Jobs
                              </div>
                              <p className="text-[#575B61]">
                                Modeled from CapEx using published DOE USEER, BLS, and NREL
                                JEDI sector multipliers per $1B invested.
                              </p>
                              <div className="pt-1 border-t border-[#EFECE6] font-mono-tabular text-[10.5px] text-[#111315]">
                                {formatJobsRange(
                                  economics.constructionJobsLow,
                                  economics.constructionJobsHigh
                                )}{' '}
                                construction job-yrs ·{' '}
                                {formatJobsRange(
                                  economics.permanentJobsLow,
                                  economics.permanentJobsHigh
                                )}{' '}
                                permanent O&amp;M
                              </div>
                            </div>
                          }
                        >
                          {formatJobsRange(
                            economics.constructionJobsLow,
                            economics.constructionJobsHigh
                          )}
                        </HoverExplain>
                      </div>
                      <div className="text-[10.5px] text-[#666A70] mt-0.5">
                        job-yrs · {formatJobsRange(economics.permanentJobsLow, economics.permanentJobsHigh)} O&amp;M
                      </div>
                    </div>
                  </div>

                  {showMethodology && (
                    <div className="pt-3 border-t border-[#ECEAE4] space-y-1.5 text-[11px] text-[#575B61] leading-relaxed">
                      <div>
                        <span className="font-medium text-[#111315]">CapEx source: </span>
                        {economics.capexSource}
                      </div>
                      <div>
                        <span className="font-medium text-[#111315]">
                          {economics.baajaValueLabel}:{' '}
                        </span>
                        {economics.methodologyNote}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Live FAST-41 Permitting Dashboard Milestones */}
              {project.fast41 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8E94]">
                      Live FAST-41 Permitting Dashboard
                    </h3>
                    <span className="font-mono-tabular text-[11px] text-[#0F766E]">
                      {project.fast41.status} · {project.fast41.completedMilestones}/
                      {project.fast41.totalMilestones} milestones
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white border border-[#ECEBE6] space-y-2.5 text-xs">
                    {project.fast41.totalMilestones > 0 && (
                      <div className="h-1.5 w-full rounded-full bg-[#F1EFEA] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0F766E]"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (project.fast41.completedMilestones /
                                  project.fast41.totalMilestones) *
                                  100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    )}

                    <div className="space-y-1.5 text-[11.5px]">
                      {project.fast41.nextMilestone && (
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-[#666A70] truncate">
                            Next: <span className="text-[#111315]">{project.fast41.nextMilestone.name}</span>
                          </span>
                          <span className="font-mono-tabular text-[#0F766E] shrink-0">
                            {project.fast41.nextMilestone.targetDate}
                          </span>
                        </div>
                      )}
                      {project.fast41.latestActualMilestone && (
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-[#666A70] truncate">
                            Completed: <span className="text-[#575B61]">{project.fast41.latestActualMilestone.name}</span>
                          </span>
                          <span className="font-mono-tabular text-[#8A8E94] shrink-0">
                            {project.fast41.latestActualMilestone.actualDate}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="pt-1.5 border-t border-[#F1EFEA] flex items-center justify-between text-[11px] text-[#8A8E94]">
                      <span>Lead: {project.fast41.leadAgency}</span>
                      <a
                        href={project.fast41.dashboardUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline"
                      >
                        permits.performance.gov
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {/* Live Federal Funding (USAspending.gov) */}
              {project.federalAwards && project.federalAwards.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8E94]">
                      Federal Grants &amp; Loans (USAspending.gov)
                    </h3>
                    {totalAwardsUsd ? (
                      <span className="font-mono-tabular text-[11px] font-medium text-[#0F766E]">
                        {formatUsdCompact(totalAwardsUsd)} verified
                      </span>
                    ) : null}
                  </div>
                  <div className="divide-y divide-[#EFECE6] border border-[#ECEBE6] rounded-xl overflow-hidden">
                    {project.federalAwards.map((award) => (
                      <a
                        key={award.awardId}
                        href={award.awardUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block p-3.5 bg-white hover:bg-[#FAFAF8] transition-colors group"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono-tabular font-semibold text-[#111315]">
                            {formatUsdCompact(award.awardAmount)}
                          </span>
                          <span className="font-mono-tabular text-[#8A8E94]">
                            {award.awardingAgency}
                            {award.startDate ? ` · ${award.startDate}` : ''}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#111315] group-hover:text-[#0F766E] mt-1 line-clamp-2 leading-snug">
                          {award.description || award.recipientName}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-[#8A8E94]">
                          <span className="truncate">{award.recipientName}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-60 group-hover:opacity-100" />
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Federal Register Filings (Cron-Synced) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8E94]">
                    Official Federal Register Filings
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#0F766E]">
                    {project.liveFilings.length > 0
                      ? `${project.liveFilings.length} synced`
                      : 'Monitored via cron'}
                  </span>
                </div>
                {project.liveFilings.length > 0 && (
                  <p className="text-[11px] text-[#8A8E94] leading-snug">
                    Publication dates can lag underlying filings (e.g., pre-enactment actions
                    published in Dec 2026). Listing a notice does not imply BAAJA caused it.
                  </p>
                )}

                {project.liveFilings.length === 0 ? (
                  <p className="text-xs text-[#666A70] bg-[#F8F8F6] border border-[#ECEBE6] rounded-xl p-3.5">
                    No recent project-titled Federal Register notices matched yet. Covered
                    under broader {project.leadAgency} rulemaking updates in the Federal Feed.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EFECE6] border border-[#ECEBE6] rounded-xl overflow-hidden">
                    {project.liveFilings.map((filing) => {
                      const isPreBaaja = filing.publicationDate < '2026-12-03';
                      return (
                      <div
                        key={filing.documentNumber}
                        className="p-3.5 bg-white hover:bg-[#FAFAF8] transition-colors group"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#666A70]">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular font-medium text-[#111315]">
                              {filing.publicationDate}
                            </span>
                            <span
                              className={`font-mono-tabular text-[10px] px-1.5 py-0.5 rounded ${
                                isPreBaaja
                                  ? 'bg-[#F3F2EE] text-[#666A70]'
                                  : 'bg-[#0F766E]/[0.08] text-[#0F766E]'
                              }`}
                            >
                              {isPreBaaja ? 'Pre-BAAJA' : 'Published post-Dec 3'}
                            </span>
                          </div>
                          <CopyButton
                            value={`FR ${filing.documentNumber}`}
                            label={`FR ${filing.documentNumber}`}
                            onCopied={() =>
                              onNotify?.('Copied citation', `FR ${filing.documentNumber}`)
                            }
                          />
                        </div>
                        <a
                          href={filing.htmlUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block text-xs font-medium text-[#111315] group-hover:text-[#0F766E] mt-1 leading-snug"
                        >
                          {filing.title}
                        </a>
                        <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] text-[#8A8E94]">
                          <span className="truncate">{filing.agency}</span>
                          <a
                            href={filing.htmlUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 text-[#575B61] hover:text-[#0F766E] shrink-0"
                          >
                            <span>Notice</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Live Federal Court Cases (CourtListener) */}
              {project.courtCases && project.courtCases.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8E94]">
                      Federal Litigation (CourtListener)
                    </h3>
                    <span className="font-mono-tabular text-[11px] text-[#0F766E]">
                      {project.courtCases.length} rulings
                    </span>
                  </div>
                  <div className="divide-y divide-[#EFECE6] border border-[#ECEBE6] rounded-xl overflow-hidden">
                    {project.courtCases.map((c) => (
                      <a
                        key={c.id}
                        href={c.absoluteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block p-3.5 bg-white hover:bg-[#FAFAF8] transition-colors group"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#666A70]">
                          <span className="font-mono-tabular font-medium text-[#111315]">
                            {c.dateFiled || 'Filed'}
                          </span>
                          <span className="font-mono-tabular truncate">
                            {c.docketNumber}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#111315] group-hover:text-[#0F766E] mt-1 leading-snug">
                          {c.caseName}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] text-[#8A8E94]">
                          <span className="truncate">{c.court}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-60 group-hover:opacity-100" />
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Applicable Provisions */}
              <div className="space-y-2.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8E94]">
                  Governing Statutory Sections
                </h3>
                <div className="space-y-2">
                  {project.statutes.map((id) => {
                    const st = STATUTES[id];
                    if (!st) return null;
                    return (
                      <div
                        key={st.id}
                        className="p-3.5 rounded-xl bg-[#F8F8F6] border border-[#ECEBE6]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-xs font-semibold text-[#0F766E]">
                            {st.citation}
                          </span>
                          <span className="text-[11px] text-[#8A8E94]">
                            {st.effectiveTiming}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#111315] mt-1">
                          {st.title}
                        </p>
                        <p className="text-xs text-[#575B61] mt-1 leading-relaxed">
                          {st.summary}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 border-t border-[#EFECE6] bg-[#FAFAF8] flex items-center justify-between gap-3 text-xs text-[#666A70]">
              <span className="truncate">Source: {project.sourceLabel}</span>
              <div className="flex items-center gap-3 shrink-0">
                <a
                  href={projectRssHref}
                  target="_blank"
                  rel="noreferrer"
                  title={`Follow RSS filings for ${project.name}`}
                  className="text-[#575B61] hover:text-[#0F766E] transition-colors"
                >
                  Follow RSS
                </a>
                <span className="text-[#D4D2CB]">·</span>
                <a
                  href={project.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline"
                >
                  Official portal
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
