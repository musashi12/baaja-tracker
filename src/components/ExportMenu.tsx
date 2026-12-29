import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Download, FileCode2, FileSpreadsheet, Rss } from 'lucide-react';
import { MOTION } from '../lib/motion';

interface ExportMenuProps {
  apiBase: string;
  stateFilter: string | null;
  categoryFilter: string;
  impactFilter: string;
  onExported?: (kind: string) => void;
}

export const ExportMenu: React.FC<ExportMenuProps> = ({
  apiBase,
  stateFilter,
  categoryFilter,
  impactFilter,
  onExported,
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

  const { csvUrl, jsonUrl, rssUrl, hasActiveFilter, hasRssFilter } = useMemo(() => {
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

    const rssParams = new URLSearchParams();
    if (stateFilter) rssParams.set('state', stateFilter);
    if (categoryFilter && categoryFilter !== 'all') {
      rssParams.set('category', categoryFilter);
    }
    const rssQs = rssParams.toString();

    return {
      csvUrl: `${base}/api/export/projects.csv${suffix}`,
      jsonUrl: `${base}/api/export/projects.json${suffix}`,
      rssUrl: `${base}/api/feed.xml${rssQs ? `?${rssQs}` : ''}`,
      hasActiveFilter: qs.length > 0,
      hasRssFilter: rssQs.length > 0,
    };
  }, [apiBase, stateFilter, categoryFilter, impactFilter]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <motion.button
        whileTap={{ scale: 0.97 }}
        transition={MOTION.snappy}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
          open
            ? 'bg-white border-[#111315] text-[#111315]'
            : 'bg-[#F8F8F6] border-[#E8E6DF] text-[#111315] hover:bg-white hover:border-[#D4D1C9]'
        }`}
      >
        <Download className="w-3.5 h-3.5 text-[#666A70]" />
        <span>Export</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#8A8E94] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={MOTION.snappy}
            style={{ transformOrigin: 'top right' }}
            role="menu"
            aria-label="Export options"
            className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white border border-[#E4E1DA] py-1.5 z-40 shadow-[0_12px_32px_rgba(17,19,21,0.1)]"
          >
            <div className="px-3 py-1 text-[10.5px] font-medium text-[#8A8E94]">
              {hasActiveFilter ? 'Filtered dataset' : 'Full dataset'}
            </div>

            <a
              role="menuitem"
              href={csvUrl}
              download
              onClick={() => {
                setOpen(false);
                onExported?.('CSV');
              }}
              className="flex items-center gap-2.5 px-3 py-2 text-xs text-[#111315] hover:bg-[#F8F8F6] hover:text-[#0F766E] transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#666A70] shrink-0" />
              <span className="font-medium">Download CSV</span>
            </a>

            <a
              role="menuitem"
              href={jsonUrl}
              download
              onClick={() => {
                setOpen(false);
                onExported?.('JSON');
              }}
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
              <span className="font-medium">
                {hasRssFilter ? 'Filtered RSS feed' : 'Subscribe via RSS'}
              </span>
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
