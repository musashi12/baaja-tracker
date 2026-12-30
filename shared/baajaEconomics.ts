import type { CategoryId, ImpactType, ProjectRecord } from './baajaCatalog.js';

export type CapexBasis = 'reported' | 'benchmark';

export interface ProjectEconomics {
  capexLowB: number;
  capexHighB: number;
  capexBasis: CapexBasis;
  capexSource: string;
  constructionJobsLow: number;
  constructionJobsHigh: number;
  permanentJobsLow: number;
  permanentJobsHigh: number;
  baajaValueLowB: number;
  baajaValueHighB: number;
  baajaValueLabel: string;
  estimatedYearsSaved: [number, number] | null;
  methodologyNote: string;
}

export interface EconomicsRollup {
  capexLowB: number;
  capexHighB: number;
  baajaValueLowB: number;
  baajaValueHighB: number;
  ratepayerShieldLowB: number;
  ratepayerShieldHighB: number;
  permittingUnlockLowB: number;
  permittingUnlockHighB: number;
  constructionJobsLow: number;
  constructionJobsHigh: number;
  permanentJobsLow: number;
  permanentJobsHigh: number;
  reportedCount: number;
  benchmarkCount: number;
  totalCount: number;
}

export interface MethodologyCitation {
  name: string;
  role: string;
  detail: string;
}

export const ECONOMICS_METHODOLOGY_SUMMARY = {
  title: 'Transparent Two-Layer BAAJA Economic Value Model',
  conservativePrinciple:
    'Separates publicly disclosed project capital outlays from modeled BAAJA-attributable economic value using conservative federal WACC, permitting compression, and ratepayer cost-allocation benchmarks. Pre-BAAJA 2026 baseline projects are explicitly assigned $0 incremental BAAJA unlock.',
  carryingCostRateRange: [0.05, 0.07] as const,
  titleIVProtectionRateRange: [0.03, 0.06] as const,
  section2107RatepayerShieldPerMwUsd: [150_000, 350_000] as const,
  citations: [
    {
      name: 'NREL ATB (2024/2025)',
      role: 'Generation & Storage CapEx Benchmarks',
      detail:
        'Annual Technology Baseline overnight capital cost ranges ($/kW) for offshore wind, utility solar + BESS, geothermal, nuclear, and pumped hydro where project CapEx is undisclosed.',
    },
    {
      name: 'EIA AEO',
      role: 'Power, Gas & Large-Load Benchmarks',
      detail:
        'Annual Energy Outlook capital cost references for natural gas infrastructure, power generation, and utility-scale load growth.',
    },
    {
      name: 'LBNL Queued Up / Transmission',
      role: 'Transmission CapEx & Queue Drag',
      detail:
        'Lawrence Berkeley National Laboratory Queued Up (2026) interconnection timelines and Transmission Cost Database per-mile 500 kV AC / HVDC benchmarks.',
    },
    {
      name: 'OMB Circular A-94',
      role: 'Delay Carrying Cost & WACC',
      detail:
        'Conservative 5%–7% annual project-finance carrying & escalation cost benchmark applied to modeled permitting time savings and Title IV stay-avoidance risk.',
    },
    {
      name: 'DOE USEER / NREL JEDI',
      role: 'Direct Construction & O&M Job Multipliers',
      detail:
        'U.S. Energy & Employment Report, BLS, and NREL Jobs and Economic Development Impact direct construction job-years and ongoing facility staffing per $1B CapEx.',
    },
  ] satisfies MethodologyCitation[],
};

export const BAAJA_VALUE_LABELS: Record<ImpactType, string> = {
  accelerated: 'Permitting acceleration value',
  protected: 'Title IV permit-durability value',
  'new-rules': 'Ratepayer cost shielded (§2107)',
  benchmark: 'Pre-BAAJA baseline (no incremental unlock)',
};

interface ReportedCapexRecord {
  lowB: number;
  highB: number;
  source: string;
  contextNote?: string;
}

/**
 * Verified publicly disclosed project capital investments (USD billions).
 * Every entry reflects sponsor, DOE, FERC, FAST-41, EXIM, or public regulatory disclosures.
 * Projects without a verified standalone public CapEx figure are intentionally omitted here
 * and computed transparently via federal sector benchmarks (basis: 'benchmark').
 */
const REPORTED_CAPEX: Record<string, ReportedCapexRecord> = {
  // Transmission
  'grain-belt-express': {
    lowB: 7.0,
    highB: 11.0,
    source: 'Invenergy / DOE LPO',
    contextNote: 'Total Phase 1 & 2 HVDC corridor estimate (~$4.4–4.9B Phase 1).',
  },
  'transwest-express': {
    lowB: 3.0,
    highB: 3.0,
    source: 'TransWest Express LLC',
    contextNote: 'Disclosed $3.0B total capital investment for 732-mi WY–NV HVDC system.',
  },
  'boardman-hemingway': {
    lowB: 1.15,
    highB: 1.5,
    source: 'Idaho Power / PacifiCorp',
    contextNote: 'Utility regulatory filings estimating $1.15–1.5B for 293-mi 500 kV line.',
  },
  'swip-north': {
    lowB: 1.1,
    highB: 1.23,
    source: 'Great Basin Transmission / CAISO',
    contextNote: 'CAISO and LS Power cost estimates for 285-mi 500 kV intertie.',
  },
  'north-plains-connector': {
    lowB: 3.2,
    highB: 3.6,
    source: 'Grid United / ALLETE / DOE GDO',
    contextNote: 'Updated $3.2–3.6B HVDC East–West tie estimate (backed by $700M DOE grant).',
  },
  'marl-transmission': {
    lowB: 0.96,
    highB: 0.96,
    source: 'NextEra Energy Transmission / PJM',
    contextNote: 'Updated $960M NextEra filing for 107.5-mi 500 kV PJM reliability segment.',
  },

  // Clean Power
  'terrapower-natrium': {
    lowB: 4.0,
    highB: 4.0,
    source: 'TerraPower / DOE ARDP',
    contextNote: 'First-of-a-kind 345 MW Natrium demonstration plant ($2B DOE ARDP cost-share).',
  },
  'tva-clinch-river-smr': {
    lowB: 5.3,
    highB: 5.4,
    source: 'TVA / DOE Gen III+ SMR',
    contextNote: 'FOAK BWRX-300 overnight capital projection (~$5.3–5.4B; $400M DOE award).',
  },
  'duane-arnold-restart': {
    lowB: 1.9,
    highB: 2.5,
    source: 'NextEra Energy / DOE Loan',
    contextNote: 'Anchored by closed $1.9B DOE loan for multi-billion 615 MW restart.',
  },
  'palisades-nuclear': {
    lowB: 5.7,
    highB: 7.4,
    source: 'Holtec / DOE LPO & SMR Pathway',
    contextNote: 'Combines ~$1.5–2.0B Palisades restart ($1.52B DOE loan) and $4.2–5.4B dual Pioneer SMR-300s.',
  },
  'crane-clean-energy-tmi': {
    lowB: 1.6,
    highB: 1.6,
    source: 'Constellation Energy / DOE LPO',
    contextNote: 'Disclosed $1.6B restart CapEx ($1.0B DOE loan) under 20-yr Microsoft PPA.',
  },
  'coastal-virginia-offshore': {
    lowB: 11.7,
    highB: 11.7,
    source: 'Dominion Energy',
    contextNote: 'Updated $11.7B Dominion projection for 2.6 GW / 176-turbine commercial array.',
  },
  'empire-wind-1': {
    lowB: 5.0,
    highB: 5.0,
    source: 'Equinor',
    contextNote: 'Equinor disclosed ~$5.0B total capital outlay incl. South Brooklyn Marine Terminal.',
  },
  'southcoast-wind': {
    lowB: 5.0,
    highB: 6.0,
    source: 'Ocean Winds / Regional filings',
    contextNote: 'Disclosed ~$5–6B phased buildout range for offshore MA/RI array.',
  },
  'fervo-cape-station': {
    lowB: 4.3,
    highB: 4.8,
    source: 'Fervo Energy / DOE LPO',
    contextNote: 'Anchored by DOE $4.8B conditional commitment ($4.3B principal) for 1 GW EGS buildout.',
  },
  'hells-kitchen-geothermal': {
    lowB: 1.8,
    highB: 1.8,
    source: 'Controlled Thermal Resources',
    contextNote: 'CTR disclosed $1.8B initial multi-stage geothermal + DLE lithium capital cost.',
  },
  'goldendale-pumped-storage': {
    lowB: 2.0,
    highB: 3.0,
    source: 'Rye Development / ANL',
    contextNote: 'Rye Development and Argonne National Lab 1,200 MW closed-loop estimate (~$2.8B midpoint).',
  },
  'royal-slope-solar': {
    lowB: 0.6,
    highB: 0.9,
    source: 'FAST-41 Permitting Dashboard',
    contextNote: 'FAST-41 Dashboard $600M baseline to $900M incl. transmission for 260 MW solar + 260 MW BESS.',
  },

  // Data Centers (direct campus/power infrastructure disclosures, excluding recurring GPU refreshes)
  'meta-hyperion-louisiana': {
    lowB: 27.0,
    highB: 50.0,
    source: 'Meta / Blue Owl Project Finance',
    contextNote: 'Ranges from closed $27B SPV financing to Meta’s expanded $50B direct campus infrastructure commitment.',
  },
  'aligned-phoenix-pa': {
    lowB: 10.0,
    highB: 10.0,
    source: 'Aligned Data Centers',
    contextNote: 'Disclosed $10B investment for 2 GW three-facility campus at Shippingport.',
  },
  'stargate-abilene': {
    lowB: 11.6,
    highB: 15.0,
    source: 'Crusoe / Blue Owl JV',
    contextNote: '$11.6B committed build financing within $15B Crusoe–Blue Owl JV for 1.2 GW campus.',
  },

  // Critical Minerals & Mining
  'thacker-pass-lithium': {
    lowB: 3.83,
    highB: 3.83,
    source: 'Lithium Americas / DOE LPO',
    contextNote: 'Updated $3.83B definitive Phase 1 CapEx backed by $2.26B DOE LPO loan.',
  },
  'stibnite-gold-antimony': {
    lowB: 2.58,
    highB: 2.9,
    source: 'Perpetua Resources / EXIM',
    contextNote: 'Technical Report $2.58B initial CapEx and $2.9B EXIM senior debt approval.',
  },
  'resolution-copper': {
    lowB: 6.0,
    highB: 6.4,
    source: 'Rio Tinto / BHP',
    contextNote: 'Estimated $6.0–6.4B full underground copper mine development (>$2B invested to date).',
  },
  'rhyolite-ridge': {
    lowB: 1.7,
    highB: 1.8,
    source: 'Ioneer / DOE LPO',
    contextNote: 'Updated $1.7–1.8B lithium-boron CapEx backed by $996M closed DOE loan.',
  },
  'south32-hermosa': {
    lowB: 2.16,
    highB: 3.3,
    source: 'South32 / FAST-41',
    contextNote: '$2.16B approved Taylor zinc initial CapEx up to $3.3B full Hermosa growth capital.',
  },
  'newrange-northmet': {
    lowB: 1.2,
    highB: 1.5,
    source: 'NewRange Copper Nickel (Glencore / Teck)',
    contextNote: 'Phase 1 NorthMet technical feasibility CapEx range ($1.2–1.5B).',
  },
  'smackover-lithium-ar': {
    lowB: 1.45,
    highB: 1.45,
    source: 'Standard Lithium / Equinor / DOE',
    contextNote: 'Disclosed $1.45B Phase 1 South West Arkansas DLE CapEx ($225M DOE grant).',
  },
  'bear-lodge-rare-earth': {
    lowB: 0.35,
    highB: 0.55,
    source: 'Rare Element Resources / EXIM LOI',
    contextNote: 'Inflation-adjusted PFS ($290M historical) up to EXIM $553M commercial debt LOI.',
  },
  'kilbourne-graphite': {
    lowB: 0.16,
    highB: 0.36,
    source: 'Titan Mining / FAST-41 / EXIM',
    contextNote: '$156M localized footprint to $360M integrated FAST-41 estimate ($120M EXIM LOI).',
  },
  'ambler-arctic-ak': {
    lowB: 1.18,
    highB: 1.29,
    source: 'Ambler Metals Feasibility Study',
    contextNote: 'Feasibility Study $1.177B initial CapEx and $1.291B total life-of-mine CapEx.',
  },
  'graphite-creek-ak': {
    lowB: 1.1,
    highB: 1.1,
    source: 'Graphite One Feasibility Study (AK mine)',
    contextNote: 'Alaska upstream mine/processing CapEx ($1.1B); excludes downstream $3.9B Ohio anode plant.',
  },

  // Natural Gas & LNG
  'rio-grande-lng': {
    lowB: 31.4,
    highB: 38.1,
    source: 'NextDecade / FERC',
    contextNote: 'Trains 1–5 FID CapEx ($31.4B) plus ~$6.7B per-train benchmark for scoped Train 6.',
  },
  'cp2-lng': {
    lowB: 28.0,
    highB: 33.5,
    source: 'Venture Global / FERC',
    contextNote: 'Two-phase CP2 LNG + CP Express estimate revised from ~$28B up to $33.5B.',
  },
  'plaquemines-lng-expansion': {
    lowB: 18.0,
    highB: 18.0,
    source: 'Venture Global / FERC CP26-27',
    contextNote: 'Disclosed ~$18.0B brownfield expansion (18.6 MTPA) in FERC Docket CP26-27.',
  },
  'alaska-lng': {
    lowB: 44.5,
    highB: 54.5,
    source: 'Glenfarne / AGDC',
    contextNote: 'Updated Glenfarne/AGDC total estimate ($13.2–16.9B pipeline + $31.3–37.6B GTP/LNG).',
  },
  'southeast-gas-expansions': {
    lowB: 5.2,
    highB: 5.2,
    source: 'Kinder Morgan / SNG',
    contextNote: 'Combined $3.5B South System Expansion 4 and $1.7B Mississippi Crossing pipelines.',
  },

  // Transit & Water
  'gateway-hudson-tunnel': {
    lowB: 16.0,
    highB: 16.0,
    source: 'Gateway Development Commission / USDOT',
    contextNote: 'Official $16.0B Hudson Tunnel budget ($14B new two-tube tunnel + $2B North River rehab).',
  },
  'sites-reservoir': {
    lowB: 6.2,
    highB: 6.8,
    source: 'Sites Project Authority / USBR',
    contextNote: 'Updated $6.2–6.8B off-stream water storage estimate by Sites Project Authority.',
  },
};

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function parseNumericToken(token: string): number {
  return Number(token.replace(/,/g, ''));
}

/**
 * Parses electrical capacity in MW from a project scale string.
 * Handles ranges ("5.0–6.5 GW"), plus-suffixed ("5.6+ GW", "1,200+ MW"),
 * and comma-separated values ("2,000 MW (2 GW)").
 */
export function parseCapacityMw(scale: string): [number, number] | null {
  const match = scale.match(
    /(\d[\d,]*(?:\.\d+)?)\s*(?:[–-]\s*(\d[\d,]*(?:\.\d+)?))?\s*\+?\s*(GW|MW)\b/i
  );
  if (!match) return null;

  const rawLow = parseNumericToken(match[1]);
  const rawHigh = match[2] ? parseNumericToken(match[2]) : rawLow;
  const unit = match[3].toUpperCase();
  const multiplier = unit === 'GW' ? 1000 : 1;

  const low = rawLow * multiplier;
  const high = Math.max(low, rawHigh * multiplier);
  if (!Number.isFinite(low) || low <= 0) return null;
  return [low, high];
}

function parseMileage(text: string): number | null {
  const match = text.match(/~?(\d[\d,]*(?:\.\d+)?)\+?\s*(?:miles?|mi)\b/i);
  if (!match) return null;
  const miles = parseNumericToken(match[1]);
  return Number.isFinite(miles) && miles > 0 ? miles : null;
}

function parseMtpa(scale: string): [number, number] | null {
  const match = scale.match(
    /(\d[\d,]*(?:\.\d+)?)\s*(?:[–-]\s*(\d[\d,]*(?:\.\d+)?))?\s*MTPA\b/i
  );
  if (!match) return null;
  const low = parseNumericToken(match[1]);
  const high = match[2] ? parseNumericToken(match[2]) : low;
  if (!Number.isFinite(low) || low <= 0) return null;
  return [low, Math.max(low, high)];
}

interface BenchmarkCapexResult {
  lowB: number;
  highB: number;
  source: string;
  note: string;
}

function deriveBenchmarkCapex(project: ProjectRecord): BenchmarkCapexResult {
  const combinedText = `${project.scale} ${project.locationLabel}`;
  const sub = project.subSector.toLowerCase();
  const capMw = parseCapacityMw(project.scale);
  const miles = parseMileage(combinedText);

  if (project.category === 'transmission') {
    const isHvdc = /hvdc|±/i.test(`${project.scale} ${project.subSector}`);
    if (miles) {
      // LBNL Transmission Cost Database / WECC benchmarks:
      // HVDC (incl. converter stations): $4.5M–$6.5M/mi; 500–525 kV AC: $4.5M–$7.5M/mi
      const perMileLowM = 4.5;
      const perMileHighM = isHvdc ? 6.5 : 7.5;
      const extraNote =
        project.id === 'sunzia-transmission'
          ? ' (line-only share of Pattern Energy’s $11B integrated transmission + wind financing)'
          : '';
      return {
        lowB: round3((miles * perMileLowM) / 1000),
        highB: round3((miles * perMileHighM) / 1000),
        source: 'LBNL Transmission Cost Database benchmark',
        note: `Benchmarked from ${miles} mi ${isHvdc ? 'HVDC' : '500+ kV AC'} corridor at $${perMileLowM}–${perMileHighM}M/mi${extraNote}.`,
      };
    }

    return {
      lowB: 1.5,
      highB: 2.5,
      source: 'LBNL Transmission Cost Database benchmark',
      note: 'Benchmarked as a 300–350 mi interregional 500–600 kV transmission corridor (LBNL/WECC cost database).',
    };
  }

  if (project.category === 'clean-power') {
    if (sub.includes('offshore')) {
      const [mwLow, mwHigh] = capMw ?? [1200, 1500];
      // NREL ATB 2024/2025 fixed-bottom offshore wind: $4.0M–$5.5M/MW
      return {
        lowB: round3((mwLow * 4.0) / 1000),
        highB: round3((mwHigh * 5.5) / 1000),
        source: 'NREL ATB 2024 offshore wind benchmark',
        note: `Benchmarked from ${mwLow.toLocaleString()} MW offshore wind capacity at $4.0–5.5M/MW (NREL ATB).`,
      };
    }

    if (sub.includes('nuclear') || sub.includes('smr')) {
      const [mwLow, mwHigh] = capMw ?? [300, 600];
      const isRestart = sub.includes('restart');
      const lowPerMw = isRestart ? 2.0 : 8.0;
      const highPerMw = isRestart ? 3.0 : 12.0;
      return {
        lowB: round3((mwLow * lowPerMw) / 1000),
        highB: round3((mwHigh * highPerMw) / 1000),
        source: 'EIA AEO / NREL ATB nuclear benchmark',
        note: `Benchmarked from ${mwLow.toLocaleString()} MW nuclear capacity at $${lowPerMw}–${highPerMw}M/MW.`,
      };
    }

    if (sub.includes('geothermal')) {
      if (capMw) {
        return {
          lowB: round3((capMw[0] * 5.0) / 1000),
          highB: round3((capMw[1] * 7.0) / 1000),
          source: 'NREL ATB 2024 geothermal benchmark',
          note: `Benchmarked from ${capMw[0].toLocaleString()} MW EGS capacity at $5.0–7.0M/MW (NREL ATB).`,
        };
      }
      return {
        lowB: 1.2,
        highB: 2.0,
        source: 'NREL ATB 2024 geothermal benchmark',
        note: 'Benchmarked as commercial-scale 200–300 MW enhanced geothermal deployment (NREL ATB).',
      };
    }

    if (sub.includes('hydro') || sub.includes('pumped')) {
      const [mwLow, mwHigh] = capMw ?? [800, 1200];
      return {
        lowB: round3((mwLow * 1.8) / 1000),
        highB: round3((mwHigh * 2.6) / 1000),
        source: 'NREL ATB / DOE Hydropower benchmark',
        note: `Benchmarked from ${mwLow.toLocaleString()} MW pumped hydro storage at $1.8–2.6M/MW.`,
      };
    }

    // Utility-scale solar & storage (e.g., Larrea & Mosey federal land portfolio)
    if (capMw) {
      return {
        lowB: round3((capMw[0] * 1.8) / 1000),
        highB: round3((capMw[1] * 2.5) / 1000),
        source: 'NREL ATB 2024 solar + storage benchmark',
        note: `Benchmarked from ${capMw[0].toLocaleString()} MW utility solar + BESS at $1.8–2.5M/MW (NREL ATB).`,
      };
    }
    return {
      lowB: 1.4,
      highB: 2.0,
      source: 'NREL ATB 2024 solar + storage benchmark',
      note: 'Benchmarked for ~700 MW federal-land utility solar + co-located BESS portfolio (NREL ATB).',
    };
  }

  if (project.category === 'data-centers') {
    // Core-and-shell, cooling, and substation/power infrastructure only (excludes recurring GPU refreshes): $6M–$10M/MW
    const [mwLow, mwHigh] = capMw ?? [3000, 3000];
    const usedFallback = capMw === null;
    return {
      lowB: round3((mwLow * 6.0) / 1000),
      highB: round3((mwHigh * 10.0) / 1000),
      source: 'EIA / Industry hyperscale facility benchmark',
      note: usedFallback
        ? `Benchmarked for a representative ${mwLow.toLocaleString()} MW PJM expansion increment at $6–10M/MW facility & power CapEx (excl. IT hardware).`
        : `Benchmarked from ${mwLow.toLocaleString()} MW contracted load at $6–10M/MW facility & power CapEx (excl. IT hardware).`,
    };
  }

  if (project.category === 'mining') {
    return {
      lowB: 0.8,
      highB: 1.3,
      source: 'USGS / DOE Critical Minerals sector benchmark',
      note: 'Benchmarked from U.S. domestic hard-rock critical mineral mine and concentrator development costs.',
    };
  }

  if (project.category === 'gas-lng') {
    const mtpa = parseMtpa(project.scale);
    if (mtpa) {
      return {
        lowB: round3(mtpa[0] * 1.0),
        highB: round3(mtpa[1] * 1.3),
        source: 'EIA / FERC LNG liquefaction benchmark',
        note: `Benchmarked from ${mtpa[0]}–${mtpa[1]} MTPA liquefaction capacity at $1.0–1.3B/MTPA.`,
      };
    }
    if (miles) {
      return {
        lowB: round3((miles * 10.0) / 1000),
        highB: round3((miles * 16.0) / 1000),
        source: 'EIA / FERC interstate pipeline benchmark',
        note: `Benchmarked from ${miles} mi interstate gas pipeline expansion at $10–16M/mi.`,
      };
    }
    return {
      lowB: 2.0,
      highB: 4.0,
      source: 'EIA / FERC gas infrastructure benchmark',
      note: 'Benchmarked from FERC interstate natural gas infrastructure capital cost averages.',
    };
  }

  // transit-water fallback
  return {
    lowB: 2.0,
    highB: 4.0,
    source: 'USDOT / USBR civil infrastructure benchmark',
    note: 'Benchmarked from major federal rail/water civil capital cost ranges.',
  };
}

interface JobMultipliers {
  constructionPerBillion: [number, number];
  permanentPerBillion: [number, number];
}

function getJobMultipliers(project: ProjectRecord): JobMultipliers {
  const sub = project.subSector.toLowerCase();

  switch (project.category) {
    case 'transmission':
      return {
        constructionPerBillion: [3200, 4800],
        permanentPerBillion: [20, 40],
      };
    case 'clean-power':
      if (sub.includes('offshore')) {
        return {
          constructionPerBillion: [2200, 3400],
          permanentPerBillion: [30, 55],
        };
      }
      if (sub.includes('nuclear') || sub.includes('smr')) {
        const isPureRestart =
          sub.includes('restart') && !sub.includes('smr');
        return {
          constructionPerBillion: [3500, 5200],
          permanentPerBillion: isPureRestart ? [250, 380] : [120, 200],
        };
      }
      if (sub.includes('geothermal')) {
        return {
          constructionPerBillion: [2800, 4200],
          permanentPerBillion: [60, 110],
        };
      }
      if (sub.includes('hydro') || sub.includes('pumped')) {
        return {
          constructionPerBillion: [3800, 5500],
          permanentPerBillion: [25, 45],
        };
      }
      // Utility solar & storage
      return {
        constructionPerBillion: [3500, 5000],
        permanentPerBillion: [25, 45],
      };
    case 'data-centers':
      return {
        constructionPerBillion: [1200, 2000],
        permanentPerBillion: [30, 55],
      };
    case 'mining':
      return {
        constructionPerBillion: [2600, 4000],
        permanentPerBillion: [140, 240],
      };
    case 'gas-lng':
      return {
        constructionPerBillion: [2200, 3400],
        permanentPerBillion: [20, 35],
      };
    case 'transit-water':
      return {
        constructionPerBillion: [4500, 6500],
        permanentPerBillion: [40, 75],
      };
    default: {
      const _exhaustive: never = project.category;
      return _exhaustive;
    }
  }
}

/**
 * Estimates conservative permitting schedule compression (years saved) for
 * `impactType === 'accelerated'` projects based on enacted BAAJA statutory levers.
 * Bounded strictly within 1.0–2.5 years to remain conservative and auditable.
 */
function getAcceleratedYearsSaved(project: ProjectRecord): {
  years: [number, number];
  leverSummary: string;
} {
  const statutes = new Set(project.statutes);
  const statusLower = project.currentStatus.toLowerCase();

  // Late-stage restarts, brownfield/active-construction packages, or multi-train complexes
  // where only supplemental phases/amendments remain in active federal permitting.
  const isLateOrSupplemental =
    project.id === 'gateway-hudson-tunnel' ||
    project.id === 'duane-arnold-restart' ||
    project.id === 'crane-clean-energy-tmi' ||
    project.id === 'rio-grande-lng' ||
    (statusLower.includes('fonsi') && !statusLower.includes('eis'));

  if (isLateOrSupplemental) {
    if (project.category === 'transit-water') {
      return {
        years: [1.0, 1.8],
        leverSummary: '§1102 transit NEPA exclusions (≤20%) and §2301 NHPA §106 streamlining',
      };
    }
    if (statutes.has('divA-t5')) {
      return {
        years: [1.0, 1.8],
        leverSummary: '§1501 uncontested NRC hearing elimination and 150-day litigation cap',
      };
    }
    return {
      years: [1.0, 1.8],
      leverSummary: '2-yr EIS ceiling for expansion phases, 150-day claim cap, and remand-without-vacatur',
    };
  }

  // High-compression pathways: FERC §2101 interstate backstop siting, geothermal CX,
  // or multi-agency EIS + CWA §401/§404 veto/10-yr permit reforms.
  if (project.category === 'transmission' && statutes.has('divB-2101')) {
    return {
      years: [1.5, 2.5],
      leverSummary: 'FERC §2101 backstop siting, 2-yr EIS cap, and 150-day litigation cap',
    };
  }

  if (statutes.has('divB-2221')) {
    return {
      years: [1.5, 2.5],
      leverSummary: 'Subtitle C (§§2221–2229) geothermal NEPA exclusions and 150-day claim cap',
    };
  }

  if (
    statutes.has('divA-t2') &&
    (project.category === 'mining' || project.category === 'gas-lng' || project.category === 'transit-water')
  ) {
    return {
      years: [1.5, 2.5],
      leverSummary: '2-yr EIS cap, CWA §401/§404 reform (§§1202–1205), and 150-day litigation cap',
    };
  }

  if (statutes.has('divA-t5')) {
    return {
      years: [1.2, 2.2],
      leverSummary: '§1501 uncontested NRC hearing reform and 2-yr EIS ceiling',
    };
  }

  // Standard active EIS / FAST-41 / BLM / BOEM acceleration
  return {
    years: [1.2, 2.0],
    leverSummary: '2-yr NEPA EIS cap, concurrent ESA §7 / §2213–2215 rules, and 150-day claim cap',
  };
}

function getSection2107LoadMw(project: ProjectRecord): {
  mwLow: number;
  mwHigh: number;
  parsedFromScale: boolean;
} {
  const parsed = parseCapacityMw(project.scale);
  if (parsed) {
    return { mwLow: parsed[0], mwHigh: parsed[1], parsedFromScale: true };
  }
  // Conservative representative PJM backlog increment for multi-GW corridors without a single MW number
  return { mwLow: 3000, mwHigh: 3000, parsedFromScale: false };
}

export function getProjectEconomics(project: ProjectRecord): ProjectEconomics {
  const reported = REPORTED_CAPEX[project.id];
  const benchmark = reported ? null : deriveBenchmarkCapex(project);

  const capexLowB = round3(reported ? reported.lowB : benchmark!.lowB);
  const capexHighB = round3(reported ? reported.highB : benchmark!.highB);
  const capexBasis: CapexBasis = reported ? 'reported' : 'benchmark';
  const capexSource = reported ? reported.source : benchmark!.source;

  const jobMult = getJobMultipliers(project);
  const constructionJobsLow = Math.max(
    1,
    Math.round(capexLowB * jobMult.constructionPerBillion[0])
  );
  const constructionJobsHigh = Math.max(
    constructionJobsLow,
    Math.round(capexHighB * jobMult.constructionPerBillion[1])
  );
  const permanentJobsLow = Math.max(
    1,
    Math.round(capexLowB * jobMult.permanentPerBillion[0])
  );
  const permanentJobsHigh = Math.max(
    permanentJobsLow,
    Math.round(capexHighB * jobMult.permanentPerBillion[1])
  );

  const baajaValueLabel = BAAJA_VALUE_LABELS[project.impactType];
  let baajaValueLowB = 0;
  let baajaValueHighB = 0;
  let estimatedYearsSaved: [number, number] | null = null;
  let impactNote = '';

  const [waccLow, waccHigh] = ECONOMICS_METHODOLOGY_SUMMARY.carryingCostRateRange;
  const [protLow, protHigh] = ECONOMICS_METHODOLOGY_SUMMARY.titleIVProtectionRateRange;
  const [shieldLowUsd, shieldHighUsd] =
    ECONOMICS_METHODOLOGY_SUMMARY.section2107RatepayerShieldPerMwUsd;

  switch (project.impactType) {
    case 'accelerated': {
      const { years, leverSummary } = getAcceleratedYearsSaved(project);
      estimatedYearsSaved = years;
      baajaValueLowB = round3(capexLowB * years[0] * waccLow);
      baajaValueHighB = round3(capexHighB * years[1] * waccHigh);
      impactNote = `Modeled ${years[0].toFixed(1)}–${years[1].toFixed(1)} yrs saved via ${leverSummary} × 5%–7% annual OMB/WACC carrying cost.`;
      break;
    }
    case 'protected': {
      estimatedYearsSaved = null;
      baajaValueLowB = round3(capexLowB * protLow);
      baajaValueHighB = round3(capexHighB * protHigh);
      impactNote =
        'Modeled at 3%–6% of CapEx for avoided post-ROD revocation/vacatur construction-halt exposure under Title IV §1401.';
      break;
    }
    case 'new-rules': {
      estimatedYearsSaved = null;
      const { mwLow, mwHigh, parsedFromScale } = getSection2107LoadMw(project);
      baajaValueLowB = round3((mwLow * shieldLowUsd) / 1e9);
      baajaValueHighB = round3((mwHigh * shieldHighUsd) / 1e9);
      const mwLabel =
        mwLow === mwHigh
          ? `${mwLow.toLocaleString()} MW`
          : `${mwLow.toLocaleString()}–${mwHigh.toLocaleString()} MW`;
      const ercotQualifier = project.states.includes('TX')
        ? ' (ERCOT sits outside FERC wholesale tariffs; models federalized large-load cost allocation alongside §2114 EIA tracking and <5 MW BTM gas limits)'
        : '';
      impactNote = `Modeled ${mwLabel}${parsedFromScale ? '' : ' representative PJM backlog increment'} × $150k–$350k/MW of embedded + incremental grid upgrades shifted off residential ratepayers under §2107${ercotQualifier}.`;
      break;
    }
    case 'benchmark': {
      estimatedYearsSaved = null;
      baajaValueLowB = 0;
      baajaValueHighB = 0;
      impactNote =
        'Energized or federally permitted in 2026 prior to BAAJA; assigned $0 incremental BAAJA value as a pre-reform baseline.';
      break;
    }
    default: {
      const _exhaustive: never = project.impactType;
      throw new Error(`Unhandled impactType: ${String(_exhaustive)}`);
    }
  }

  const capexContext = reported
    ? reported.contextNote ?? `Publicly reported CapEx (${reported.source}).`
    : benchmark!.note;
  const methodologyNote = `${capexContext} ${impactNote}`;

  return {
    capexLowB,
    capexHighB,
    capexBasis,
    capexSource,
    constructionJobsLow,
    constructionJobsHigh,
    permanentJobsLow,
    permanentJobsHigh,
    baajaValueLowB,
    baajaValueHighB,
    baajaValueLabel,
    estimatedYearsSaved,
    methodologyNote,
  };
}

export function aggregateEconomics(projects: ProjectRecord[]): EconomicsRollup {
  let capexLowMilli = 0;
  let capexHighMilli = 0;
  let baajaValueLowMilli = 0;
  let baajaValueHighMilli = 0;
  let ratepayerShieldLowMilli = 0;
  let ratepayerShieldHighMilli = 0;
  let permittingUnlockLowMilli = 0;
  let permittingUnlockHighMilli = 0;
  let constructionJobsLow = 0;
  let constructionJobsHigh = 0;
  let permanentJobsLow = 0;
  let permanentJobsHigh = 0;
  let reportedCount = 0;
  let benchmarkCount = 0;

  for (const project of projects) {
    const econ = getProjectEconomics(project);

    capexLowMilli += Math.round(econ.capexLowB * 1000);
    capexHighMilli += Math.round(econ.capexHighB * 1000);
    baajaValueLowMilli += Math.round(econ.baajaValueLowB * 1000);
    baajaValueHighMilli += Math.round(econ.baajaValueHighB * 1000);

    if (project.impactType === 'new-rules') {
      ratepayerShieldLowMilli += Math.round(econ.baajaValueLowB * 1000);
      ratepayerShieldHighMilli += Math.round(econ.baajaValueHighB * 1000);
    } else if (
      project.impactType === 'accelerated' ||
      project.impactType === 'protected'
    ) {
      permittingUnlockLowMilli += Math.round(econ.baajaValueLowB * 1000);
      permittingUnlockHighMilli += Math.round(econ.baajaValueHighB * 1000);
    }

    constructionJobsLow += econ.constructionJobsLow;
    constructionJobsHigh += econ.constructionJobsHigh;
    permanentJobsLow += econ.permanentJobsLow;
    permanentJobsHigh += econ.permanentJobsHigh;

    if (econ.capexBasis === 'reported') {
      reportedCount += 1;
    } else {
      benchmarkCount += 1;
    }
  }

  return {
    capexLowB: capexLowMilli / 1000,
    capexHighB: capexHighMilli / 1000,
    baajaValueLowB: baajaValueLowMilli / 1000,
    baajaValueHighB: baajaValueHighMilli / 1000,
    ratepayerShieldLowB: ratepayerShieldLowMilli / 1000,
    ratepayerShieldHighB: ratepayerShieldHighMilli / 1000,
    permittingUnlockLowB: permittingUnlockLowMilli / 1000,
    permittingUnlockHighB: permittingUnlockHighMilli / 1000,
    constructionJobsLow,
    constructionJobsHigh,
    permanentJobsLow,
    permanentJobsHigh,
    reportedCount,
    benchmarkCount,
    totalCount: projects.length,
  };
}

function formatBillionNumber(valueB: number): string {
  if (valueB >= 100) {
    return Math.round(valueB).toLocaleString('en-US');
  }
  return valueB.toFixed(1);
}

/**
 * Formats a USD billions range concisely:
 * - (0, 0) -> "Baseline"
 * - (7.0, 11.0) -> "$7.0–11.0B"
 * - (16.0, 16.0) -> "$16.0B"
 * - (0.34, 0.62) -> "$340–620M"
 * - (0.75, 1.4) -> "$750M–$1.4B"
 */
export function formatBillionsRange(lowB: number, highB: number): string {
  if (!Number.isFinite(lowB) || !Number.isFinite(highB)) {
    return 'Baseline';
  }
  const safeLow = Math.max(0, Math.min(lowB, highB));
  const safeHigh = Math.max(0, Math.max(lowB, highB));

  if (safeHigh <= 0) {
    return 'Baseline';
  }

  // Sub-billion range -> millions
  if (safeHigh < 1.0) {
    const lowM = Math.round(safeLow * 1000);
    const highM = Math.round(safeHigh * 1000);
    if (highM < 1) {
      return '<$1M';
    }
    if (lowM === highM) {
      return `$${highM.toLocaleString('en-US')}M`;
    }
    return `$${lowM.toLocaleString('en-US')}–${highM.toLocaleString('en-US')}M`;
  }

  // Mixed sub-billion low and multi-billion high
  if (safeLow < 1.0) {
    const lowM = Math.round(safeLow * 1000);
    const highStr = formatBillionNumber(safeHigh);
    if (lowM >= 1000) {
      return `1.0` === highStr ? `$${highStr}B` : `$1.0–${highStr}B`;
    }
    const lowLabel = lowM < 1 ? '<$1M' : `$${lowM.toLocaleString('en-US')}M`;
    return `${lowLabel}–$${highStr}B`;
  }

  // Both >= $1B
  const lowStr = formatBillionNumber(safeLow);
  const highStr = formatBillionNumber(safeHigh);
  if (lowStr === highStr) {
    return `$${highStr}B`;
  }
  return `$${lowStr}–${highStr}B`;
}

function formatJobsUnitCompact(value: number): string {
  if (value >= 999_500) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  const k = value / 1000;
  if (k >= 100) {
    return `${Math.round(k).toLocaleString('en-US')}k`;
  }
  return `${k.toFixed(1)}k`;
}

/**
 * Formats an estimated job range concisely:
 * - (4200, 6800) -> "4.2k–6.8k"
 * - (850, 1400) -> "850–1,400"
 * - (784362, 1493571) -> "784k–1.5M"
 * - (1200000, 1600000) -> "1.2M–1.6M"
 */
export function formatJobsRange(low: number, high: number): string {
  if (!Number.isFinite(low) || !Number.isFinite(high)) {
    return '0';
  }
  const safeLow = Math.max(0, Math.round(Math.min(low, high)));
  const safeHigh = Math.max(0, Math.round(Math.max(low, high)));

  if (safeHigh === 0) {
    return '0';
  }

  if (safeLow >= 1000 || safeHigh >= 10_000) {
    const lo = formatJobsUnitCompact(safeLow);
    const hi = formatJobsUnitCompact(safeHigh);
    return lo === hi ? hi : `${lo}–${hi}`;
  }

  const loStr = safeLow.toLocaleString('en-US');
  const hiStr = safeHigh.toLocaleString('en-US');
  return loStr === hiStr ? hiStr : `${loStr}–${hiStr}`;
}

/**
 * Compact USD formatter for federal awards (USAspending) and single dollar figures:
 * - 1_400_000_000 -> "$1.4B"
 * - 2_500_000 -> "$2.5M"
 * - 492_000 -> "$492k"
 */
export function formatUsdCompact(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '$0';
  }
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);

  if (abs >= 999_500_000) {
    const billions = abs / 1e9;
    const formatted =
      billions >= 100
        ? Math.round(billions).toLocaleString('en-US')
        : billions.toFixed(1);
    return `${sign}$${formatted}B`;
  }
  if (abs >= 999_500) {
    const millions = abs / 1e6;
    const formatted =
      millions >= 100
        ? Math.round(millions).toLocaleString('en-US')
        : millions.toFixed(1);
    return `${sign}$${formatted}M`;
  }
  if (abs >= 1000) {
    return `${sign}$${Math.round(abs / 1000).toLocaleString('en-US')}k`;
  }
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

/**
 * Helper to expose the list of categories supported by the model for sanity checks.
 */
export const SUPPORTED_ECONOMIC_CATEGORIES: readonly CategoryId[] = [
  'transmission',
  'clean-power',
  'data-centers',
  'mining',
  'gas-lng',
  'transit-water',
] as const;
