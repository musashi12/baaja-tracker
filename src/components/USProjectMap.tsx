import React, { useMemo, useState } from 'react';
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import usStatesTopology from 'us-atlas/states-10m.json';
import { FIPS_TO_STATE } from '../data/usStates';
import {
  IMPACT_META,
  type EnrichedProject,
  type ImpactType,
} from '../../shared/baajaCatalog';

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

  const getStateFill = (code: string, isSelected: boolean, isHovered: boolean) => {
    const count = stateCounts[code] || 0;
    if (isSelected) return '#D1E7E3';
    if (isHovered) return count > 0 ? '#DFEEEB' : '#E7E6E0';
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
      {/* Clean Minimal Map Surface */}
      <div className="relative rounded-2xl bg-[#F8F8F6] border border-[#EAE9E4] overflow-hidden">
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
                  strokeWidth={isSelected ? 1.6 : 1}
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
                    strokeWidth={isActive ? 5 : 3.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.8}
                  />
                  <path
                    d={routePath}
                    fill="none"
                    stroke={color}
                    strokeWidth={isActive ? 2.6 : 1.75}
                    strokeDasharray="5 5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={isActive ? 1 : 0.65}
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
              const r = isSelected ? 7.5 : isHovered ? 7 : 5.4;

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
                    <circle r={r + 6} fill={color} opacity={0.18} />
                  )}
                  <circle r={r + 1.6} fill="#FFFFFF" />
                  <circle r={r} fill={color} className="transition-all duration-150" />
                </g>
              );
            })}
          </g>
        </svg>

        {/* Subtle Floating Tooltip (Top Left) */}
        <div className="pointer-events-none absolute top-4 left-4">
          {hoveredProject ? (
            <div className="bg-white/95 backdrop-blur-sm border border-[#E5E4DF] rounded-xl px-3.5 py-2.5 shadow-sm max-w-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-[#666A70]">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    backgroundColor: IMPACT_META[hoveredProject.impactType].color,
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
            </div>
          ) : hoveredState ? (
            <div className="bg-white/95 backdrop-blur-sm border border-[#E5E4DF] rounded-lg px-3 py-1.5 text-xs shadow-xs">
              <span className="font-medium text-[#111315]">{hoveredState.name}</span>
              <span className="text-[#666A70] ml-2 font-mono-tabular">
                {hoveredState.count} {hoveredState.count === 1 ? 'project' : 'projects'}
              </span>
            </div>
          ) : null}
        </div>

        {/* Active State Filter Chip (Top Right) */}
        {selectedState && (
          <div className="absolute top-4 right-4">
            <button
              onClick={() => onSelectState(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111315] text-white text-xs font-medium hover:bg-[#2A2E33] transition-colors cursor-pointer"
            >
              State: {selectedState}
              <span aria-hidden="true">×</span>
            </button>
          </div>
        )}
      </div>

      {/* Whisper-Quiet Inline Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-[#666A70]">
        <div className="flex flex-wrap items-center gap-4">
          {(Object.keys(IMPACT_META) as ImpactType[]).map((type) => {
            const meta = IMPACT_META[type];
            const active = selectedImpact === type;
            return (
              <button
                key={type}
                onClick={() => onSelectImpact(active ? 'all' : type)}
                className={`inline-flex items-center gap-1.5 transition-opacity cursor-pointer ${
                  selectedImpact !== 'all' && !active
                    ? 'opacity-40 hover:opacity-80'
                    : 'text-[#111315]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <span className={active ? 'font-semibold underline underline-offset-4' : ''}>
                  {meta.shortLabel}
                </span>
              </button>
            );
          })}
          <span className="inline-flex items-center gap-1.5 text-[#666A70]">
            <span className="inline-block w-4 border-t-[1.5px] border-dashed border-[#0F766E]" />
            Interstate corridor
          </span>
        </div>

        <span className="text-[11px] text-[#8A8E94]">
          Click a state to filter · Click any marker to inspect filings
        </span>
      </div>
    </div>
  );
};
