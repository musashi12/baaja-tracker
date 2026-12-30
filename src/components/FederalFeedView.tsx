import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { RefreshCw, ExternalLink, ArrowUpRight } from 'lucide-react';
import type {
  EnrichedProject,
  FederalFiling,
  SyncStatus,
} from '../../shared/baajaCatalog';
import { MOTION } from '../lib/motion';
import { AnimatedNumber, ExpandableText, TextShimmer } from './ui/Primitives';

interface FederalFeedViewProps {
  feed: FederalFiling[];
  projects: EnrichedProject[];
  sync: SyncStatus;
  isLoading?: boolean;
  onSyncNow: () => void;
  onSelectProject: (project: EnrichedProject) => void;
}

const AGENCY_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'federal energy regulatory', label: 'FERC' },
  { id: 'environmental protection', label: 'EPA EIS' },
  { id: 'nuclear regulatory', label: 'NRC' },
  { id: 'land management', label: 'BLM' },
  { id: 'ocean energy', label: 'BOEM' },
  { id: 'forest service', label: 'USFS' },
  { id: 'engineers', label: 'USACE' },
  { id: 'energy department', label: 'DOE' },
];

export const FederalFeedView: React.FC<FederalFeedViewProps> = ({
  feed,
  projects,
  sync,
  isLoading = false,
  onSyncNow,
  onSelectProject,
}) => {
  const [agencyFilter, setAgencyFilter] = useState('all');

  const projectMap = useMemo(
    () => Object.fromEntries(projects.map((p) => [p.id, p])),
    [projects]
  );

  const filtered = useMemo(() => {
    if (agencyFilter === 'all') return feed;
    return feed.filter((item) =>
      item.agency.toLowerCase().includes(agencyFilter)
    );
  }, [feed, agencyFilter]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#EFECE6]">
        <div>
          <h2 className="font-serif-editorial text-2xl font-medium text-[#111315]">
            Live Federal Register Filings
          </h2>
          <p className="text-sm text-[#666A70] mt-1">
            Synced every 6 hours from{' '}
            <span className="font-mono-tabular text-xs text-[#111315]">
              federalregister.gov/api/v1
            </span>
            {isLoading ? (
              <>
                {' '}
                · <TextShimmer className="text-xs">Loading live sync…</TextShimmer>
              </>
            ) : sync.lastSyncedAt ? (
              <>
                {' '}
                · Last sync{' '}
                <span className="font-mono-tabular text-xs text-[#111315]">
                  {new Date(sync.lastSyncedAt).toLocaleString()}
                </span>
              </>
            ) : null}
          </p>
          <p className="text-[11px] text-[#8A8E94] mt-1">
            Publication dates can lag underlying actions; appearing here does not imply
            BAAJA caused the action.
          </p>
        </div>

        <motion.button
          whileTap={{ scale: 0.96 }}
          transition={MOTION.snappy}
          onClick={onSyncNow}
          disabled={sync.isSyncing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E4E1DA] bg-white text-xs font-medium text-[#111315] hover:bg-[#F8F8F6] hover:border-[#111315]/25 disabled:opacity-60 transition-colors cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${sync.isSyncing ? 'animate-spin text-[#0F766E]' : ''}`}
          />
          {sync.isSyncing ? <TextShimmer>Syncing…</TextShimmer> : 'Sync now'}
        </motion.button>
      </div>

      {/* Gliding Agency Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F8F8F6] border border-[#ECEAE4]">
          {AGENCY_FILTERS.map((ag) => {
            const active = agencyFilter === ag.id;
            return (
              <button
                key={ag.id}
                onClick={() => setAgencyFilter(ag.id)}
                className={`relative px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-[#575B61] hover:text-[#111315]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="feed-agency-pill"
                    transition={MOTION.morph}
                    className="absolute inset-0 rounded-lg bg-[#111315] shadow-xs"
                  />
                )}
                <span className="relative z-10">{ag.label}</span>
              </button>
            );
          })}
        </div>

        <span className="font-mono-tabular text-xs text-[#8A8E94]">
          <AnimatedNumber value={filtered.length} /> documents
        </span>
      </div>

      {/* Editorial Feed List */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#666A70] border border-[#EFECE6] rounded-2xl bg-[#FAFAF8]">
          {sync.isSyncing ? (
            <TextShimmer>
              Fetching latest filings from the U.S. Federal Register…
            </TextShimmer>
          ) : (
            'No filings match this agency filter yet.'
          )}
        </div>
      ) : (
        <div className="divide-y divide-[#EFECE6] border-t border-b border-[#EFECE6]">
          {filtered.map((item) => {
            const matchedProj = item.matchedProjectId
              ? projectMap[item.matchedProjectId]
              : undefined;
            const isPreBaaja = item.publicationDate < '2026-12-03';

            return (
              <div
                key={item.documentNumber}
                className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-[#FAFAF8] px-3 -mx-3 rounded-xl transition-colors"
              >
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#666A70]">
                    <span className="font-mono-tabular font-medium text-[#111315]">
                      {item.publicationDate}
                    </span>
                    {isPreBaaja && (
                      <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-[#F3F2EE] text-[#666A70]">
                        Pre-BAAJA
                      </span>
                    )}
                    <span>·</span>
                    <span>{item.agency}</span>
                    <span>·</span>
                    <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
                      FR {item.documentNumber}
                    </span>
                    {matchedProj && (
                      <button
                        onClick={() => onSelectProject(matchedProj)}
                        className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#0F766E]/[0.08] text-[11px] font-medium text-[#0F766E] hover:bg-[#0F766E]/[0.15] transition-colors cursor-pointer"
                      >
                        <span>{matchedProj.name}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <a
                    href={item.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-sm font-medium text-[#111315] hover:text-[#0F766E] leading-snug transition-colors"
                  >
                    {item.title}
                  </a>

                  {item.abstract && (
                    <ExpandableText
                      text={item.abstract}
                      className="text-xs text-[#666A70] leading-relaxed"
                    />
                  )}
                </div>

                <a
                  href={item.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#575B61] hover:text-[#0F766E] shrink-0 sm:pt-1 transition-colors"
                >
                  Read notice
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
