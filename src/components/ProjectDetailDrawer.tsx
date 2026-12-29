import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  ExternalLink,
  FileText,
  ArrowRight,
  Scale,
  Sparkles,
  Link2,
  Check,
  Rss,
} from 'lucide-react';
import {
  IMPACT_META,
  STATUTES,
  type EnrichedProject,
} from '../../shared/baajaCatalog';
import { MOTION } from '../lib/motion';
import { buildShareUrl } from '../lib/urlState';
import { CopyButton } from './ui/Primitives';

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
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setLinkCopied(false);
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    linkCopied
                      ? 'border-[#0F766E]/25 bg-[#0F766E]/[0.08] text-[#0F766E]'
                      : 'border-[#E6E4DD] bg-white text-[#575B61] hover:text-[#111315] hover:bg-[#F8F8F6]'
                  }`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {linkCopied ? (
                      <motion.span
                        key="check"
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.6, opacity: 0 }}
                        transition={MOTION.snappy}
                        className="inline-flex items-center"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="link"
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.6, opacity: 0 }}
                        transition={MOTION.snappy}
                        className="inline-flex items-center"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <span>{linkCopied ? 'Copied' : 'Share'}</span>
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0F766E]/[0.08] text-[#0F766E] text-[11px] font-medium hover:bg-[#0F766E]/[0.15] transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Ask AI</span>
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
                  <div className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] mb-1">
                    <ArrowRight className="w-3 h-3" />
                    Under BAAJA
                  </div>
                  <p className="text-xs text-[#111315] leading-relaxed">
                    {project.beforeAfter.after}
                  </p>
                </div>
              </div>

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

                {project.liveFilings.length === 0 ? (
                  <p className="text-xs text-[#666A70] bg-[#F8F8F6] border border-[#ECEBE6] rounded-xl p-3.5">
                    No recent project-titled Federal Register notices matched yet. Covered
                    under broader {project.leadAgency} rulemaking updates in the Federal Feed.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EFECE6] border border-[#ECEBE6] rounded-xl overflow-hidden">
                    {project.liveFilings.map((filing) => (
                      <div
                        key={filing.documentNumber}
                        className="p-3.5 bg-white hover:bg-[#FAFAF8] transition-colors group"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#666A70]">
                          <span className="font-mono-tabular font-medium text-[#111315]">
                            {filing.publicationDate}
                          </span>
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
                          <span className="inline-flex items-center gap-1 truncate">
                            <FileText className="w-3 h-3 shrink-0" />
                            {filing.agency}
                          </span>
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
                    ))}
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
                          <span className="inline-flex items-center gap-1 truncate">
                            <Scale className="w-3 h-3 shrink-0" />
                            {c.court}
                          </span>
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
                  className="inline-flex items-center gap-1 text-[#575B61] hover:text-[#0F766E] transition-colors"
                >
                  <Rss className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>Follow RSS</span>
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
