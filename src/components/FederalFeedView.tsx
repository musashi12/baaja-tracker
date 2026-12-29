import React, { useMemo, useState } from 'react';
import { RefreshCw, ExternalLink, ArrowUpRight } from 'lucide-react';
import type {
  EnrichedProject,
  FederalFiling,
  SyncStatus,
} from '../../shared/baajaCatalog';

interface FederalFeedViewProps {
  feed: FederalFiling[];
  projects: EnrichedProject[];
  sync: SyncStatus;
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
            Automatically synced every 6 hours from{' '}
            <span className="font-mono-tabular text-xs text-[#111315]">
              federalregister.gov/api/v1
            </span>
            {sync.lastSyncedAt && (
              <>
                {' '}
                · Last sync{' '}
                <span className="font-mono-tabular text-xs text-[#111315]">
                  {new Date(sync.lastSyncedAt).toLocaleString()}
                </span>
              </>
            )}
          </p>
        </div>

        <button
          onClick={onSyncNow}
          disabled={sync.isSyncing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E4DF] bg-white text-xs font-medium text-[#111315] hover:bg-[#F8F8F6] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${sync.isSyncing ? 'animate-spin' : ''}`}
          />
          {sync.isSyncing ? 'Syncing…' : 'Sync now'}
        </button>
      </div>

      {/* Minimal Agency Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {AGENCY_FILTERS.map((ag) => {
          const active = agencyFilter === ag.id;
          return (
            <button
              key={ag.id}
              onClick={() => setAgencyFilter(ag.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#111315] text-white'
                  : 'text-[#575B61] hover:bg-[#F4F3EF] hover:text-[#111315]'
              }`}
            >
              {ag.label}
            </button>
          );
        })}
        <span className="ml-auto font-mono-tabular text-xs text-[#8A8E94]">
          {filtered.length} documents
        </span>
      </div>

      {/* Editorial Feed List */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#666A70] border border-[#EFECE6] rounded-2xl">
          {sync.isSyncing
            ? 'Fetching latest filings from the U.S. Federal Register…'
            : 'No filings match this agency filter yet.'}
        </div>
      ) : (
        <div className="divide-y divide-[#EFECE6] border-t border-b border-[#EFECE6]">
          {filtered.map((item) => {
            const matchedProj = item.matchedProjectId
              ? projectMap[item.matchedProjectId]
              : undefined;

            return (
              <div
                key={item.documentNumber}
                className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-[#FAFAF8] px-2 -mx-2 rounded-lg transition-colors"
              >
                <div className="space-y-1 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#666A70]">
                    <span className="font-mono-tabular font-medium text-[#111315]">
                      {item.publicationDate}
                    </span>
                    <span>·</span>
                    <span>{item.agency}</span>
                    <span>·</span>
                    <span className="font-mono-tabular text-[11px] text-[#8A8E94]">
                      FR {item.documentNumber}
                    </span>
                    {matchedProj && (
                      <button
                        onClick={() => onSelectProject(matchedProj)}
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0F766E] hover:underline cursor-pointer"
                      >
                        {matchedProj.name}
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <a
                    href={item.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-sm font-medium text-[#111315] hover:text-[#0F766E] leading-snug"
                  >
                    {item.title}
                  </a>

                  {item.abstract && (
                    <p className="text-xs text-[#666A70] line-clamp-2 leading-relaxed">
                      {item.abstract}
                    </p>
                  )}
                </div>

                <a
                  href={item.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#575B61] hover:text-[#0F766E] shrink-0 sm:pt-1"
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
