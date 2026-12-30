import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, ExternalLink, X } from 'lucide-react';
import {
  IMPACT_META,
  type EnrichedProject,
  type FederalFiling,
  type ImpactType,
  type StateElectricityMetric,
} from '../../shared/baajaCatalog';
import {
  aggregateEconomics,
  formatBillionsRange,
  formatJobsRange,
} from '../../shared/baajaEconomics';
import { HoverExplain } from './ui/Primitives';
import { MOTION } from '../lib/motion';
import { buildShareUrl } from '../lib/urlState';

interface StateSummaryPanelProps {
  stateCode: string;
  stateName: string;
  projects: EnrichedProject[];
  stateRate?: StateElectricityMetric | null;
  onClearState: () => void;
  onSelectProject: (p: EnrichedProject) => void;
  onAskAiAboutState?: (stateName: string) => void;
  onExportCsv?: () => void;
  onNotify?: (title: string, detail?: string) => void;
  apiBase: string;
}

const IMPACT_ORDER: ImpactType[] = [
  'accelerated',
  'protected',
  'new-rules',
  'benchmark',
];

export const StateSummaryPanel: React.FC<StateSummaryPanelProps> = ({
  stateCode,
  stateName,
  projects,
  stateRate,
  onClearState,
  onSelectProject,
  onAskAiAboutState,
  onExportCsv,
  onNotify,
  apiBase,
}) => {
  const [linkCopied, setLinkCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setLinkCopied(false);
    if (copyTimerRef.current) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, [stateCode]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyStateLink = async () => {
    const url = buildShareUrl({ tab: 'projects', state: stateCode });
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      onNotify?.('Link copied', `${stateName} (${stateCode})`);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      // Clipboard unavailable in insecure contexts
    }
  };
  const impactBreakdown = useMemo(() => {
    const counts: Record<ImpactType, number> = {
      accelerated: 0,
      protected: 0,
      'new-rules': 0,
      benchmark: 0,
    };
    for (const p of projects) {
      counts[p.impactType] += 1;
    }
    return IMPACT_ORDER.map((type) => ({
      type,
      count: counts[type],
      meta: IMPACT_META[type],
    })).filter((item) => item.count > 0);
  }, [projects]);

  const stateEcon = useMemo(() => aggregateEconomics(projects), [projects]);

  const latestFilingEntry = useMemo<{
    filing: FederalFiling;
    project: EnrichedProject;
  } | null>(() => {
    let latest: { filing: FederalFiling; project: EnrichedProject } | null = null;
    for (const project of projects) {
      for (const filing of project.liveFilings) {
        if (
          !latest ||
          filing.publicationDate.localeCompare(latest.filing.publicationDate) > 0
        ) {
          latest = { filing, project };
        }
      }
    }
    return latest;
  }, [projects]);

  const normalizedBase = apiBase.replace(/\/$/, '');
  const csvHref = `${normalizedBase}/api/export/projects.csv?state=${encodeURIComponent(
    stateCode
  )}`;
  const rssHref = `${normalizedBase}/api/feed.xml?state=${encodeURIComponent(
    stateCode
  )}`;

  return (
    <motion.section
      initial={{ opacity: 0, y: -8, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.99 }}
      transition={MOTION.smooth}
      aria-label={`${stateName} state summary`}
      className="rounded-2xl bg-[#F8F8F6] border border-[#E6E4DD] px-5 py-4 space-y-3"
    >
      {/* Top Row: State Title, Impact Breakdown & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="font-serif-editorial text-xl font-medium text-[#111315]">
              {stateName}
            </h2>
            <span className="font-mono-tabular text-[11px] font-medium text-[#8A8E94]">
              {stateCode}
            </span>
            <span className="text-[#D4D2CB]">·</span>
            <span className="font-mono-tabular text-xs font-medium text-[#111315]">
              {projects.length}{' '}
              {projects.length === 1 ? 'project' : 'projects'}
            </span>
            {projects.length > 0 && (
              <HoverExplain
                side="bottom"
                align="left"
                widthClass="w-80"
                content={
                  <div className="space-y-2 text-[11px] leading-relaxed">
                    <div className="font-semibold text-[#111315]">
                      {stateName} Tracked Economics ({stateEcon.reportedCount}/
                      {stateEcon.totalCount} reported)
                    </div>
                    <div className="space-y-1 pt-1.5 border-t border-[#EFECE6]">
                      <div className="flex justify-between">
                        <span className="text-[#575B61]">Total CapEx</span>
                        <span className="font-mono-tabular font-medium text-[#111315]">
                          {formatBillionsRange(stateEcon.capexLowB, stateEcon.capexHighB)}
                        </span>
                      </div>
                      {stateEcon.permittingUnlockHighB > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#575B61]">Permitting / Title IV unlock</span>
                          <span className="font-mono-tabular font-medium text-[#0F766E]">
                            {formatBillionsRange(
                              stateEcon.permittingUnlockLowB,
                              stateEcon.permittingUnlockHighB
                            )}
                          </span>
                        </div>
                      )}
                      {stateEcon.ratepayerShieldHighB > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#575B61]">§2107 ratepayer shield</span>
                          <span className="font-mono-tabular font-medium text-[#B45309]">
                            {formatBillionsRange(
                              stateEcon.ratepayerShieldLowB,
                              stateEcon.ratepayerShieldHighB
                            )}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 border-t border-[#EFECE6]">
                        <span className="text-[#575B61]">Est. construction jobs</span>
                        <span className="font-mono-tabular font-medium text-[#111315]">
                          {formatJobsRange(
                            stateEcon.constructionJobsLow,
                            stateEcon.constructionJobsHigh
                          )}{' '}
                          job-yrs
                        </span>
                      </div>
                    </div>
                  </div>
                }
              >
                <span className="font-mono-tabular text-[11px] text-[#575B61]">
                  · {formatBillionsRange(stateEcon.capexLowB, stateEcon.capexHighB)} CapEx
                  {stateEcon.baajaValueHighB > 0 && (
                    <span className="text-[#0F766E]">
                      {' '}
                      ({formatBillionsRange(stateEcon.baajaValueLowB, stateEcon.baajaValueHighB)} est. BAAJA)
                    </span>
                  )}
                </span>
              </HoverExplain>
            )}
            {stateRate &&
              (stateRate.residentialCentsKwh !== null ||
                stateRate.industrialCentsKwh !== null) && (
                <span className="font-mono-tabular text-[11px] text-[#575B61] bg-white border border-[#E5E4DF] px-2 py-0.5 rounded-md">
                  EIA ({stateRate.period}):{' '}
                  {stateRate.residentialCentsKwh !== null
                    ? `${stateRate.residentialCentsKwh.toFixed(1)}¢ res`
                    : ''}
                  {stateRate.residentialCentsKwh !== null &&
                  stateRate.industrialCentsKwh !== null
                    ? ' · '
                    : ''}
                  {stateRate.industrialCentsKwh !== null
                    ? `${stateRate.industrialCentsKwh.toFixed(1)}¢ ind`
                    : ''}
                </span>
              )}
          </div>

          {impactBreakdown.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {impactBreakdown.map(({ type, count, meta }) => (
                <span
                  key={type}
                  className="inline-flex items-center gap-1.5 text-[#575B61]"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span>{meta.shortLabel}</span>
                  <span className="font-mono-tabular font-medium text-[#111315]">
                    {count}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onAskAiAboutState && (
            <motion.button
              whileTap={{ scale: 0.96 }}
              transition={MOTION.snappy}
              type="button"
              onClick={() => onAskAiAboutState(stateName)}
              className="px-3 py-1.5 rounded-lg bg-[#0F766E]/[0.08] border border-[#0F766E]/20 text-xs font-medium text-[#0F766E] hover:bg-[#0F766E]/[0.14] transition-colors cursor-pointer"
            >
              Analyze {stateCode}
            </motion.button>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={MOTION.snappy}
            onClick={handleCopyStateLink}
            aria-label={linkCopied ? 'Link copied' : `Copy link to ${stateName}`}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              linkCopied
                ? 'border-[#0F766E]/25 bg-[#0F766E]/[0.08] text-[#0F766E]'
                : 'border-[#E5E4DF] bg-white text-[#111315] hover:border-[#111315]/25 hover:bg-[#FAFAF8]'
            }`}
          >
            {linkCopied ? 'Copied' : 'Share'}
          </motion.button>
          <a
            href={rssHref}
            target="_blank"
            rel="noreferrer"
            title={`Subscribe to RSS filings for ${stateName}`}
            className="px-2.5 py-1.5 rounded-lg border border-[#E5E4DF] bg-white text-xs font-medium text-[#111315] hover:border-[#111315]/25 hover:bg-[#FAFAF8] transition-colors"
          >
            RSS
          </a>
          <a
            href={csvHref}
            download
            onClick={() => onExportCsv?.()}
            className="px-3 py-1.5 rounded-lg border border-[#E5E4DF] bg-white text-xs font-medium text-[#111315] hover:border-[#111315]/25 hover:bg-[#FAFAF8] transition-colors"
          >
            CSV
          </a>
          <button
            type="button"
            onClick={onClearState}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#666A70] hover:text-[#111315] hover:bg-[#EFECE6]/70 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Most Recent Federal Register Filing */}
      <div className="pt-3 border-t border-[#E8E6DF] flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5 text-xs">
        {latestFilingEntry ? (
          <>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 min-w-0">
              <span className="text-[11px] font-medium text-[#8A8E94] shrink-0">
                Latest filing
              </span>
              <span className="font-mono-tabular font-medium text-[#0F766E] shrink-0">
                {latestFilingEntry.filing.publicationDate}
              </span>
              <a
                href={latestFilingEntry.filing.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#111315] hover:text-[#0F766E] transition-colors truncate max-w-xl"
                title={latestFilingEntry.filing.title}
              >
                <span className="truncate">{latestFilingEntry.filing.title}</span>
                <ExternalLink className="w-3 h-3 shrink-0 text-[#8A8E94]" />
              </a>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
                FR {latestFilingEntry.filing.documentNumber}
              </span>
              <span className="text-[#D4D2CB]">·</span>
              <button
                type="button"
                onClick={() => onSelectProject(latestFilingEntry.project)}
                className="inline-flex items-center gap-0.5 font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                <span>{latestFilingEntry.project.name}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full text-[#666A70]">
            <span>
              No synced Federal Register filings yet for tracked {stateName} projects.
            </span>
            {projects[0] && (
              <button
                type="button"
                onClick={() => onSelectProject(projects[0])}
                className="inline-flex items-center gap-0.5 font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                <span>Inspect {projects[0].name}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>
    </motion.section>
  );
};
