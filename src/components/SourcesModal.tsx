import React, { useEffect } from 'react';
import { X, ExternalLink } from 'lucide-react';
import {
  LAW_METADATA,
  OFFICIAL_SOURCES,
  type SyncStatus,
} from '../../shared/baajaCatalog';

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

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/25 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-[#EAE9E4] rounded-2xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col"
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
            className="p-1.5 rounded-lg text-[#666A70] hover:text-[#111315] hover:bg-[#F3F2EE] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs text-[#4B5056] leading-relaxed">
          <p>
            This tracker maps <strong>{projectCount} verified flagship U.S. projects</strong>{' '}
            across <strong>{stateCount} states</strong> to the enacted statutory sections of{' '}
            <strong>
              {LAW_METADATA.fullName} ({LAW_METADATA.publicLaw})
            </strong>
            , signed December 3, 2026.
          </p>

          <div className="p-3.5 rounded-xl bg-[#F8F8F6] border border-[#ECEBE6] space-y-1">
            <div className="font-medium text-[#111315]">Automated Cron Synchronization</div>
            <div>
              Backend pulls live notices every 6 hours from the official{' '}
              <span className="font-mono-tabular">federalregister.gov/api/v1</span> API,
              matching filings directly to tracked projects and FERC/NRC/BLM/BOEM/USFS dockets.
            </div>
            {sync.lastSyncedAt && (
              <div className="font-mono-tabular text-[11px] text-[#0F766E] pt-1">
                Last synced: {new Date(sync.lastSyncedAt).toLocaleString()} ·{' '}
                {sync.matchedProjectsCount} projects matched · {sync.feedCount} feed filings
              </div>
            )}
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
                  <div className="font-medium text-[#111315] group-hover:text-[#0F766E]">
                    {s.name}
                  </div>
                  <div className="text-[#666A70] mt-0.5">{s.detail}</div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#8A8E94] group-hover:text-[#0F766E] shrink-0 mt-0.5" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
