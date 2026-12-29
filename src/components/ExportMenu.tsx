import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Download, FileCode2, FileSpreadsheet, Rss } from 'lucide-react';

interface ExportMenuProps {
  apiBase: string;
  stateFilter: string | null;
  categoryFilter: string;
  impactFilter: string;
}

export const ExportMenu: React.FC<ExportMenuProps> = ({
  apiBase,
  stateFilter,
  categoryFilter,
  impactFilter,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const { csvUrl, jsonUrl, rssUrl, hasActiveFilter } = useMemo(() => {
    const base = apiBase.replace(/\/$/, '');
    const params = new URLSearchParams();
    if (stateFilter) params.set('state', stateFilter);
    if (categoryFilter && categoryFilter !== 'all') {
      params.set('category', categoryFilter);
    }
    if (impactFilter && impactFilter !== 'all') {
      params.set('impact', impactFilter);
    }
    const qs = params.toString();
    const suffix = qs ? `?${qs}` : '';

    return {
      csvUrl: `${base}/api/export/projects.csv${suffix}`,
      jsonUrl: `${base}/api/export/projects.json${suffix}`,
      rssUrl: `${base}/api/feed.xml`,
      hasActiveFilter: qs.length > 0,
    };
  }, [apiBase, stateFilter, categoryFilter, impactFilter]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
          open
            ? 'bg-white border-[#111315] text-[#111315]'
            : 'bg-[#F8F8F6] border-[#EAE9E4] text-[#111315] hover:bg-white hover:border-[#D4D2CB]'
        }`}
      >
        <Download className="w-3.5 h-3.5 text-[#666A70]" />
        <span>Export</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#8A8E94] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Export options"
          className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white border border-[#EAE9E4] py-1.5 z-40 shadow-[0_4px_16px_rgba(17,19,21,0.06)]"
        >
          <div className="px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-[#8A8E94]">
            {hasActiveFilter ? 'Filtered dataset' : 'Full dataset'}
          </div>

          <a
            role="menuitem"
            href={csvUrl}
            download
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 text-xs text-[#111315] hover:bg-[#F8F8F6] hover:text-[#0F766E] transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#666A70] shrink-0" />
            <span className="font-medium">Download CSV</span>
          </a>

          <a
            role="menuitem"
            href={jsonUrl}
            download
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 text-xs text-[#111315] hover:bg-[#F8F8F6] hover:text-[#0F766E] transition-colors"
          >
            <FileCode2 className="w-3.5 h-3.5 text-[#666A70] shrink-0" />
            <span className="font-medium">Download JSON</span>
          </a>

          <div className="my-1 border-t border-[#EFECE6]" />

          <a
            role="menuitem"
            href={rssUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 text-xs text-[#111315] hover:bg-[#F8F8F6] hover:text-[#0F766E] transition-colors"
          >
            <Rss className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
            <span className="font-medium">Subscribe via RSS</span>
          </a>
        </div>
      )}
    </div>
  );
};
