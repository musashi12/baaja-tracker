import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import { ExternalLink, X } from 'lucide-react';
import usStatesTopology from 'us-atlas/states-10m.json';
import { FIPS_TO_STATE } from '../data/usStates';
import {
  EIA_BASELINE_METADATA,
  EIA_BASELINE_STATE_RATES,
} from '../data/eiaBaselineRates';
import {
  IMPACT_META,
  type EnrichedProject,
  type ImpactType,
  type StateElectricityMetric,
} from '../../shared/baajaCatalog';
import { MOTION } from '../lib/motion';

export type MapLayerMode = 'projects' | 'eia-res' | 'eia-ind';

interface USProjectMapProps {
  projects: EnrichedProject[];
  selectedProjectId: string | null;
  selectedState: string | null;
  selectedImpact: ImpactType | 'all';
  onSelectProject: (project: EnrichedProject) => void;
  onSelectState: (stateCode: string | null) => void;
  onSelectImpact: (impact: ImpactType | 'all') => void;
  stateRates?: Record<string, StateElectricityMetric>;
  mapLayer?: MapLayerMode;
  onChangeMapLayer?: (layer: MapLayerMode) => void;
}

const WIDTH = 1000;
const HEIGHT = 480;

interface RateStep {
  label: string;
  color: string;
  maxExclusive: number | null;
}

const RESIDENTIAL_STEPS: RateStep[] = [
  { label: '<11¢', color: '#F2EFE6', maxExclusive: 11 },
  { label: '11–14¢', color: '#F4DCB5', maxExclusive: 14 },
  { label: '14–18¢', color: '#E8B173', maxExclusive: 18 },
  { label: '18–24¢', color: '#D07A4B', maxExclusive: 24 },
  { label: '24¢+', color: '#994635', maxExclusive: null },
];

const INDUSTRIAL_STEPS: RateStep[] = [
  { label: '<7¢', color: '#F2EFE6', maxExclusive: 7 },
  { label: '7–9¢', color: '#F4DCB5', maxExclusive: 9 },
  { label: '9–12¢', color: '#E8B173', maxExclusive: 12 },
  { label: '12–16¢', color: '#D07A4B', maxExclusive: 16 },
  { label: '16¢+', color: '#994635', maxExclusive: null },
];

function getRateColor(value: number | null | undefined, steps: RateStep[]): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '#EFEEEA';
  }
  for (const step of steps) {
    if (step.maxExclusive === null || value < step.maxExclusive) {
      return step.color;
    }
  }
  return steps[steps.length - 1].color;
}

function formatCents(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${value.toFixed(2)}¢`;
}

function formatDeltaVsUs(
  value: number | null | undefined,
  usAvg: number
): { text: string; toneClass: string } | null {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  const diff = value - usAvg;
  const abs = Math.abs(diff);
  if (abs < 0.05) {
    return { text: 'at U.S. avg', toneClass: 'text-[#666A70]' };
  }
  const sign = diff > 0 ? '+' : '−';
  return {
    text: `${sign}${abs.toFixed(1)}¢ vs U.S.`,
    toneClass: diff > 0 ? 'text-[#994635]' : 'text-[#0F766E]',
  };
}

export const USProjectMap: React.FC<USProjectMapProps> = ({
  projects,
  selectedProjectId,
  selectedState,
  selectedImpact,
  onSelectProject,
  onSelectState,
  onSelectImpact,
  stateRates,
  mapLayer,
  onChangeMapLayer,
}) => {
  const [internalLayer, setInternalLayer] = useState<MapLayerMode>('projects');
  const [lastEiaLayer, setLastEiaLayer] = useState<'eia-res' | 'eia-ind'>('eia-res');
  const [hoveredProject, setHoveredProject] = useState<EnrichedProject | null>(null);
  const [hoveredState, setHoveredState] = useState<{
    code: string;
    name: string;
    count: number;
  } | null>(null);

  const activeLayer: MapLayerMode = mapLayer ?? internalLayer;
  const isEiaMode = activeLayer === 'eia-res' || activeLayer === 'eia-ind';
  const isResidential = activeLayer === 'eia-res';

  const setActiveLayer = (next: MapLayerMode) => {
    if (next === 'eia-res' || next === 'eia-ind') {
      setLastEiaLayer(next);
    }
    if (onChangeMapLayer) {
      onChangeMapLayer(next);
    } else {
      setInternalLayer(next);
    }
  };

  const { hasLiveEia, livePeriod, effectiveRates, usAvgRes, usAvgInd } = useMemo(() => {
    const liveEntries = stateRates
      ? Object.entries(stateRates).filter(
          ([code, m]) =>
            code !== 'US' &&
            (m.residentialCentsKwh !== null || m.industrialCentsKwh !== null)
        )
      : [];
    const live = liveEntries.length > 0;
    let latest: string | null = null;
    for (const [, metric] of liveEntries) {
      if (metric.period && (!latest || metric.period > latest)) {
        latest = metric.period;
      }
    }

    const merged: Record<string, StateElectricityMetric> = live
      ? { ...EIA_BASELINE_STATE_RATES, ...stateRates }
      : EIA_BASELINE_STATE_RATES;

    const usMetric = live ? stateRates?.['US'] : undefined;
    const avgRes =
      usMetric?.residentialCentsKwh ?? EIA_BASELINE_METADATA.nationalResidentialCentsKwh;
    const avgInd =
      usMetric?.industrialCentsKwh ?? EIA_BASELINE_METADATA.nationalIndustrialCentsKwh;

    return {
      hasLiveEia: live,
      livePeriod: latest,
      effectiveRates: merged,
      usAvgRes: avgRes,
      usAvgInd: avgInd,
    };
  }, [stateRates]);

  const activeSteps = isResidential ? RESIDENTIAL_STEPS : INDUSTRIAL_STEPS;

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
    if (isEiaMode) {
      const metric = effectiveRates[code];
      const val = isResidential
        ? metric?.residentialCentsKwh
        : metric?.industrialCentsKwh;
      return getRateColor(val, activeSteps);
    }

    const count = stateCounts[code] || 0;
    if (isSelected) return '#CBE5E0';
    if (isHovered) return count > 0 ? '#DCEEEB' : '#E6E4DE';
    if (count === 0) return '#EFEEEA';
    if (count === 1) return '#E4EEEC';
    if (count <= 3) return '#D3E5E2';
    return '#BDDAD5';
  };

  const getStateStroke = (isSelected: boolean, isHovered: boolean) => {
    if (isEiaMode) {
      if (isSelected) return '#111315';
      if (isHovered) return '#272A2E';
      return '#FFFFFF';
    }
    return isSelected ? '#0F766E' : '#FFFFFF';
  };

  const getStateStrokeWidth = (isSelected: boolean, isHovered: boolean) => {
    if (isEiaMode) {
      if (isSelected) return 2;
      if (isHovered) return 1.45;
      return 0.95;
    }
    return isSelected ? 1.7 : 1;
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

  const hoveredStateRate = hoveredState ? effectiveRates[hoveredState.code] ?? null : null;
  const hoveredStateIsLive = Boolean(
    hoveredState && hasLiveEia && stateRates?.[hoveredState.code]
  );

  return (
    <div className="space-y-3">
      {/* Compact Editorial Layer Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        {/* Left: Honest EIA Source Attribution (visible only in EIA Rates mode) */}
        <div className="min-h-[26px] flex items-center">
          <AnimatePresence mode="wait">
            {isEiaMode && (
              <motion.a
                key={hasLiveEia ? 'live-eia' : 'baseline-eia'}
                href={EIA_BASELINE_METADATA.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -4 }}
                transition={MOTION.snappy}
                className="inline-flex items-center gap-1.5 text-[11.5px] text-[#666A70] hover:text-[#111315] transition-colors"
                title={
                  hasLiveEia
                    ? `Live monthly rates from U.S. EIA Open Data API${livePeriod ? ` (${livePeriod})` : ''}`
                    : `${EIA_BASELINE_METADATA.sourceTitle} — ${EIA_BASELINE_METADATA.tableReference} (${EIA_BASELINE_METADATA.periodLabel})`
                }
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    hasLiveEia ? 'bg-[#0F766E]' : 'bg-[#C4824E]'
                  }`}
                />
                <span>
                  {hasLiveEia
                    ? `Live EIA${livePeriod ? ` (${livePeriod})` : ''}`
                    : `EIA Baseline (${EIA_BASELINE_METADATA.periodLabel})`}
                </span>
                <span className="hidden md:inline text-[#A1A5AC]">
                  · {isResidential ? 'Residential' : 'Industrial'} avg ¢/kWh
                </span>
                <ExternalLink className="w-3 h-3 opacity-55" />
              </motion.a>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Segmented Map Layer Toggle + Inline Sector Switch */}
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <AnimatePresence initial={false}>
            {isEiaMode && (
              <motion.div
                key="eia-sector-switch"
                initial={{ opacity: 0, scale: 0.96, x: 6 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.96, x: 6 }}
                transition={MOTION.snappy}
                role="group"
                aria-label="EIA electricity rate sector"
                className="inline-flex items-center p-0.5 rounded-full bg-[#F4F3EE] border border-[#E6E4DD] text-[11px]"
              >
                {(
                  [
                    { id: 'eia-res' as const, label: 'Residential' },
                    { id: 'eia-ind' as const, label: 'Industrial' },
                  ] as const
                ).map((item) => {
                  const active = activeLayer === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveLayer(item.id)}
                      className={`relative px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                        active
                          ? 'text-[#111315]'
                          : 'text-[#666A70] hover:text-[#111315]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="eia-sector-pill"
                          transition={MOTION.morph}
                          className="absolute inset-0 rounded-full bg-white border border-[#E4E1DA] shadow-[0_1px_2px_rgba(17,19,21,0.06)]"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
                <span className="pr-2 pl-1 font-mono-tabular text-[10px] text-[#8A8E94]">
                  ¢/kWh
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Primary Projects | EIA Rates Segmented Control */}
          <div
            role="group"
            aria-label="Map layer"
            className="inline-flex items-center p-0.5 rounded-full bg-[#F4F3EE] border border-[#E6E4DD] text-[11.5px]"
          >
            <button
              type="button"
              onClick={() => setActiveLayer('projects')}
              className={`relative px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                !isEiaMode ? 'text-white' : 'text-[#575B61] hover:text-[#111315]'
              }`}
            >
              {!isEiaMode && (
                <motion.span
                  layoutId="map-layer-pill"
                  transition={MOTION.morph}
                  className="absolute inset-0 rounded-full bg-[#111315] shadow-xs"
                />
              )}
              <span className="relative z-10">Projects</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveLayer(lastEiaLayer)}
              className={`relative px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                isEiaMode ? 'text-white' : 'text-[#575B61] hover:text-[#111315]'
              }`}
            >
              {isEiaMode && (
                <motion.span
                  layoutId="map-layer-pill"
                  transition={MOTION.morph}
                  className="absolute inset-0 rounded-full bg-[#111315] shadow-xs"
                />
              )}
              <span className="relative z-10">EIA Rates</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editorial Map Surface */}
      <div className="relative rounded-2xl bg-[#F8F8F6] border border-[#E8E6DF] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] overflow-hidden">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label={
            isEiaMode
              ? `Interactive U.S. map of EIA ${isResidential ? 'residential' : 'industrial'} electricity rates and BAAJA projects`
              : 'Interactive U.S. map of projects affected by BAAJA'
          }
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
                  stroke={getStateStroke(isSelected, isHovered)}
                  strokeWidth={getStateStrokeWidth(isSelected, isHovered)}
                  className="transition-colors duration-200 cursor-pointer"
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
                    strokeWidth={isActive ? 5.2 : isEiaMode ? 3.8 : 3.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={isEiaMode ? 0.92 : 0.85}
                  />
                  <path
                    d={routePath}
                    fill="none"
                    stroke={isEiaMode && !isActive ? '#1E293B' : color}
                    strokeWidth={isActive ? 2.6 : 1.75}
                    strokeDasharray="5 5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={isActive ? 1 : isEiaMode ? 0.72 : 0.68}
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
              const isRateEmphasized =
                isEiaMode &&
                (project.category === 'data-centers' ||
                  project.impactType === 'new-rules');
              const baseR = isRateEmphasized ? 6.2 : isEiaMode ? 4.8 : 5.4;
              const r = isSelected ? 7.8 : isHovered ? 7.2 : baseR;
              const markerOpacity =
                isEiaMode && !isRateEmphasized && !isSelected && !isHovered ? 0.82 : 1;

              return (
                <g
                  key={project.id}
                  transform={`translate(${x}, ${y})`}
                  opacity={markerOpacity}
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
                  {isRateEmphasized && !isSelected && !isHovered && (
                    <circle
                      r={r + 4.2}
                      fill="none"
                      stroke="#111315"
                      strokeWidth={1.1}
                      opacity={0.45}
                    />
                  )}
                  <circle r={r + (isEiaMode ? 2.1 : 1.8)} fill="#FFFFFF" />
                  <circle
                    r={r}
                    fill={color}
                    stroke={isRateEmphasized ? '#111315' : 'none'}
                    strokeWidth={isRateEmphasized ? 1 : 0}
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
                key={`state-${hoveredState.code}-${activeLayer}`}
                initial={{ opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 3, scale: 0.98 }}
                transition={MOTION.snappy}
                className="bg-white/95 backdrop-blur-md border border-[#E4E1DA] rounded-xl px-3.5 py-2 text-xs shadow-[0_6px_18px_rgba(17,19,21,0.07)] min-w-[210px]"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium text-[#111315]">
                    {hoveredState.name}
                  </span>
                  <span className="text-[#666A70] font-mono-tabular text-[11px]">
                    {hoveredState.count}{' '}
                    {hoveredState.count === 1 ? 'project' : 'projects'}
                  </span>
                </div>

                {isEiaMode && hoveredStateRate && (
                  <div className="mt-1.5 pt-1.5 border-t border-[#EFECE6] space-y-1">
                    {(() => {
                      const resDelta = formatDeltaVsUs(
                        hoveredStateRate.residentialCentsKwh,
                        usAvgRes
                      );
                      const indDelta = formatDeltaVsUs(
                        hoveredStateRate.industrialCentsKwh,
                        usAvgInd
                      );
                      return (
                        <>
                          <div className="flex items-baseline justify-between gap-3 text-[11.5px]">
                            <span
                              className={
                                isResidential
                                  ? 'font-medium text-[#111315]'
                                  : 'text-[#666A70]'
                              }
                            >
                              Residential
                            </span>
                            <div className="flex items-baseline gap-1.5 font-mono-tabular">
                              <span
                                className={
                                  isResidential
                                    ? 'font-semibold text-[#111315]'
                                    : 'text-[#575B61]'
                                }
                              >
                                {formatCents(hoveredStateRate.residentialCentsKwh)}/kWh
                              </span>
                              {resDelta && (
                                <span className={`text-[10.5px] ${resDelta.toneClass}`}>
                                  {resDelta.text}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-baseline justify-between gap-3 text-[11.5px]">
                            <span
                              className={
                                !isResidential
                                  ? 'font-medium text-[#111315]'
                                  : 'text-[#666A70]'
                              }
                            >
                              Industrial
                            </span>
                            <div className="flex items-baseline gap-1.5 font-mono-tabular">
                              <span
                                className={
                                  !isResidential
                                    ? 'font-semibold text-[#111315]'
                                    : 'text-[#575B61]'
                                }
                              >
                                {formatCents(hoveredStateRate.industrialCentsKwh)}/kWh
                              </span>
                              {indDelta && (
                                <span className={`text-[10.5px] ${indDelta.toneClass}`}>
                                  {indDelta.text}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="pt-0.5 text-[10px] text-[#8A8E94]">
                            {hoveredStateIsLive
                              ? `Live EIA (${hoveredStateRate.period})`
                              : `EIA Published Baseline (${EIA_BASELINE_METADATA.periodLabel})`}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key={`hint-${activeLayer}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/80 backdrop-blur-xs border border-[#EAE8E2] text-[11px] text-[#8A8E94]"
              >
                <span>
                  {isEiaMode
                    ? 'Hover any state for EIA rates · Click to inspect projects'
                    : 'Click any state or marker to inspect'}
                </span>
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

      {/* Tactile Legend Strip: Impact Markers + Smoothly Transitioned EIA Rate Scale */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-0.5 text-xs">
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

        {/* Stepped EIA ¢/kWh Choropleth Scale (appears smoothly in EIA Rates mode) */}
        <AnimatePresence mode="wait">
          {isEiaMode && (
            <motion.div
              key={activeLayer}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={MOTION.snappy}
              className="flex flex-wrap items-center gap-2 text-[11px] text-[#666A70]"
            >
              <span className="font-medium text-[#111315]">
                {isResidential ? 'Res.' : 'Ind.'} ¢/kWh
              </span>
              <div className="inline-flex items-center gap-1.5">
                {activeSteps.map((step) => (
                  <span
                    key={step.label}
                    className="inline-flex items-center gap-1 font-mono-tabular"
                  >
                    <span
                      className="w-3 h-2.5 rounded-[3px] border border-black/10 shrink-0"
                      style={{ backgroundColor: step.color }}
                    />
                    <span>{step.label}</span>
                  </span>
                ))}
              </div>
              <span className="hidden md:inline-block h-3 w-px bg-[#E6E4DD]" />
              <span className="hidden md:inline font-mono-tabular text-[10.5px] text-[#8A8E94]">
                U.S. avg {formatCents(isResidential ? usAvgRes : usAvgInd)}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
