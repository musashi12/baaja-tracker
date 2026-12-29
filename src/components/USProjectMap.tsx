import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import { X } from 'lucide-react';
import usStatesTopology from 'us-atlas/states-10m.json';
import { FIPS_TO_STATE } from '../data/usStates';
import {
  IMPACT_META,
  type EnrichedProject,
  type ImpactType,
} from '../../shared/baajaCatalog';
import { MOTION } from '../lib/motion';

interface USProjectMapProps {
  projects: EnrichedProject[];
  selectedProjectId: string | null;
  selectedState: string | null;
  selectedImpact: ImpactType | 'all';
  onSelectProject: (project: EnrichedProject) => void;
  onSelectState: (stateCode: string | null) => void;
  onSelectImpact: (impact: ImpactType | 'all') => void;
}

const WIDTH = 1000;
const HEIGHT = 480;

export const USProjectMap: React.FC<USProjectMapProps> = ({
  projects,
  selectedProjectId,
  selectedState,
  selectedImpact,
  onSelectProject,
  onSelectState,
  onSelectImpact,
}) => {
  const [hoveredProject, setHoveredProject] = useState<EnrichedProject | null>(null);
  const [hoveredState, setHoveredState] = useState<{
    code: string;
    name: string;
    count: number;
  } | null>(null);

  const { stateFeatures, pathGenerator, projection } = useMemo(() => {
    const topo = usStatesTopology as unknown as Topology<{
      states: GeometryCollection;
    }>;
    const fc = feature(topo, topo.objects.states);
    const proj = geoAlbersUsa().fitExtent(
      [
        [28, 16],
        [WIDTH - 28, HEIGHT - 16],
      ],
      fc
    );
    return {
      stateFeatures: fc.features,
      pathGenerator: geoPath(proj),
      projection: proj,
    };
  }, []);

  const stateCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of projects) {
      for (const st of p.states) {
        counts[st] = (counts[st] || 0) + 1;
      }
    }
    return counts;
  }, [projects]);

  const impactCounts = useMemo(() => {
    const counts: Record<ImpactType, number> = {
      accelerated: 0,
      protected: 0,
      'new-rules': 0,
      benchmark: 0,
    };
    for (const p of projects) {
      counts[p.impactType] += 1;
    }
    return counts;
  }, [projects]);

  const getStateFill = (code: string, isSelected: boolean, isHovered: boolean) => {
    const count = stateCounts[code] || 0;
    if (isSelected) return '#CBE5E0';
    if (isHovered) return count > 0 ? '#DCEEEB' : '#E6E4DE';
    if (count === 0) return '#EFEEEA';
    if (count === 1) return '#E4EEEC';
    if (count <= 3) return '#D3E5E2';
    return '#BDDAD5';
  };

  const projected = useMemo(() => {
    return projects
      .map((p) => {
        const pt = projection(p.coordinates);
        if (!pt) return null;
        const routePath =
          p.routeCoordinates && p.routeCoordinates.length >= 2
            ? pathGenerator({
                type: 'LineString',
                coordinates: p.routeCoordinates,
              })
            : null;
        return { project: p, x: pt[0], y: pt[1], routePath };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [projects, projection, pathGenerator]);

  return (
    <div className="space-y-3">
      {/* Editorial Map Surface */}
      <div className="relative rounded-2xl bg-[#F8F8F6] border border-[#E8E6DF] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] overflow-hidden">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Interactive U.S. map of projects affected by BAAJA"
        >
          {/* States */}
          <g>
            {stateFeatures.map((feat) => {
              const fips = String(feat.id ?? '').padStart(2, '0');
              const meta = FIPS_TO_STATE[fips];
              if (!meta) return null;
              const d = pathGenerator(feat);
              if (!d) return null;
              const isSelected = selectedState === meta.code;
              const isHovered = hoveredState?.code === meta.code;
              const count = stateCounts[meta.code] || 0;

              return (
                <path
                  key={fips}
                  d={d}
                  fill={getStateFill(meta.code, isSelected, isHovered)}
                  stroke={isSelected ? '#0F766E' : '#FFFFFF'}
                  strokeWidth={isSelected ? 1.7 : 1}
                  className="transition-colors duration-150 cursor-pointer"
                  onMouseEnter={() =>
                    setHoveredState({ code: meta.code, name: meta.name, count })
                  }
                  onMouseLeave={() => setHoveredState(null)}
                  onClick={() => onSelectState(isSelected ? null : meta.code)}
                />
              );
            })}
          </g>

          {/* Linear Transmission & Pipeline Corridors */}
          <g>
            {projected.map(({ project, routePath }) => {
              if (!routePath) return null;
              const color = IMPACT_META[project.impactType].color;
              const isActive =
                selectedProjectId === project.id ||
                hoveredProject?.id === project.id;

              return (
                <g key={`${project.id}-corridor`}>
                  <path
                    d={routePath}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={isActive ? 5.2 : 3.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.85}
                  />
                  <path
                    d={routePath}
                    fill="none"
                    stroke={color}
                    strokeWidth={isActive ? 2.6 : 1.75}
                    strokeDasharray="5 5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={isActive ? 1 : 0.68}
                    className={`cursor-pointer ${isActive ? 'corridor-flow' : ''}`}
                    onMouseEnter={() => setHoveredProject(project)}
                    onMouseLeave={() => setHoveredProject(null)}
                    onClick={() => onSelectProject(project)}
                  />
                </g>
              );
            })}
          </g>

          {/* Project Markers */}
          <g>
            {projected.map(({ project, x, y }) => {
              const color = IMPACT_META[project.impactType].color;
              const isSelected = selectedProjectId === project.id;
              const isHovered = hoveredProject?.id === project.id;
              const r = isSelected ? 7.8 : isHovered ? 7.2 : 5.4;

              return (
                <g
                  key={project.id}
                  transform={`translate(${x}, ${y})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredProject(project)}
                  onMouseLeave={() => setHoveredProject(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectProject(project);
                  }}
                >
                  {(isSelected || isHovered) && (
                    <circle r={r + 6.5} fill={color} opacity={0.18} />
                  )}
                  <circle r={r + 1.8} fill="#FFFFFF" />
                  <circle
                    r={r}
                    fill={color}
                    className="transition-all duration-150"
                  />
                </g>
              );
            })}
          </g>
        </svg>

        {/* Smooth Floating Tooltip (Top Left) */}
        <div className="pointer-events-none absolute top-4 left-4">
          <AnimatePresence mode="wait">
            {hoveredProject ? (
              <motion.div
                key={`proj-${hoveredProject.id}`}
                initial={{ opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 3, scale: 0.98 }}
                transition={MOTION.snappy}
                className="bg-white/95 backdrop-blur-md border border-[#E4E1DA] rounded-xl px-3.5 py-2.5 shadow-[0_8px_24px_rgba(17,19,21,0.08)] max-w-xs"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-[#666A70]">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        IMPACT_META[hoveredProject.impactType].color,
                    }}
                  />
                  <span>{hoveredProject.subSector}</span>
                  <span>·</span>
                  <span className="font-mono-tabular">
                    {hoveredProject.states.join(', ')}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#111315] mt-1 leading-snug">
                  {hoveredProject.name}
                </p>
                <p className="text-xs text-[#575B61] mt-1 leading-relaxed">
                  {hoveredProject.impactSummary}
                </p>
              </motion.div>
            ) : hoveredState ? (
              <motion.div
                key={`state-${hoveredState.code}`}
                initial={{ opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 3, scale: 0.98 }}
                transition={MOTION.snappy}
                className="bg-white/95 backdrop-blur-md border border-[#E4E1DA] rounded-lg px-3 py-1.5 text-xs shadow-[0_4px_14px_rgba(17,19,21,0.06)]"
              >
                <span className="font-medium text-[#111315]">
                  {hoveredState.name}
                </span>
                <span className="text-[#666A70] ml-2 font-mono-tabular">
                  {hoveredState.count}{' '}
                  {hoveredState.count === 1 ? 'project' : 'projects'}
                </span>
              </motion.div>
            ) : (
              <motion.div
                key="hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/75 backdrop-blur-xs border border-[#EAE8E2] text-[11px] text-[#8A8E94]"
              >
                <span>Click any state or marker to inspect</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Active State Filter Chip (Top Right) */}
        <AnimatePresence>
          {selectedState && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -4 }}
              transition={MOTION.snappy}
              className="absolute top-4 right-4"
            >
              <button
                onClick={() => onSelectState(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111315] text-white text-xs font-medium shadow-md hover:bg-[#23272B] transition-colors cursor-pointer"
              >
                <span>State: {selectedState}</span>
                <X className="w-3 h-3 opacity-80" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Tactile Interactive Impact Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(IMPACT_META) as ImpactType[]).map((type) => {
            const meta = IMPACT_META[type];
            const active = selectedImpact === type;
            const dimmed = selectedImpact !== 'all' && !active;
            return (
              <button
                key={type}
                type="button"
                onClick={() => onSelectImpact(active ? 'all' : type)}
                className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                  active
                    ? 'text-[#111315] font-medium'
                    : dimmed
                    ? 'text-[#8A8E94] opacity-55 hover:opacity-90'
                    : 'text-[#575B61] hover:text-[#111315] hover:bg-[#F4F3EE]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="impact-legend-active"
                    transition={MOTION.morph}
                    className="absolute inset-0 rounded-full bg-[#F4F3EE] border border-[#E4E1DA]"
                  />
                )}
                <span
                  className="relative z-10 w-2 h-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <span className="relative z-10">{meta.shortLabel}</span>
                <span className="relative z-10 font-mono-tabular text-[11px] text-[#8A8E94]">
                  {impactCounts[type]}
                </span>
              </button>
            );
          })}
          <span className="hidden sm:inline-block h-3.5 w-px bg-[#E6E4DD] mx-1" />
          <span className="inline-flex items-center gap-1.5 text-[#8A8E94] text-[11px] px-1">
            <span className="inline-block w-4 border-t-[1.5px] border-dashed border-[#0F766E]" />
            Interstate corridor
          </span>
        </div>
      </div>
    </div>
  );
};
