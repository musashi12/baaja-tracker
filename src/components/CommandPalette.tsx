import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Search,
  Sparkles,
  MapPin,
  Scale,
  Compass,
  RefreshCw,
  FileText,
  ArrowRight,
  Clock,
  Layers,
  Calculator,
  Zap,
} from 'lucide-react';
import {
  IMPACT_META,
  STATUTES,
  type EnrichedProject,
} from '../../shared/baajaCatalog';
import { STATE_CODE_TO_NAME } from '../data/usStates';
import { MOTION } from '../lib/motion';
import { Kbd } from './ui/Primitives';

export type PaletteTabId = 'projects' | 'estimator' | 'statutes' | 'feed' | 'timeline';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  projects: EnrichedProject[];
  onSelectProject: (project: EnrichedProject) => void;
  onSelectState: (stateCode: string) => void;
  onSelectStatute: (citation: string) => void;
  onSwitchTab: (tab: PaletteTabId) => void;
  onToggleEiaMap?: () => void;
  onAskAi: (question: string) => void;
  onSyncNow: () => void;
  onOpenSources: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Ask AI' | 'Projects' | 'States' | 'Statutes' | 'Navigation';
  title: string;
  subtitle?: string;
  badge?: string;
  dotColor?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  projects,
  onSelectProject,
  onSelectState,
  onSelectStatute,
  onSwitchTab,
  onToggleEiaMap,
  onAskAi,
  onSyncNow,
  onOpenSources,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      const t = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const activeStates = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of projects) {
      for (const s of p.states) {
        counts.set(s, (counts.get(s) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([code, count]) => ({
        code,
        name: STATE_CODE_TO_NAME[code] ?? code,
        count,
      }))
      .sort((a, b) => b.count - a.count);
  }, [projects]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const result: PaletteItem[] = [];

    // 1. Ask AI direct action (always available; boosted to top when typing a question)
    const aiQuestion = query.trim();
    result.push({
      id: 'ask-ai',
      group: 'Ask AI',
      title: aiQuestion
        ? `Ask BAAJA AI: "${aiQuestion}"`
        : 'Open BAAJA AI Data Analyst',
      subtitle: aiQuestion
        ? 'Press Enter or Tab to query live filings & project catalog'
        : 'Query all tracked projects, statutes, and live Federal Register filings',
      badge: 'AI',
      icon: <Sparkles className="w-4 h-4 text-[#0F766E]" />,
      onSelect: () => {
        onClose();
        onAskAi(aiQuestion);
      },
    });

    // 2. Tracked Projects
    const matchedProjects = projects
      .filter((p) => {
        if (!q) return true;
        const hay = `${p.name} ${p.sponsor} ${p.subSector} ${p.states.join(' ')} ${p.leadAgency} ${p.docketOrId ?? ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, q ? 8 : 5);

    for (const p of matchedProjects) {
      const impact = IMPACT_META[p.impactType];
      result.push({
        id: `proj-${p.id}`,
        group: 'Projects',
        title: p.name,
        subtitle: `${p.sponsor} · ${p.subSector}`,
        badge: p.states.join(', '),
        dotColor: impact.color,
        icon: (
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: impact.color }}
          />
        ),
        onSelect: () => {
          onClose();
          onSelectProject(p);
        },
      });
    }

    // 3. States
    const matchedStates = activeStates
      .filter((s) => {
        if (!q) return false;
        return (
          s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
        );
      })
      .slice(0, 5);

    for (const st of matchedStates) {
      result.push({
        id: `state-${st.code}`,
        group: 'States',
        title: st.name,
        subtitle: `Filter map & table to ${st.count} tracked ${st.count === 1 ? 'project' : 'projects'}`,
        badge: st.code,
        icon: <MapPin className="w-3.5 h-3.5 text-[#575B61]" />,
        onSelect: () => {
          onClose();
          onSelectState(st.code);
        },
      });
    }

    // 4. Statutes
    const matchedStatutes = Object.values(STATUTES)
      .filter((st) => {
        if (!q) return false;
        const hay = `${st.citation} ${st.title} ${st.summary} ${st.division}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 5);

    for (const st of matchedStatutes) {
      result.push({
        id: `statute-${st.id}`,
        group: 'Statutes',
        title: `${st.citation} — ${st.title}`,
        subtitle: st.effectiveTiming,
        badge: st.division.includes('EPW') ? 'Div A' : 'Div B',
        icon: <Scale className="w-3.5 h-3.5 text-[#0F766E]" />,
        onSelect: () => {
          onClose();
          onSelectStatute(st.citation);
        },
      });
    }

    // 5. Navigation & Actions
    const navItems: PaletteItem[] = [
      {
        id: 'nav-projects',
        group: 'Navigation',
        title: 'View Projects & Map',
        subtitle: 'Interactive U.S. map and full tracked project table',
        icon: <Compass className="w-3.5 h-3.5 text-[#575B61]" />,
        onSelect: () => {
          onClose();
          onSwitchTab('projects');
        },
      },
      {
        id: 'nav-estimator',
        group: 'Navigation',
        title: 'Open BAAJA Permit & Timeline Estimator',
        subtitle: 'Check if BAAJA exemptions, caps, or §2107 rules apply to a project',
        badge: 'Tool',
        icon: <Calculator className="w-3.5 h-3.5 text-[#0F766E]" />,
        onSelect: () => {
          onClose();
          onSwitchTab('estimator');
        },
      },
      ...(onToggleEiaMap
        ? [
            {
              id: 'act-eia-map',
              group: 'Navigation' as const,
              title: 'View EIA Electricity Rates Map Layer',
              subtitle: 'Overlay state residential & industrial ¢/kWh rates with §2107 projects',
              icon: <Zap className="w-3.5 h-3.5 text-[#D97706]" />,
              onSelect: () => {
                onClose();
                onToggleEiaMap();
              },
            },
          ]
        : []),
      {
        id: 'nav-statutes',
        group: 'Navigation',
        title: 'View Enacted Statutes',
        subtitle: 'Division A (EPW) & Division B (ENR) provisions',
        icon: <Scale className="w-3.5 h-3.5 text-[#575B61]" />,
        onSelect: () => {
          onClose();
          onSwitchTab('statutes');
        },
      },
      {
        id: 'nav-feed',
        group: 'Navigation',
        title: 'View Live Federal Feed',
        subtitle: 'Latest Federal Register notices across agencies',
        icon: <FileText className="w-3.5 h-3.5 text-[#575B61]" />,
        onSelect: () => {
          onClose();
          onSwitchTab('feed');
        },
      },
      {
        id: 'nav-timeline',
        group: 'Navigation',
        title: 'View Statutory Timeline',
        subtitle: 'FERC, NEPA, and DOE rollout milestones + grid queue',
        icon: <Clock className="w-3.5 h-3.5 text-[#575B61]" />,
        onSelect: () => {
          onClose();
          onSwitchTab('timeline');
        },
      },
      {
        id: 'act-sync',
        group: 'Navigation',
        title: 'Sync Federal Register Now',
        subtitle: 'Trigger a live refresh from federalregister.gov',
        icon: <RefreshCw className="w-3.5 h-3.5 text-[#0F766E]" />,
        onSelect: () => {
          onClose();
          onSyncNow();
        },
      },
      {
        id: 'act-sources',
        group: 'Navigation',
        title: 'Inspect Data Sources & Sync Architecture',
        subtitle: 'Federal Register, EIA, CourtListener, Congress.gov',
        icon: <Layers className="w-3.5 h-3.5 text-[#575B61]" />,
        onSelect: () => {
          onClose();
          onOpenSources();
        },
      },
    ];

    for (const item of navItems) {
      if (
        !q ||
        `${item.title} ${item.subtitle ?? ''}`.toLowerCase().includes(q)
      ) {
        result.push(item);
      }
    }

    return result;
  }, [
    query,
    projects,
    activeStates,
    onClose,
    onAskAi,
    onSelectProject,
    onSelectState,
    onSelectStatute,
    onSwitchTab,
    onToggleEiaMap,
    onSyncNow,
    onOpenSources,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          items.length ? (i - 1 + items.length) % items.length : 0
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        items[activeIndex]?.onSelect();
      } else if (e.key === 'Tab' && query.trim().length > 0) {
        e.preventDefault();
        onClose();
        onAskAi(query.trim());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, onClose, onAskAi, query]);

  // Group items preserving order
  const grouped = useMemo(() => {
    const groups: { name: PaletteItem['group']; entries: { item: PaletteItem; index: number }[] }[] = [];
    items.forEach((item, index) => {
      const last = groups[groups.length - 1];
      if (last && last.name === item.group) {
        last.entries.push({ item, index });
      } else {
        groups.push({ name: item.group, entries: [{ item, index }] });
      }
    });
    return groups;
  }, [items]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] bg-[#111315]/25 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={MOTION.smooth}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="w-full max-w-xl rounded-2xl bg-white border border-[#E4E1DA] shadow-[0_24px_64px_rgba(17,19,21,0.18)] overflow-hidden flex flex-col"
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#EFECE6]">
              <Search className="w-4 h-4 text-[#8A8E94] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search projects, states, §2107, or ask BAAJA AI…"
                className="flex-1 bg-transparent text-sm text-[#111315] placeholder:text-[#8A8E94] focus:outline-none"
              />
              {query.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAskAi(query.trim());
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0F766E]/[0.08] text-[#0F766E] text-[11px] font-medium hover:bg-[#0F766E]/[0.14] transition-colors cursor-pointer shrink-0"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Ask AI</span>
                  <Kbd className="bg-white/80 border-[#0F766E]/20 text-[#0F766E]">Tab</Kbd>
                </button>
              )}
              <Kbd>Esc</Kbd>
            </div>

            {/* Results List */}
            <div
              ref={listRef}
              className="max-h-[54vh] overflow-y-auto editorial-scroll py-2 px-2"
            >
              {grouped.map((group) => (
                <div key={group.name} className="mb-2 last:mb-0">
                  <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#8A8E94]">
                    {group.name}
                  </div>
                  <div className="space-y-0.5">
                    {group.entries.map(({ item, index }) => {
                      const isActive = index === activeIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={item.onSelect}
                          className="relative w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left cursor-pointer transition-colors"
                        >
                          {isActive && (
                            <motion.span
                              layoutId="palette-active-row"
                              transition={MOTION.morph}
                              className="absolute inset-0 rounded-xl bg-[#F4F3EE]"
                            />
                          )}
                          <div className="relative z-10 flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-lg bg-white border border-[#EAE8E2] flex items-center justify-center shrink-0">
                              {item.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-[#111315] truncate">
                                {item.title}
                              </div>
                              {item.subtitle && (
                                <div className="text-[11px] text-[#666A70] truncate mt-0.5">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="relative z-10 flex items-center gap-2 shrink-0">
                            {item.badge && (
                              <span className="font-mono-tabular text-[10.5px] px-1.5 py-0.5 rounded-md bg-white border border-[#EAE8E2] text-[#575B61]">
                                {item.badge}
                              </span>
                            )}
                            {isActive && (
                              <ArrowRight className="w-3.5 h-3.5 text-[#575B61]" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Keyboard Hints Footer */}
            <div className="px-4 py-2.5 bg-[#FAFAF8] border-t border-[#EFECE6] flex items-center justify-between text-[11px] text-[#8A8E94]">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <Kbd>↑</Kbd>
                  <Kbd>↓</Kbd>
                  <span>Navigate</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Kbd>↵</Kbd>
                  <span>Open</span>
                </span>
                <span className="hidden sm:inline-flex items-center gap-1">
                  <Kbd>Tab</Kbd>
                  <span>Ask AI</span>
                </span>
              </div>
              <span className="font-mono-tabular text-[10.5px]">
                {projects.length} projects indexed
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
