import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, ExternalLink } from 'lucide-react';
import {
  LAW_METADATA,
  OFFICIAL_SOURCES,
  type SyncStatus,
} from '../../shared/baajaCatalog';
import { ECONOMICS_METHODOLOGY_SUMMARY } from '../../shared/baajaEconomics';
import { MOTION } from '../lib/motion';
import { StatusDot } from './ui/Primitives';

interface SourcesModalProps {
  isOpen: boolean;
  projectCount: number;
  stateCount: number;
  sync: SyncStatus;
  onClose: () => void;
}

export const SourcesModal: React.FC<SourcesModalProps> = ({
  isOpen,
  projectCount,
  stateCount,
  sync,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111315]/25 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={MOTION.smooth}
            className="w-full max-w-xl bg-white border border-[#E4E1DA] rounded-2xl shadow-[0_24px_64px_rgba(17,19,21,0.18)] overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sources-title"
          >
            <div className="px-6 py-4 border-b border-[#EFECE6] flex items-center justify-between">
              <h3
                id="sources-title"
                className="font-serif-editorial text-xl font-medium text-[#111315]"
              >
                Sources &amp; Live Sync Architecture
              </h3>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#666A70] hover:text-[#111315] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto editorial-scroll space-y-5 text-xs text-[#4B5056] leading-relaxed">
              <p>
                This tracker maps <strong>{projectCount} verified flagship U.S. projects</strong>{' '}
                across <strong>{stateCount} states</strong> to the enacted statutory sections of{' '}
                <strong>
                  {LAW_METADATA.fullName} ({LAW_METADATA.publicLaw})
                </strong>
                , signed December 3, 2026.
              </p>

              <div className="p-4 rounded-xl bg-[#F8F8F6] border border-[#ECEBE6] space-y-2.5">
                <div className="font-medium text-[#111315]">Live Connected Sources</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <StatusDot status={sync.isSyncing ? 'syncing' : 'live'} />
                    <span className="text-[#111315] font-medium">Federal Register</span>
                    <span className="font-mono-tabular text-[#666A70]">
                      ({sync.feedCount})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusDot
                      status={
                        (sync.sources?.fast41?.matchedProjects ?? 0) > 0
                          ? 'live'
                          : sync.isSyncing
                          ? 'syncing'
                          : 'fallback'
                      }
                    />
                    <span className="text-[#111315] font-medium">FAST-41 Dashboard</span>
                    <span className="font-mono-tabular text-[#666A70]">
                      ({sync.sources?.fast41?.matchedProjects ?? 0} projects)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusDot
                      status={
                        (sync.sources?.usaSpending?.awardCount ?? 0) > 0
                          ? 'live'
                          : sync.isSyncing
                          ? 'syncing'
                          : 'fallback'
                      }
                    />
                    <span className="text-[#111315] font-medium">USAspending.gov</span>
                    <span className="font-mono-tabular text-[#666A70]">
                      ({sync.sources?.usaSpending?.awardCount ?? 0} awards)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusDot
                      status={sync.sources?.eia.configured ? 'live' : 'inactive'}
                    />
                    <span className="text-[#111315] font-medium">EIA Electricity Rates</span>
                    <span className="font-mono-tabular text-[#666A70]">
                      {sync.sources?.eia.configured
                        ? `(${sync.sources.eia.stateCount} states)`
                        : '(key optional)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusDot
                      status={
                        sync.sources?.courtListener.configured ? 'live' : 'inactive'
                      }
                    />
                    <span className="text-[#111315] font-medium">CourtListener Cases</span>
                    <span className="font-mono-tabular text-[#666A70]">
                      {sync.sources?.courtListener.configured
                        ? `(${sync.sources.courtListener.caseCount})`
                        : '(key optional)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusDot
                      status={sync.sources?.congress.configured ? 'live' : 'inactive'}
                    />
                    <span className="text-[#111315] font-medium">Congress.gov API</span>
                    <span className="font-mono-tabular text-[#666A70]">
                      {sync.sources?.congress.configured
                        ? `(${sync.sources.congress.actionCount})`
                        : '(key optional)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusDot
                      status={sync.sources?.llm.configured ? 'live' : 'fallback'}
                    />
                    <span className="text-[#111315] font-medium">AI Analyst</span>
                    <span className="font-mono-tabular text-[#666A70]">
                      {sync.sources?.llm.configured
                        ? `(${sync.sources.llm.provider})`
                        : '(grounded)'}
                    </span>
                  </div>
                </div>
                {sync.lastSyncedAt && (
                  <div className="font-mono-tabular text-[11px] text-[#0F766E] pt-2 border-t border-[#E6E4DD]">
                    Last synced: {new Date(sync.lastSyncedAt).toLocaleString()} ·{' '}
                    {sync.matchedProjectsCount} projects matched
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#FAFAF8] border border-[#ECEBE6] space-y-2">
                <div className="font-medium text-[#111315]">
                  {ECONOMICS_METHODOLOGY_SUMMARY.title}
                </div>
                <p className="text-[11px] text-[#575B61] leading-relaxed">
                  {ECONOMICS_METHODOLOGY_SUMMARY.conservativePrinciple}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {ECONOMICS_METHODOLOGY_SUMMARY.citations.map((c) => (
                    <span
                      key={c.name}
                      className="font-mono-tabular text-[10.5px] px-2 py-0.5 rounded bg-white border border-[#E6E4DD] text-[#575B61]"
                    >
                      {c.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#EFECE6] border-t border-b border-[#EFECE6]">
                {OFFICIAL_SOURCES.map((s) => (
                  <a
                    key={s.name}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="py-3 flex items-start justify-between gap-3 group"
                  >
                    <div>
                      <div className="font-medium text-[#111315] group-hover:text-[#0F766E] transition-colors">
                        {s.name}
                      </div>
                      <div className="text-[#666A70] mt-0.5">{s.detail}</div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-[#8A8E94] group-hover:text-[#0F766E] shrink-0 mt-0.5 transition-colors" />
                  </a>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
