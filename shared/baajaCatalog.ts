export type CategoryId =
  | 'transmission'
  | 'clean-power'
  | 'data-centers'
  | 'mining'
  | 'gas-lng'
  | 'transit-water';

export type ImpactType = 'accelerated' | 'protected' | 'new-rules' | 'benchmark';

export interface StatuteRef {
  id: string;
  citation: string;
  division: 'Division A (EPW)' | 'Division B (ENR)';
  title: string;
  summary: string;
  effectiveTiming: string;
}

export interface FederalFiling {
  documentNumber: string;
  title: string;
  type: string;
  publicationDate: string;
  agency: string;
  htmlUrl: string;
  abstract?: string | null;
  matchedProjectId?: string;
  matchedProjectName?: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  sponsor: string;
  category: CategoryId;
  subSector: string;
  states: string[];
  locationLabel: string;
  coordinates: [number, number]; // [lng, lat]
  routeCoordinates?: [number, number][];
  scale: string;
  leadAgency: string;
  registryProgram: 'FAST-41 Covered' | 'FAST-41 Transparency' | 'FERC Docket' | 'NRC License' | 'BLM / USFS' | 'DOT / USBR';
  docketOrId?: string;
  currentStatus: string;
  impactType: ImpactType;
  impactSummary: string;
  baajaMechanism: string;
  beforeAfter: {
    before: string;
    after: string;
  };
  statutes: string[];
  sourceLabel: string;
  sourceUrl: string;
  federalRegisterQuery?: {
    term: string;
    agencySlug?: string;
  };
}

export interface StateElectricityMetric {
  stateCode: string;
  period: string;
  residentialCentsKwh: number | null;
  industrialCentsKwh: number | null;
  allSectorCentsKwh: number | null;
}

export interface CourtCaseItem {
  id: string;
  caseName: string;
  court: string;
  dateFiled: string;
  docketNumber: string;
  absoluteUrl: string;
  matchedProjectId?: string;
  matchedProjectName?: string;
}

export interface CongressActionItem {
  actionDate: string;
  text: string;
  chamber?: string;
  sourceUrl: string;
}

export interface Fast41MilestoneItem {
  name: string;
  targetDate: string | null;
  actualDate: string | null;
}

export interface Fast41ProjectSync {
  projectId: string;
  title: string;
  status: string;
  leadAgency: string;
  dashboardUrl: string;
  completedMilestones: number;
  totalMilestones: number;
  nextMilestone?: Fast41MilestoneItem | null;
  latestActualMilestone?: Fast41MilestoneItem | null;
}

export interface FederalAwardItem {
  awardId: string;
  recipientName: string;
  awardAmount: number;
  awardingAgency: string;
  startDate: string | null;
  description: string;
  awardUrl: string;
}

export interface EnrichedProject extends ProjectRecord {
  liveFilings: FederalFiling[];
  courtCases?: CourtCaseItem[];
  fast41?: Fast41ProjectSync;
  federalAwards?: FederalAwardItem[];
}

export interface RolloutMilestone {
  id: string;
  date: string;
  dateLabel: string;
  title: string;
  agency: string;
  section: string;
  status: 'enacted' | 'active' | 'upcoming';
  description: string;
}

export interface SourceHealth {
  federalRegister: { configured: boolean; count: number; matchedProjects: number };
  fast41?: { configured: boolean; matchedProjects: number; totalRecords: number; error: string | null };
  usaSpending?: { configured: boolean; matchedProjects: number; awardCount: number; error: string | null };
  eia: { configured: boolean; stateCount: number; latestPeriod: string | null; error: string | null };
  courtListener: { configured: boolean; caseCount: number; error: string | null };
  congress: { configured: boolean; actionCount: number; error: string | null };
  llm: { configured: boolean; provider: string | null };
}

export interface SyncStatus {
  lastSyncedAt: string | null;
  source: string;
  feedCount: number;
  matchedProjectsCount: number;
  isSyncing: boolean;
  lastError: string | null;
  sources?: SourceHealth;
}

export interface DashboardPayload {
  law: typeof LAW_METADATA;
  queue: typeof NATIONAL_QUEUE_DATA;
  sync: SyncStatus;
  projects: EnrichedProject[];
  feed: FederalFiling[];
  milestones: RolloutMilestone[];
  stateRates?: Record<string, StateElectricityMetric>;
  courtCases?: CourtCaseItem[];
  congressActions?: CongressActionItem[];
}

export const LAW_METADATA = {
  shortName: 'BAAJA',
  fullName: 'Bipartisan American Affordability and Jobs Act of 2026',
  publicLaw: 'Public Law 119-155',
  billNumber: 'H.R. 2347',
  pages: 494,
  introducedDate: '2026-09-30',
  senatePassedDate: '2026-11-19',
  senateVote: '62–33',
  housePassedDate: '2026-12-01',
  houseVote: '249–176',
  signedDate: '2026-12-03',
  sponsors: [
    'Sen. Shelley Moore Capito (R-WV)',
    'Sen. Sheldon Whitehouse (D-RI)',
    'Sen. Mike Lee (R-UT)',
    'Sen. Martin Heinrich (D-NM)',
  ],
};

export const NATIONAL_QUEUE_DATA = {
  source: 'Lawrence Berkeley National Laboratory — Queued Up: 2026 Edition',
  totalGW: 2061,
  totalProjects: 8200,
  fast41Active: '85+',
  withdrawn2025GW: 750,
  medianWaitYears: '5+ yrs',
  breakdown: [
    { label: 'Solar', gw: 773, yoy: '-19%', color: '#D97706' },
    { label: 'Storage', gw: 749, yoy: '-16%', color: '#0F766E' },
    { label: 'Natural Gas', gw: 253, yoy: '+86%', color: '#475569' },
    { label: 'Wind', gw: 220, yoy: '-19%', color: '#2563EB' },
    { label: 'Other', gw: 66, yoy: '—', color: '#7C3AED' },
  ],
};

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'transmission', label: 'Transmission' },
  { id: 'clean-power', label: 'Clean Power' },
  { id: 'data-centers', label: 'Data Centers' },
  { id: 'mining', label: 'Critical Minerals' },
  { id: 'gas-lng', label: 'Gas & LNG' },
  { id: 'transit-water', label: 'Transit & Water' },
];

export const IMPACT_META: Record<
  ImpactType,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  accelerated: {
    label: 'Potential acceleration',
    shortLabel: 'Potential acceleration',
    color: '#0F766E',
    description:
      'Active reviews potentially eligible for 1–2 yr NEPA ceilings, 150-day litigation limits, FERC siting (§2101), CWA §401/§404, ESA §7, or sector exclusions (agency implementing rules pending).',
  },
  protected: {
    label: 'Permit Protected (Title IV)',
    shortLabel: 'Permit Protected',
    color: '#2563EB',
    description:
      'Holds issued federal permits or RODs; Title IV §1401 bars arbitrary federal revocation and remand-without-vacatur prevents procedural shutdowns.',
  },
  'new-rules': {
    label: 'Potential §2107 Cost Rules',
    shortLabel: 'Potential §2107 Rules',
    color: '#D97706',
    description:
      'Computational load sites may be covered by FERC embedded + incremental transmission pricing once FERC defines eligible customers by rule (NOPR due Mar 3, 2027), alongside prospective FPA §229 retail rules and §2114 EIA Form 861 reporting.',
  },
  benchmark: {
    label: '2026 Permitting Benchmark',
    shortLabel: 'Benchmark',
    color: '#6B7280',
    description:
      'Major projects energized or federally completed in 2026 serving as real-world baselines for the multi-year delays BAAJA was enacted to compress.',
  },
};

export const STATUTES: Record<string, StatuteRef> = {
  'divA-t1': {
    id: 'divA-t1',
    citation: 'Div. A, Title I (NEPA & §1102)',
    division: 'Division A (EPW)',
    title: 'NEPA Modernization, 1–2 Yr Caps, DOE Loan & Transit Exclusions, 150-Day Cap',
    summary:
      'Codifies 1-year EA and 2-year EIS ceilings, exempts transit upgrades ≤20% (§1102) and private projects whose only federal nexus is a DOE loan/guarantee, caps lawsuits at 150 days (appellate courts, commenters only), and defaults to remand-without-vacatur (180-day fix).',
    effectiveTiming: 'Immediate; agency NEPA rules due Jun 1, 2027',
  },
  'divA-t2': {
    id: 'divA-t2',
    citation: 'Div. A, Title II (§§1202, 1204–1205)',
    division: 'Division A (EPW)',
    title: 'Clean Water Act §401 & §404 Reform',
    summary:
      'Sets a "clear and convincing evidence" bar for state/tribal §401 denials (§1202), extends §404 Nationwide Permits from 5 to 10 years and constrains EPA veto timing (§1204), and caps §404 lawsuits at 150 days with remand-without-vacatur (§1205).',
    effectiveTiming: 'Immediate (Dec 3, 2026)',
  },
  'divA-t3': {
    id: 'divA-t3',
    citation: 'Div. A, Title III (ESA)',
    division: 'Division A (EPW)',
    title: 'Endangered Species Act §7 Alignment',
    summary:
      'Shortens targeted Section 7 consultation timelines (90 to 60 days), aligns wildlife reviews concurrently with NEPA clocks, and exempts qualifying rights-of-way and categorical exclusions.',
    effectiveTiming: 'Immediate (Dec 3, 2026)',
  },
  'divA-t4': {
    id: 'divA-t4',
    citation: 'Div. A, Title IV (§1401)',
    division: 'Division A (EPW)',
    title: 'Project Certainty & Federal Permit Durability',
    summary:
      'Prohibits federal agencies from arbitrarily revoking, suspending, or materially altering validly issued permits and authorizations for non-federal sponsors absent fraud, court order, or clear safety hazards.',
    effectiveTiming: 'Immediate (Dec 3, 2026)',
  },
  'divA-t5': {
    id: 'divA-t5',
    citation: 'Div. A, Title V (§1501 NRC)',
    division: 'Division A (EPW)',
    title: 'Uncontested Nuclear Licensing Hearing Reform',
    summary:
      'Amends Atomic Energy Act §189(a) to eliminate mandatory NRC public hearings for uncontested nuclear reactor construction permits, operating licenses, and restart amendments.',
    effectiveTiming: 'Immediate (Dec 3, 2026)',
  },
  'divB-2101': {
    id: 'divB-2101',
    citation: 'Div. B, §§2101 & 2103',
    division: 'Division B (ENR)',
    title: 'Expanded FERC Backstop Siting & Interregional Planning',
    summary:
      'Amends Federal Power Act §216 to remove the prior DOE NIETC prerequisite, empowering FERC to site stalled 230 kV+ interstate lines directly and codifying beneficiary-pays regional planning.',
    effectiveTiming: 'FERC rule due Jun 1, 2027',
  },
  'divB-2102': {
    id: 'divB-2102',
    citation: 'Div. B, §§2102 & 2109',
    division: 'Division B (ENR)',
    title: 'Existing-ROW Reconductoring & Grid-Enhancing Tech',
    summary:
      'Grants statutory NEPA and NHPA exclusions for reconductoring and upgrading transmission lines within existing rights-of-way and promotes grid-enhancing advanced transmission technologies.',
    effectiveTiming: 'Immediate exclusions',
  },
  'divB-2107': {
    id: 'divB-2107',
    citation: 'Div. B, §§2107, 2114 & 2117',
    division: 'Division B (ENR)',
    title: 'Computational Load Ratepayer Protection & EIA Form 861 Reporting',
    summary:
      'Directs FERC (within 90 days) to revise its 1994 pricing policy and propose embedded + incremental transmission rates for eligible computational load customers (defined by FERC rule—no statutory MW cutoff in enrolled law), adds FPA §229 prohibiting retail cost-shifting with upfront financial assurances and state open seasons, requires EIA Form 861 revision by Jan 1, 2027 (§2114), and creates a DOE Data Center Community Assistance Program (§2117).',
    effectiveTiming: 'EIA Form 861 due Jan 1, 2027; FERC NPRM due Mar 3, 2027',
  },
  'divB-2110': {
    id: 'divB-2110',
    citation: 'Div. B, §§2106 & 2110',
    division: 'Division B (ENR)',
    title: 'Interconnection Queue & Consolidated Planning',
    summary:
      'Directs FERC to expedite generator interconnection queues and consolidate transmission and interconnection planning across U.S. grid regions.',
    effectiveTiming: 'Due Jun 2028',
  },
  'divB-2213': {
    id: 'divB-2213',
    citation: 'Div. B, §§2213–2215',
    division: 'Division B (ENR)',
    title: 'Onshore Renewables, Grid ROW & Hardrock Mill Sites',
    summary:
      'Accelerates federal onshore solar/wind permitting (§2213), streamlines electric grid rights-of-way (§2214), and resolves federal land-use rules for hardrock mining mill sites (§2215).',
    effectiveTiming: 'Immediate & DOI guidance 2027',
  },
  'divB-2221': {
    id: 'divB-2221',
    citation: 'Div. B, §§2221–2229',
    division: 'Division B (ENR)',
    title: 'Geothermal Categorical Exclusions & Leasing Reform',
    summary:
      'Expands geothermal NEPA categorical exclusions, establishes a Geothermal Ombudsman & Task Force, reforms royalties/leasing, and directs publication of a federal Geothermal Gold Book.',
    effectiveTiming: 'Immediate & DOI rollout 2027',
  },
  'divB-2231': {
    id: 'divB-2231',
    citation: 'Div. B, §§2231–2234',
    division: 'Division B (ENR)',
    title: 'Hydropower Market Barriers & Licensing Reform',
    summary:
      'Directs FERC to identify and remove market barriers to hydropower and pumped storage, streamlines license conditions, and simplifies maintenance approvals.',
    effectiveTiming: 'FERC actions 2027',
  },
  'divB-2251': {
    id: 'divB-2251',
    citation: 'Div. B, §§2251–2252',
    division: 'Division B (ENR)',
    title: 'Offshore Energy & Subsea Transmission',
    summary:
      'Establishes permitting durability and interregional subsea transmission planning provisions for Outer Continental Shelf energy infrastructure.',
    effectiveTiming: 'Immediate & BOEM/FERC 2027',
  },
  'divB-2261': {
    id: 'divB-2261',
    citation: 'Div. B, §2261 (DOE Nuclear)',
    division: 'Division B (ENR)',
    title: 'Department of Energy Nuclear Transparency Act',
    summary:
      'Requires 72-hour advance public announcement by the Department of Energy before significant federal actions involving covered nuclear facilities.',
    effectiveTiming: 'Immediate (Dec 3, 2026)',
  },
  'divB-2301': {
    id: 'divB-2301',
    citation: 'Div. B, §2301 (NHPA §106)',
    division: 'Division B (ENR)',
    title: 'Historic Preservation §106 Streamlining & Tribal Grants',
    summary:
      'Revises National Historic Preservation Act Section 106 review scope and timelines while authorizing Historic Preservation Fund grants for Tribal Historic Preservation Officers (§2302).',
    effectiveTiming: 'Immediate (Dec 3, 2026)',
  },
};

export const PROJECTS_CATALOG: ProjectRecord[] = [
  // ==================== TRANSMISSION (7) ====================
  {
    id: 'grain-belt-express',
    name: 'Grain Belt Express (Phase 1 & 2)',
    sponsor: 'Invenergy',
    category: 'transmission',
    subSector: 'HVDC Transmission',
    states: ['KS', 'MO', 'IL', 'IN'],
    locationLabel: 'Kansas → Indiana (~800 mi)',
    coordinates: [-93.4, 38.9],
    routeCoordinates: [
      [-100.02, 37.75],
      [-94.58, 39.1],
      [-91.4, 39.65],
      [-87.41, 39.09],
    ],
    scale: '5,000 MW ±600 kV HVDC',
    leadAgency: 'DOE / FERC',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Phase 1 pre-construction; voluntary easements largely secured',
    impactType: 'accelerated',
    impactSummary: 'FERC §2101 backstop siting & 150-day claim limit clear Phase 2 hurdles.',
    baajaMechanism:
      'Division B §2101 grants FERC direct interstate siting authority without a prior DOE corridor designation, strengthening Phase 2 (IL/IN) pathways while Title I caps remaining federal permit challenges at 150 days.',
    beforeAfter: {
      before: 'Required fragmented multi-state approvals with multi-year APA litigation risk.',
      after: 'Backed by federal interregional planning (§2103), FERC §2101 siting backstop, and 150-day claim caps.',
    },
    statutes: ['divB-2101', 'divA-t1', 'divA-t4'],
    sourceLabel: 'Permitting Dashboard (FAST-41)',
    sourceUrl: 'https://www.permits.performance.gov/',
    federalRegisterQuery: { term: '"Grain Belt Express"' },
  },
  {
    id: 'transwest-express',
    name: 'TransWest Express',
    sponsor: 'TransWest Express LLC',
    category: 'transmission',
    subSector: 'HVDC Transmission',
    states: ['WY', 'CO', 'UT', 'NV'],
    locationLabel: 'Wyoming → Nevada (732 mi)',
    coordinates: [-110.8, 39.2],
    routeCoordinates: [
      [-107.23, 41.79],
      [-108.55, 40.25],
      [-112.45, 39.05],
      [-114.95, 35.95],
    ],
    scale: '3,000 MW HVDC · 732 miles',
    leadAgency: 'BLM',
    registryProgram: 'BLM / USFS',
    currentStatus: 'Under active physical construction across Intermountain West',
    impactType: 'protected',
    impactSummary: 'Title IV §1401 locks in multi-state BLM rights-of-way during buildout.',
    baajaMechanism:
      'Having cleared decades of federal siting, TransWest Express benefits directly from Title IV §1401 barring arbitrary revocation of valid federal authorizations and remand-without-vacatur if collateral disputes arise.',
    beforeAfter: {
      before: 'Vulnerable to mid-construction stays or federal right-of-way reconsideration.',
      after: 'Valid federal permits protected under §1401; procedural defects cannot halt construction.',
    },
    statutes: ['divA-t4', 'divA-t1', 'divB-2101'],
    sourceLabel: 'WECC & BLM',
    sourceUrl: 'https://www.wecc.org/',
    federalRegisterQuery: { term: '"TransWest Express"' },
  },
  {
    id: 'greenlink-north',
    name: 'Greenlink North',
    sponsor: 'NV Energy',
    category: 'transmission',
    subSector: '525 kV Transmission',
    states: ['NV'],
    locationLabel: 'Ely → Yerington, NV (~235 mi)',
    coordinates: [-117.1, 39.35],
    routeCoordinates: [
      [-114.89, 39.25],
      [-117.07, 39.49],
      [-119.16, 38.99],
    ],
    scale: '525 kV AC · ~235 miles',
    leadAgency: 'BLM',
    registryProgram: 'BLM / USFS',
    currentStatus: 'Federal land siting & environmental review',
    impactType: 'accelerated',
    impactSummary: '2-year EIS cap and concurrent ESA §7 clocks unblock BLM review delays.',
    baajaMechanism:
      'Greenlink North stalled on federal land reviews and environmental litigation. Title I caps EIS timelines and narrows NEPA scope, while Title III aligns ESA §7 habitat consultations concurrently.',
    beforeAfter: {
      before: 'Prolonged BLM NEPA review and open-ended litigation exposure on federal lands.',
      after: 'Enforceable 2-year EIS cap, concurrent ESA §7 clocks, and 150-day post-ROD litigation cutoff.',
    },
    statutes: ['divA-t1', 'divA-t3', 'divB-2213'],
    sourceLabel: 'BLM & WECC',
    sourceUrl: 'https://www.wecc.org/',
    federalRegisterQuery: { term: '"Greenlink North"', agencySlug: 'land-management-bureau' },
  },
  {
    id: 'silver-rock-transmission',
    name: 'Silver Rock Transmission',
    sponsor: 'Silver Rock Transmission',
    category: 'transmission',
    subSector: 'Interregional Grid',
    states: ['UT', 'NV'],
    locationLabel: 'Utah → Nevada',
    coordinates: [-114.1, 38.55],
    routeCoordinates: [
      [-112.95, 38.4],
      [-115.1, 38.7],
    ],
    scale: 'High-voltage geothermal & data center corridor',
    leadAgency: 'BLM',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Active FAST-41 Permitting Dashboard review',
    impactType: 'accelerated',
    impactSummary: 'Expedited by 150-day FAST-41 claim cap and §2214 electric grid ROW rules.',
    baajaMechanism:
      'Built to move Utah geothermal power to Nevada load and data centers, Silver Rock qualifies for shortened 150-day FAST-41 judicial windows, §2214 grid ROW streamlining, and §2101 planning rules.',
    beforeAfter: {
      before: '2-year FAST-41 judicial window and fragmented federal transmission reviews.',
      after: '150-day claim limit, unified federal review timelines, and §2214 grid permitting acceleration.',
    },
    statutes: ['divA-t1', 'divB-2101', 'divB-2213'],
    sourceLabel: 'Permitting Dashboard (FAST-41)',
    sourceUrl: 'https://www.permits.performance.gov/',
    federalRegisterQuery: { term: '"Silver Rock" transmission' },
  },
  {
    id: 'boardman-hemingway',
    name: 'Boardman to Hemingway (B2H)',
    sponsor: 'Idaho Power / PacifiCorp',
    category: 'transmission',
    subSector: '500 kV Transmission',
    states: ['OR', 'ID'],
    locationLabel: 'Boardman, OR → Melba, ID',
    coordinates: [-118.15, 44.65],
    routeCoordinates: [
      [-119.7, 45.84],
      [-117.83, 44.78],
      [-116.53, 43.37],
    ],
    scale: '500 kV AC · ~293 miles',
    leadAgency: 'BLM / USFS',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Post-ROD construction & right-of-way execution',
    impactType: 'protected',
    impactSummary: 'Title IV §1401 shields final federal RODs against retroactive reversal.',
    baajaMechanism:
      'After over a decade of permitting, B2H’s completed federal approvals are protected by §1401 Project Certainty, and any residual federal disputes fall under remand-without-vacatur.',
    beforeAfter: {
      before: 'Post-ROD legal challenges could vacate federal authorizations and stall build seasons.',
      after: 'Remand without vacatur keeps construction moving during any 180-day agency fix.',
    },
    statutes: ['divA-t4', 'divA-t1'],
    sourceLabel: 'Permitting Dashboard (FAST-41)',
    sourceUrl: 'https://www.permits.performance.gov/',
    federalRegisterQuery: { term: '"Boardman to Hemingway"' },
  },
  {
    id: 'swip-north',
    name: 'SWIP-North Intertie',
    sponsor: 'Great Basin Transmission',
    category: 'transmission',
    subSector: '500 kV Intertie',
    states: ['NV', 'ID'],
    locationLabel: 'Ely, NV → Midpoint, ID',
    coordinates: [-114.65, 41.05],
    routeCoordinates: [
      [-114.89, 39.25],
      [-114.55, 41.15],
      [-114.42, 42.85],
    ],
    scale: '500 kV AC · 285 miles (COD ~2028)',
    leadAgency: 'BLM',
    registryProgram: 'BLM / USFS',
    currentStatus: 'Breaking ground after ~30 years from concept',
    impactType: 'protected',
    impactSummary: 'Secured BLM rights-of-way locked in under §1401 as buildout begins.',
    baajaMechanism:
      'Title IV §1401 prevents arbitrary re-opening of secured BLM right-of-way grants during construction, while Div. B §2103 codifies interregional planning for Pacific NW–Southwest ties.',
    beforeAfter: {
      before: 'Took ~30 years from concept to groundbreaking due to interregional & siting friction.',
      after: 'Existing federal grants locked under Title IV; future interties gain §2101/§2103 pathways.',
    },
    statutes: ['divA-t4', 'divB-2101'],
    sourceLabel: 'BLM & Latitude Media',
    sourceUrl: 'https://www.latitudemedia.com/',
    federalRegisterQuery: { term: '"Southwest Intertie Project"' },
  },
  {
    id: 'sunzia-transmission',
    name: 'SunZia Transmission Line',
    sponsor: 'Pattern Energy',
    category: 'transmission',
    subSector: 'HVDC Transmission',
    states: ['NM', 'AZ'],
    locationLabel: 'New Mexico → Arizona (550 mi)',
    coordinates: [-109.1, 32.92],
    routeCoordinates: [
      [-105.7, 34.45],
      [-108.8, 32.9],
      [-111.75, 32.95],
    ],
    scale: '3,000 MW ±525 kV HVDC',
    leadAgency: 'BLM',
    registryProgram: 'BLM / USFS',
    currentStatus: 'Energized & operational in 2026 after 17-year permitting odyssey',
    impactType: 'benchmark',
    impactSummary: '17-year pre-BAAJA timeline served as Congress’s textbook case for reform.',
    baajaMechanism:
      'Completed just ahead of BAAJA’s passage, SunZia illustrates the exact 17-year multi-agency NEPA and litigation drag that BAAJA’s 2-year EIS cap, §2101 siting, and 150-day claim limit target.',
    beforeAfter: {
      before: '17 years from proposal to energization across federal lands and repeated litigation.',
      after: 'Post-BAAJA corridors operate under 2-year EIS caps, unified reviews, and 150-day claim limits.',
    },
    statutes: ['divA-t1', 'divB-2101', 'divA-t4'],
    sourceLabel: 'Grid Strategies & BLM',
    sourceUrl: 'https://gridstrategiesllc.com/',
    federalRegisterQuery: { term: '"SunZia"' },
  },
  {
    id: 'north-plains-connector',
    name: 'North Plains Connector',
    sponsor: 'Grid United / ALLETE',
    category: 'transmission',
    subSector: 'HVDC East–West Grid Seam',
    states: ['MT', 'ND'],
    locationLabel: 'Colstrip, MT → Center, ND (~420 mi)',
    coordinates: [-103.8, 46.55],
    routeCoordinates: [
      [-106.62, 45.88],
      [-103.8, 46.55],
      [-101.3, 47.12],
    ],
    scale: '3,000 MW 525 kV HVDC (First East–West Tie)',
    leadAgency: 'DOE / BLM',
    registryProgram: 'BLM / USFS',
    currentStatus: 'Final EIS issued Aug 28, 2026; advancing toward 2028 construction',
    impactType: 'accelerated',
    impactSummary: 'Div. B §§2101/2103 interregional siting & 150-day claim cap protect Final EIS.',
    baajaMechanism:
      'Bridging the Eastern and Western Interconnections across MT and ND, North Plains Connector benefits from Title I’s 150-day post-ROD litigation cutoff and remand-without-vacatur, plus Div. B §§2101 & 2103 interregional transmission planning.',
    beforeAfter: {
      before: 'East–West seam lines faced multi-year post-EIS lawsuits and fragmented regional cost allocation.',
      after: '150-day post-ROD litigation limit, remand without vacatur, and §2101/§2103 interregional framework.',
    },
    statutes: ['divB-2101', 'divA-t1', 'divA-t4'],
    sourceLabel: 'DOE Grid Deployment Office (2026)',
    sourceUrl: 'https://www.energy.gov/gdo',
    federalRegisterQuery: { term: '"North Plains Connector"' },
  },
  {
    id: 'marl-transmission',
    name: 'MidAtlantic Resiliency Link (MARL)',
    sponsor: 'NextEra Energy Transmission',
    category: 'transmission',
    subSector: '500 kV PJM Reliability Line',
    states: ['PA', 'WV', 'MD', 'VA'],
    locationLabel: 'Greene, PA → WV → MD → Frederick, VA (107 mi)',
    coordinates: [-79.15, 39.5],
    routeCoordinates: [
      [-80.02, 39.77],
      [-79.68, 39.55],
      [-79.05, 39.58],
      [-78.32, 39.26],
    ],
    scale: '500 kV AC · 107.5 miles (PJM)',
    leadAgency: 'FERC / PJM',
    registryProgram: 'FERC Docket',
    currentStatus: '4-state siting hearings active; WV PSC final order due Mar 6, 2027',
    impactType: 'accelerated',
    impactSummary: 'Textbook test of FERC §2101 interstate backstop siting if state approval stalls.',
    baajaMechanism:
      'With WV PSC staff opposing the corridor in late 2026, MARL is a prime real-world test of BAAJA Div. B §2101—which empowers FERC to exercise FPA §216 backstop siting for stalled 230 kV+ interstate lines without waiting for a DOE corridor designation.',
    beforeAfter: {
      before: 'A single state denial could block a PJM-mandated 500 kV reliability line without prior DOE NIETC.',
      after: 'Section 2101 removes the NIETC prerequisite for FERC backstop siting; §2107 allocates data center costs.',
    },
    statutes: ['divB-2101', 'divB-2107', 'divA-t1'],
    sourceLabel: 'FERC & PJM Transmission Expansion',
    sourceUrl: 'https://www.ferc.gov/',
  },

  // ==================== CLEAN POWER (12: Nuclear, Offshore Wind, Solar, Geo, Hydro) ====================
  {
    id: 'terrapower-natrium',
    name: 'TerraPower Natrium (Kemmerer 1)',
    sponsor: 'TerraPower',
    category: 'clean-power',
    subSector: 'Advanced Nuclear',
    states: ['WY'],
    locationLabel: 'Kemmerer, WY',
    coordinates: [-110.54, 41.79],
    scale: '345 MW Sodium Reactor (500 MW peak)',
    leadAgency: 'NRC / DOE',
    registryProgram: 'NRC License',
    currentStatus: 'NRC construction permit awarded Mar 2026; nuclear-island build active',
    impactType: 'protected',
    impactSummary: 'Historic Mar 2026 NRC permit shielded by Title IV; uncontested OL streamlined.',
    baajaMechanism:
      'Title IV §1401 locks in Kemmerer Unit 1’s March 2026 NRC construction permit (first commercial non-LWR in 40+ years), while eliminating mandatory NRC hearings for uncontested actions streamlines its operating license.',
    beforeAfter: {
      before: 'Mandatory NRC public hearings even for uncontested nuclear licensing added months.',
      after: 'Uncontested NRC hearings eliminated; issued permits protected under §1401.',
    },
    statutes: ['divA-t5', 'divA-t4', 'divB-2261'],
    sourceLabel: 'U.S. NRC',
    sourceUrl: 'https://www.nrc.gov/',
    federalRegisterQuery: { term: '"Kemmerer" "TerraPower"', agencySlug: 'nuclear-regulatory-commission' },
  },
  {
    id: 'tva-clinch-river-smr',
    name: 'TVA Clinch River SMR (Unit 1)',
    sponsor: 'TVA / GE Vernova Hitachi',
    category: 'clean-power',
    subSector: 'Commercial SMR (BWRX-300)',
    states: ['TN'],
    locationLabel: 'Oak Ridge (Roane County), TN',
    coordinates: [-84.38, 35.89],
    scale: '300 MW BWRX-300 Small Modular Reactor',
    leadAgency: 'NRC',
    registryProgram: 'NRC License',
    currentStatus: 'First-ever U.S. commercial SMR Construction Permit issued Sep 29, 2026',
    impactType: 'protected',
    impactSummary: 'Title IV §1401 shields landmark Sep 2026 SMR permit; §1501 speeds Operating License.',
    baajaMechanism:
      'TVA received the nation’s first commercial SMR Construction Permit in September 2026 (14-month review). Title IV §1401 locks in that permit while Div. A Title V (§1501) eliminates mandatory uncontested NRC hearings for its upcoming Operating License.',
    beforeAfter: {
      before: 'Uncontested SMR Operating License reviews still required mandatory NRC public hearings.',
      after: 'Construction Permit shielded under §1401; uncontested Operating License hearings eliminated (§1501).',
    },
    statutes: ['divA-t5', 'divA-t4', 'divA-t1'],
    sourceLabel: 'U.S. NRC (Sep 2026)',
    sourceUrl: 'https://www.nrc.gov/',
    federalRegisterQuery: { term: '"Clinch River"', agencySlug: 'nuclear-regulatory-commission' },
  },
  {
    id: 'duane-arnold-restart',
    name: 'Duane Arnold Energy Center Restart',
    sponsor: 'NextEra Energy',
    category: 'clean-power',
    subSector: 'Nuclear Restart (MISO)',
    states: ['IA'],
    locationLabel: 'Palo (Linn County), IA',
    coordinates: [-91.78, 42.1],
    scale: '615 MW Baseload Nuclear Restart ($1.9B DOE Loan)',
    leadAgency: 'NRC / DOE',
    registryProgram: 'NRC License',
    currentStatus: '$1.9B DOE loan closed Sep 2026; NRC EA FONSI issued Dec 2026; 2029 restart',
    impactType: 'accelerated',
    impactSummary: 'Div. A §1501 eliminates uncontested restart hearings; 150-day post-FONSI cap.',
    baajaMechanism:
      'Following its December 2026 NRC environmental clearance (FONSI), Duane Arnold’s remaining license restoration amendments benefit from Div. A Title V (§1501) uncontested hearing reform, Title I’s 150-day claim limit, and §1401 permit durability.',
    beforeAfter: {
      before: 'Restart license amendments faced mandatory hearing cycles and multi-year NEPA appeals.',
      after: 'Uncontested NRC hearings eliminated (§1501), 150-day claim cap, and Title IV durability.',
    },
    statutes: ['divA-t5', 'divA-t1', 'divA-t4'],
    sourceLabel: 'U.S. NRC & DOE (Dec 2026)',
    sourceUrl: 'https://www.nrc.gov/',
    federalRegisterQuery: { term: '"Duane Arnold"', agencySlug: 'nuclear-regulatory-commission' },
  },
  {
    id: 'palisades-nuclear',
    name: 'Palisades Restart & Pioneer SMRs',
    sponsor: 'Holtec International',
    category: 'clean-power',
    subSector: 'Nuclear Restart + SMR',
    states: ['MI'],
    locationLabel: 'Covert Township, MI',
    coordinates: [-86.31, 42.32],
    scale: '800 MW Restart + Dual SMR-300 (600 MW)',
    leadAgency: 'NRC',
    registryProgram: 'NRC License',
    currentStatus: 'Restart approved & fuel-loading; Pioneer SMR EIS scoping active late 2026',
    impactType: 'accelerated',
    impactSummary: 'Eliminating uncontested NRC hearings & 2-yr EIS cap speed Pioneer SMR-300 review.',
    baajaMechanism:
      'While Title IV §1401 shields Holtec’s approved Palisades restart authorizations, BAAJA’s 2-year EIS cap and elimination of mandatory hearings for uncontested NRC actions directly accelerate Pioneer SMR Units 1 & 2.',
    beforeAfter: {
      before: 'Dual-unit SMR construction permits faced multi-year EIS timelines and mandatory hearings.',
      after: '2-year NEPA EIS ceiling, streamlined uncontested NRC licensing, and §1401 durability.',
    },
    statutes: ['divA-t5', 'divA-t1', 'divA-t4'],
    sourceLabel: 'U.S. NRC & Federal Register',
    sourceUrl: 'https://www.nrc.gov/',
    federalRegisterQuery: { term: '"Palisades"', agencySlug: 'nuclear-regulatory-commission' },
  },
  {
    id: 'crane-clean-energy-tmi',
    name: 'Crane Clean Energy Center (TMI-1)',
    sponsor: 'Constellation Energy',
    category: 'clean-power',
    subSector: 'Nuclear Restart (AI Offtake)',
    states: ['PA'],
    locationLabel: 'Londonderry Township, PA',
    coordinates: [-76.72, 40.15],
    scale: '835 MW Carbon-Free Baseload (Microsoft PPA)',
    leadAgency: 'NRC / FERC',
    registryProgram: 'NRC License',
    currentStatus: 'Draft NRC EA issued late 2026; FERC interconnection waiver granted; 2027 restart',
    impactType: 'accelerated',
    impactSummary: 'Streamlined NRC licensing (§1501) & Title IV certainty lock in 2027 restart.',
    baajaMechanism:
      'After winning a landmark FERC interconnection waiver, Constellation’s final NRC restart approvals benefit from Div. A Title V (§1501) uncontested hearing elimination, 150-day judicial challenge limits, and §1401 permit durability.',
    beforeAfter: {
      before: 'Exposed to prolonged post-EA litigation and mandatory hearing bottlenecks.',
      after: '150-day judicial challenge cap, streamlined NRC hearings (§1501), and §1401 shield.',
    },
    statutes: ['divA-t5', 'divA-t1', 'divA-t4'],
    sourceLabel: 'U.S. NRC & FERC',
    sourceUrl: 'https://www.nrc.gov/',
    federalRegisterQuery: { term: '"Crane Clean Energy"', agencySlug: 'nuclear-regulatory-commission' },
  },
  {
    id: 'coastal-virginia-offshore',
    name: 'Coastal Virginia Offshore Wind',
    sponsor: 'Dominion Energy',
    category: 'clean-power',
    subSector: 'Offshore Wind',
    states: ['VA'],
    locationLabel: '27 mi off Virginia Beach, VA',
    coordinates: [-75.42, 36.88],
    scale: '2,600 MW (176 turbines)',
    leadAgency: 'BOEM',
    registryProgram: 'FAST-41 Covered',
    currentStatus: '>80% complete; first power delivered; full completion late 2027',
    impactType: 'protected',
    impactSummary: 'Title IV §1401 insulates final-year offshore commissioning from permit reversal.',
    baajaMechanism:
      'With turbines rising via the Jones Act vessel Charybdis, BAAJA Title IV §1401 bars arbitrary revocation of BOEM authorizations through 2027 completion while §2252 supports offshore transmission planning.',
    beforeAfter: {
      before: 'Late-stage offshore arrays faced federal regulatory uncertainty amid policy shifts.',
      after: 'Protected under Title IV Project Certainty (§1401) and remand-without-vacatur.',
    },
    statutes: ['divA-t4', 'divB-2251'],
    sourceLabel: 'BOEM & Dominion Energy',
    sourceUrl: 'https://www.boem.gov/',
    federalRegisterQuery: {
      term: '"Coastal Virginia Offshore Wind"',
      agencySlug: 'ocean-energy-management-bureau',
    },
  },
  {
    id: 'empire-wind-1',
    name: 'Empire Wind 1',
    sponsor: 'Equinor',
    category: 'clean-power',
    subSector: 'Offshore Wind',
    states: ['NY'],
    locationLabel: 'Offshore New York / Brooklyn',
    coordinates: [-73.75, 40.32],
    scale: '810 MW Offshore Wind',
    leadAgency: 'BOEM',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Offshore construction resumed under Jan 2026 court injunction',
    impactType: 'protected',
    impactSummary: 'Title IV §1401 directly prohibits arbitrary revocation of validly issued BOEM permits.',
    baajaMechanism:
      'After facing stop-work orders and winning a Jan 2026 preliminary injunction, Empire Wind is a prime beneficiary of Title IV §1401, which codifies statutory protection against mid-build administrative permit revocation.',
    beforeAfter: {
      before: 'Validly permitted offshore projects remained exposed to sudden federal stop-work orders.',
      after: 'Section 1401 bars agencies from revoking valid permits absent fraud or clear safety hazards.',
    },
    statutes: ['divA-t4', 'divB-2251', 'divA-t1'],
    sourceLabel: 'BOEM & Empire Wind',
    sourceUrl: 'https://www.empirewind.com/',
    federalRegisterQuery: { term: '"Empire Wind"' },
  },
  {
    id: 'southcoast-wind',
    name: 'SouthCoast Wind',
    sponsor: 'Ocean Winds',
    category: 'clean-power',
    subSector: 'Offshore Wind',
    states: ['MA', 'RI'],
    locationLabel: 'Offshore Massachusetts / RI',
    coordinates: [-70.72, 41.05],
    scale: 'Up to 2,400 MW Offshore Wind',
    leadAgency: 'BOEM',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Active FAST-41 permitting & federal authorization tracking',
    impactType: 'accelerated',
    impactSummary: '150-day litigation cap & Title IV durability de-risk remaining federal sign-off.',
    baajaMechanism:
      'As an active FAST-41 offshore project, SouthCoast Wind shifts to a 150-day litigation window upon final actions, gains §2251–2252 offshore coordination, and receives §1401 durability once permits issue.',
    beforeAfter: {
      before: 'Multi-year judicial challenge window and open-ended administrative re-review risk.',
      after: '150-day post-decision claim cap for commenters plus Title IV durability upon approval.',
    },
    statutes: ['divA-t1', 'divA-t4', 'divB-2251'],
    sourceLabel: 'Permitting Dashboard (FAST-41)',
    sourceUrl: 'https://www.permits.performance.gov/',
    federalRegisterQuery: { term: '"SouthCoast Wind"' },
  },
  {
    id: 'atlantic-shores-south',
    name: 'Atlantic Shores South',
    sponsor: 'Atlantic Shores Offshore Wind',
    category: 'clean-power',
    subSector: 'Offshore Wind',
    states: ['NJ'],
    locationLabel: 'Offshore New Jersey',
    coordinates: [-74.15, 39.22],
    scale: '1,510 MW Offshore Wind',
    leadAgency: 'BOEM',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Completed major federal FAST-41 permitting milestones',
    impactType: 'protected',
    impactSummary: 'Completed federal approvals gain Title IV shield against administrative rollback.',
    baajaMechanism:
      'Title IV §1401 shields completed federal authorizations from arbitrary rescission, while Title I prevents courts from vacating permits over non-imminent procedural defects.',
    beforeAfter: {
      before: 'Issued Records of Decision remained vulnerable to reconsideration and vacatur lawsuits.',
      after: 'Authorizations stabilized under §1401 Project Certainty and 180-day remand-without-vacatur.',
    },
    statutes: ['divA-t4', 'divA-t1', 'divB-2251'],
    sourceLabel: 'Permitting Dashboard (FAST-41)',
    sourceUrl: 'https://www.permits.performance.gov/',
    federalRegisterQuery: { term: '"Atlantic Shores" offshore' },
  },
  {
    id: 'fervo-cape-station',
    name: 'Fervo Energy — Cape Station',
    sponsor: 'Fervo Energy',
    category: 'clean-power',
    subSector: 'Enhanced Geothermal (EGS)',
    states: ['UT'],
    locationLabel: 'Beaver County, UT',
    coordinates: [-112.88, 38.48],
    scale: 'Commercial 24/7 EGS (First Power 2026)',
    leadAgency: 'BLM',
    registryProgram: 'BLM / USFS',
    currentStatus: 'First commercial EGS units synchronized in 2026; multi-phase expansion',
    impactType: 'accelerated',
    impactSummary: 'Div. B Subtitle C (§§2221–2229) expands geothermal NEPA exclusions for expansion.',
    baajaMechanism:
      'BAAJA dedicates an entire subtitle to geothermal: expanding NEPA categorical exclusions for exploration/test wells, reforming federal leasing/royalties, creating a Geothermal Ombudsman, and publishing a federal Gold Book.',
    beforeAfter: {
      before: 'Geothermal drilling on federal land faced fuller NEPA reviews than oil & gas wells.',
      after: 'Parity via geothermal categorical exclusions (§§2221–2229), royalty reform, and faster BLM processing.',
    },
    statutes: ['divB-2221', 'divA-t1', 'divB-2101'],
    sourceLabel: 'Fervo Energy & BLM',
    sourceUrl: 'https://fervoenergy.com/',
    federalRegisterQuery: { term: '"Cape Station" geothermal' },
  },
  {
    id: 'hells-kitchen-geothermal',
    name: "Hell's Kitchen Geothermal & Lithium",
    sponsor: 'Controlled Thermal Resources',
    category: 'clean-power',
    subSector: 'Geothermal + DLE Lithium',
    states: ['CA'],
    locationLabel: 'Salton Sea (Imperial County), CA',
    coordinates: [-115.63, 33.17],
    scale: 'Baseload Geothermal + Direct Lithium Extraction',
    leadAgency: 'BLM / FAST-41',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Active FAST-41 geothermal & critical-mineral co-production',
    impactType: 'accelerated',
    impactSummary: 'Dual boost from Subtitle C geothermal exclusions and 150-day FAST-41 claim cap.',
    baajaMechanism:
      'Combining baseload geothermal and battery-grade lithium extraction, Hell’s Kitchen qualifies for Subtitle C geothermal reforms (§§2221–2229) and Title I FAST-41 expedited judicial review.',
    beforeAfter: {
      before: 'Overlapping federal geothermal and mineral reviews stretched schedules.',
      after: 'Unified FAST-41 schedule, geothermal NEPA streamlining, and 150-day litigation cutoff.',
    },
    statutes: ['divB-2221', 'divA-t1', 'divA-t4'],
    sourceLabel: 'Permitting Dashboard (FAST-41)',
    sourceUrl: 'https://www.permits.performance.gov/',
    federalRegisterQuery: { term: '"Salton Sea" geothermal' },
  },
  {
    id: 'goldendale-pumped-storage',
    name: 'Goldendale Pumped Hydro Storage',
    sponsor: 'Rye Development',
    category: 'clean-power',
    subSector: 'Pumped Hydro Storage',
    states: ['WA'],
    locationLabel: 'Klickitat County, WA',
    coordinates: [-120.72, 45.73],
    scale: '1,200 MW Closed-Loop Storage ($2B+)',
    leadAgency: 'FERC',
    registryProgram: 'FERC Docket',
    currentStatus: '40-year FERC hydropower license approved in 2026',
    impactType: 'protected',
    impactSummary: '40-yr FERC license shielded by Title IV; Subtitle D tackles hydro market barriers.',
    baajaMechanism:
      'With its 40-year FERC license issued in 2026, Goldendale is protected by Title IV §1401 against revocation while Subtitle D (§§2231–2234) directs FERC to remove wholesale market barriers for pumped storage.',
    beforeAfter: {
      before: 'Long-duration hydro licenses faced post-approval litigation and market barriers.',
      after: 'License protected under §1401; FERC technical conferences & §2231 improve hydro market access.',
    },
    statutes: ['divB-2231', 'divA-t4', 'divA-t1'],
    sourceLabel: 'FERC',
    sourceUrl: 'https://www.ferc.gov/',
    federalRegisterQuery: { term: '"Goldendale Energy Storage"', agencySlug: 'federal-energy-regulatory-commission' },
  },
  {
    id: 'larrea-solar',
    name: 'Larrea & Mosey Solar Portfolio',
    sponsor: 'BLM Utility Solar Sponsors',
    category: 'clean-power',
    subSector: 'Utility Solar & Storage',
    states: ['NV'],
    locationLabel: 'Pahrump Valley, Southern Nevada',
    coordinates: [-115.98, 36.21],
    scale: 'Utility-Scale Solar on Federal Land',
    leadAgency: 'BLM',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Active FAST-41 federal land permitting reviews',
    impactType: 'accelerated',
    impactSummary: 'Section 2213 onshore renewable acceleration plus 1–2 yr NEPA ceilings.',
    baajaMechanism:
      'Section 2213 accelerates onshore renewable approvals on BLM lands, paired with Title I NEPA review ceilings and §2110 interconnection queue reforms.',
    beforeAfter: {
      before: 'Multi-year BLM EIS reviews compounded by 5+ year western interconnection waits.',
      after: 'Accelerated §2213 federal land permitting, 1–2 year NEPA caps, and §2110 queue reforms.',
    },
    statutes: ['divB-2213', 'divB-2110', 'divA-t1'],
    sourceLabel: 'Permitting Dashboard (FAST-41)',
    sourceUrl: 'https://www.permits.performance.gov/',
    federalRegisterQuery: { term: 'Nevada solar "Environmental Impact Statement"', agencySlug: 'land-management-bureau' },
  },
  {
    id: 'royal-slope-solar',
    name: 'Royal Slope Solar Project',
    sponsor: 'FAST-41 Covered Sponsor',
    category: 'clean-power',
    subSector: 'Utility Solar & Storage',
    states: ['WA'],
    locationLabel: 'Grant County, WA',
    coordinates: [-119.62, 46.92],
    scale: 'Utility-Scale Solar & Storage',
    leadAgency: 'USBR / DOE',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Active FAST-41 environmental & interconnection review',
    impactType: 'accelerated',
    impactSummary: 'Unified agency review clock and FERC §2110 interconnection reforms.',
    baajaMechanism:
      'Benefits from Title I unified interagency schedules (ending sequential reviews), 150-day FAST-41 legal certainty, and Division B §2110 / §2112 grid & PMA reforms.',
    beforeAfter: {
      before: 'Sequential federal agency sign-offs and congested Pacific NW queues.',
      after: 'Single unified federal review clock, 150-day claim limit, and interconnection queue reform.',
    },
    statutes: ['divA-t1', 'divB-2110', 'divB-2213'],
    sourceLabel: 'Permitting Dashboard (FAST-41)',
    sourceUrl: 'https://www.permits.performance.gov/',
  },

  // ==================== DATA CENTERS & COMPUTATIONAL LOAD (4) ====================
  {
    id: 'meta-hyperion-louisiana',
    name: 'Meta Hyperion AI Campus',
    sponsor: 'Meta Platforms',
    category: 'data-centers',
    subSector: 'Hyperscale AI Campus',
    states: ['LA'],
    locationLabel: 'Richland Parish, LA (MISO)',
    coordinates: [-91.76, 32.42],
    scale: '5.0–6.5 GW Planned Load',
    leadAgency: 'FERC / MISO',
    registryProgram: 'FERC Docket',
    currentStatus: 'Under construction in FERC-jurisdictional MISO territory',
    impactType: 'new-rules',
    impactSummary: 'May be covered by §2107 MISO transmission pricing & FPA §229 financial assurances.',
    baajaMechanism:
      'Dedicated computational load sites interconnecting on or after Dec 3, 2026 in FERC-jurisdictional MISO may be covered by §2107 embedded + incremental transmission pricing once FERC defines eligible customers by rule (NOPR due Mar 3, 2027); pre-enactment state-approved retail arrangements remain in effect under FPA §229(f)(2).',
    beforeAfter: {
      before: 'Utilities could socialize portions of multi-billion-dollar grid upgrades across regional rates.',
      after: 'May be covered by §2107 transmission pricing (pending FERC rule) and prospective FPA §229 retail no-subsidy rules.',
    },
    statutes: ['divB-2107', 'divB-2110', 'divB-2101'],
    sourceLabel: 'FERC & Grid Strategies',
    sourceUrl: 'https://www.ferc.gov/',
  },
  {
    id: 'aligned-phoenix-pa',
    name: 'Aligned Project Phoenix',
    sponsor: 'Aligned Data Centers',
    category: 'data-centers',
    subSector: 'Hyperscale AI Campus',
    states: ['PA'],
    locationLabel: 'Shippingport, PA (PJM)',
    coordinates: [-80.42, 40.63],
    scale: '2,000 MW (2 GW) Load',
    leadAgency: 'FERC / PJM',
    registryProgram: 'FERC Docket',
    currentStatus: 'Under construction near industrial/nuclear PJM hub',
    impactType: 'new-rules',
    impactSummary: 'May be covered by FERC §2107 "and" transmission pricing & PJM cost-allocation rules.',
    baajaMechanism:
      'Inside PJM, this computational load site may be covered by §2107(a) once FERC defines "eligible computational load customer" by rule (NOPR due Mar 3, 2027) to require embedded plus incremental transmission rates; prospective retail interconnections also fall under FPA §229.',
    beforeAfter: {
      before: 'Legacy 1994 FERC "or" pricing policy limited charging both embedded and incremental costs.',
      after: 'May be covered by §2107 "and" pricing once FERC sets eligibility rules, plus prospective FPA §229 retail assurances.',
    },
    statutes: ['divB-2107', 'divB-2102', 'divB-2110'],
    sourceLabel: 'FERC §2107 Implementation',
    sourceUrl: 'https://www.ferc.gov/',
  },
  {
    id: 'central-ohio-aep-ai',
    name: 'Central Ohio Hyperscale Cluster (AEP)',
    sponsor: 'Meta / OpenAI / AWS (AEP Ohio)',
    category: 'data-centers',
    subSector: 'Hyperscale AI Corridor (PJM)',
    states: ['OH'],
    locationLabel: 'New Albany & Piketon, OH (PJM)',
    coordinates: [-82.81, 40.08],
    scale: '5.6+ GW Contracted Large-Load Queue',
    leadAgency: 'FERC / PJM',
    registryProgram: 'FERC Docket',
    docketOrId: 'ER27-126',
    currentStatus: 'Multi-GW builds expanding under strict AEP Schedule DCT & PJM filings',
    impactType: 'new-rules',
    impactSummary: 'New interconnections may be covered by §2107 pricing & §2114 EIA Form 861 reporting.',
    baajaMechanism:
      'Central Ohio’s multi-GW buildout operates under AEP Schedule DCT; future computational load interconnections in PJM may be covered by FERC §2107(a) embedded + incremental transmission pricing once FERC defines eligible customers by rule, while pre-enactment state-approved retail arrangements remain in effect under FPA §229(f)(2).',
    beforeAfter: {
      before: 'Ratepayer protections relied on state utility commission tariffs such as AEP Schedule DCT.',
      after: 'Future interconnections may be covered by federal §2107 pricing (pending FERC rule) alongside nationwide §2114 Form 861 reporting.',
    },
    statutes: ['divB-2107', 'divB-2110', 'divB-2102'],
    sourceLabel: 'FERC Docket ER27-126 & PJM',
    sourceUrl: 'https://www.ferc.gov/',
  },
  {
    id: 'nova-data-center-alley',
    name: 'Northern Virginia Corridor',
    sponsor: 'Multi-Hyperscaler Cluster (AWS, MSFT, Google)',
    category: 'data-centers',
    subSector: 'Grid-Constrained AI Hub',
    states: ['VA'],
    locationLabel: 'Loudoun & Prince William, VA (PJM)',
    coordinates: [-77.52, 39.04],
    scale: 'Multi-GW Cluster (PJM Backlog)',
    leadAgency: 'FERC / PJM',
    registryProgram: 'FERC Docket',
    currentStatus: 'Severe PJM transmission congestion slowing new gigawatt expansions',
    impactType: 'new-rules',
    impactSummary: 'New expansions may be covered by §2107 pricing; existing-ROW lines gain §2102 exclusions.',
    baajaMechanism:
      'In Northern Virginia’s PJM corridor, new computational load interconnections may be covered by §2107(a) embedded + incremental transmission pricing once FERC defines eligible customers by rule and by prospective FPA §229 retail rules, while §2102 provides NEPA exclusions for existing-ROW reconductoring.',
    beforeAfter: {
      before: 'PJM backlog slowed interconnections while rising transmission costs sparked ratepayer backlash.',
      after: 'New interconnections may be covered by §2107 pricing (pending FERC rule); existing-ROW upgrades gain §2102 NEPA exclusions.',
    },
    statutes: ['divB-2107', 'divB-2102', 'divB-2110'],
    sourceLabel: 'FERC & Foley Hoag',
    sourceUrl: 'https://www.ferc.gov/',
  },
  {
    id: 'stargate-abilene',
    name: 'Stargate Abilene AI Campus',
    sponsor: 'Crusoe / OpenAI Partners',
    category: 'data-centers',
    subSector: 'Hyperscale AI Campus',
    states: ['TX'],
    locationLabel: 'Abilene, TX (ERCOT)',
    coordinates: [-99.73, 32.45],
    scale: '1,200+ MW (1.2 GW) Active & Expanding',
    leadAgency: 'EIA / ERCOT / FERC',
    registryProgram: 'FERC Docket',
    currentStatus: 'Operational & expanding multi-GW West Texas compute cluster',
    impactType: 'new-rules',
    impactSummary: 'May be covered by §2114 EIA Form 861 reporting & prospective FPA §229 state retail rules.',
    baajaMechanism:
      'While ERCOT sits largely outside FERC interstate wholesale tariff jurisdiction, computational load sites nationwide are targeted by §2114 EIA Form 861 reporting (revision due Jan 1, 2027), and post-Dec 3, 2026 retail expansions may be covered by FPA §229 state retail no-subsidy and open-season provisions (pre-enactment state-approved arrangements remain in effect).',
    beforeAfter: {
      before: 'No separate federal Form 861 reporting class for computational load sites and fragmented retail cost-allocation rules.',
      after: 'Dedicated EIA Form 861 reporting (§2114) and prospective FPA §229 state retail authority for new interconnections.',
    },
    statutes: ['divB-2107', 'divB-2110'],
    sourceLabel: 'BPC & CleanView',
    sourceUrl: 'https://bipartisanpolicy.org/',
  },

  // ==================== CRITICAL MINERALS & MINING (8) ====================
  {
    id: 'thacker-pass-lithium',
    name: 'Thacker Pass Lithium Project',
    sponsor: 'Lithium Americas',
    category: 'mining',
    subSector: 'Lithium Mining & Processing',
    states: ['NV'],
    locationLabel: 'Humboldt County, NV',
    coordinates: [-118.06, 41.7],
    scale: 'Major U.S. Lithium Mine (~2,000 workers on-site)',
    leadAgency: 'BLM',
    registryProgram: 'BLM / USFS',
    currentStatus: 'Deep in heavy construction (peak 2026 capex); mechanical completion late 2027',
    impactType: 'protected',
    impactSummary: 'Title IV §1401 locks in upheld BLM permits through 2027 mechanical completion.',
    baajaMechanism:
      'Having cleared BLM NEPA reviews and survived federal litigation, Thacker Pass gains ironclad Title IV §1401 permit durability during peak construction and §2215 clarity for mill-site expansion phases.',
    beforeAfter: {
      before: 'Required years of post-ROD litigation defense before heavy construction scaled.',
      after: 'Federal authorizations locked under §1401; Phase 2 modifications benefit from §2215 & 150-day claim caps.',
    },
    statutes: ['divA-t4', 'divB-2213', 'divA-t1'],
    sourceLabel: 'BLM & Lithium Americas (2026)',
    sourceUrl: 'https://www.blm.gov/',
    federalRegisterQuery: { term: '"Thacker Pass"', agencySlug: 'land-management-bureau' },
  },
  {
    id: 'stibnite-gold-antimony',
    name: 'Stibnite Gold & Antimony Project',
    sponsor: 'Perpetua Resources',
    category: 'mining',
    subSector: 'Antimony & Gold (Critical Mineral)',
    states: ['ID'],
    locationLabel: 'Valley County, ID',
    coordinates: [-115.34, 44.9],
    scale: 'Only U.S. Mined Antimony Reserve + Gold',
    leadAgency: 'USFS / USACE',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'USFS ROD & CWA §404 permit issued; defending against ongoing environmental suits',
    impactType: 'protected',
    impactSummary: 'Remand-without-vacatur & Title IV §1401 counter injunction suits on issued ROD.',
    baajaMechanism:
      'With its USFS Record of Decision and Army Corps CWA §404 permit already issued—yet facing ongoing injunction lawsuits—Stibnite benefits directly from Title IV §1401 durability, Title I/II remand-without-vacatur, and 150-day claim limits.',
    beforeAfter: {
      before: 'Conservation lawsuits could seek vacatur of issued USFS/USACE permits and halt construction.',
      after: 'Title II §1205 & Title I default courts to remand without vacatur (180-day fix); §1401 protects ROD.',
    },
    statutes: ['divA-t4', 'divA-t2', 'divA-t1'],
    sourceLabel: 'USFS / Permitting Dashboard (2026)',
    sourceUrl: 'https://www.permits.performance.gov/',
    federalRegisterQuery: { term: '"Stibnite Gold"' },
  },
  {
    id: 'resolution-copper',
    name: 'Resolution Copper Project',
    sponsor: 'Rio Tinto / BHP',
    category: 'mining',
    subSector: 'Copper Mining',
    states: ['AZ'],
    locationLabel: 'Superior (Pinal County), AZ',
    coordinates: [-111.09, 33.29],
    scale: 'Up to ~25% of U.S. Copper Demand ($500M+ dev)',
    leadAgency: 'USFS',
    registryProgram: 'BLM / USFS',
    currentStatus: 'Final USFS ROD issued Mar 16, 2026; shaft rehab & underground dev active',
    impactType: 'protected',
    impactSummary: 'Title IV §1401 & remand-without-vacatur reinforce March 2026 Final ROD.',
    baajaMechanism:
      'After decades of NEPA review and appeals, Resolution Copper’s March 2026 Final ROD is reinforced by Title IV §1401 permit certainty and Title I’s bar on vacating permits over procedural NEPA defects.',
    beforeAfter: {
      before: 'Repeated NEPA re-publications and appeals injunctions delayed development for a decade.',
      after: 'Issued ROD shielded under §1401; future procedural claims capped at 150 days without vacatur.',
    },
    statutes: ['divA-t4', 'divA-t1', 'divB-2213'],
    sourceLabel: 'USFS ROD (Mar 2026)',
    sourceUrl: 'https://resolutioncopper.com/',
    federalRegisterQuery: { term: '"Resolution Copper"', agencySlug: 'forest-service' },
  },
  {
    id: 'rhyolite-ridge',
    name: 'Rhyolite Ridge Lithium-Boron',
    sponsor: 'Ioneer',
    category: 'mining',
    subSector: 'Lithium & Boron',
    states: ['NV'],
    locationLabel: 'Esmeralda County, NV',
    coordinates: [-117.85, 37.82],
    scale: 'Domestic Lithium Carbonate & Boric Acid',
    leadAgency: 'BLM',
    registryProgram: 'BLM / USFS',
    currentStatus: 'Federal ROD upheld in U.S. District Court; groundwork commenced',
    impactType: 'protected',
    impactSummary: 'Protected from retroactive cancellation as groundwork begins; ESA §7 aligned.',
    baajaMechanism:
      'Having survived ESA and NEPA litigation, Ioneer’s permitted mine gains Title IV §1401 durability, §2215 mill-site clarity, and Title III streamlined ESA consultation rules for operational updates.',
    beforeAfter: {
      before: 'Protracted ESA §7 consultations and post-ROD lawsuits delayed financing.',
      after: 'Title IV locks in BLM approvals; Title III aligns ESA reviews with NEPA.',
    },
    statutes: ['divA-t4', 'divA-t3', 'divB-2213'],
    sourceLabel: 'BLM & Ioneer',
    sourceUrl: 'https://www.ioneer.com/',
    federalRegisterQuery: { term: '"Rhyolite Ridge"', agencySlug: 'land-management-bureau' },
  },
  {
    id: 'south32-hermosa',
    name: 'South32 Hermosa Critical Minerals',
    sponsor: 'South32',
    category: 'mining',
    subSector: 'Zinc & Manganese',
    states: ['AZ'],
    locationLabel: 'Santa Cruz County, AZ',
    coordinates: [-110.71, 31.46],
    scale: '$3.3 Billion · Zinc & Battery Manganese',
    leadAgency: 'USFS',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'First FAST-41 covered mine to complete federal permitting (2026)',
    impactType: 'benchmark',
    impactSummary: '2026 FAST-41 mining completion benchmark now backed by Title IV certainty.',
    baajaMechanism:
      'As the first FAST-41 mining project to complete full federal permitting in 2026, the $3.3B Hermosa mine sets the baseline BAAJA scales up—while Title IV §1401 safeguards its authorizations during construction.',
    beforeAfter: {
      before: 'Required bespoke multi-year FAST-41 coordination to reach 2026 federal completion.',
      after: 'Final permits protected under §1401; new FAST-41 mines inherit 150-day claim caps & §2215 rules.',
    },
    statutes: ['divA-t4', 'divB-2213', 'divA-t1'],
    sourceLabel: 'Permitting Council (2026)',
    sourceUrl: 'https://www.permitting.gov/',
    federalRegisterQuery: { term: '"Hermosa" "South32"', agencySlug: 'forest-service' },
  },
  {
    id: 'newrange-northmet',
    name: 'NewRange Copper Nickel (NorthMet)',
    sponsor: 'NewRange Copper Nickel (Glencore / Teck)',
    category: 'mining',
    subSector: 'Copper, Nickel & Cobalt',
    states: ['MN'],
    locationLabel: 'Babbitt / Hoyt Lakes (St. Louis County), MN',
    coordinates: [-92.04, 47.61],
    scale: 'Major U.S. Copper-Nickel-Cobalt-PGM Deposit',
    leadAgency: 'USACE / EPA / USFS',
    registryProgram: 'BLM / USFS',
    currentStatus: 'Supplemental EIS triggered Oct 8, 2026 after redesigned mine plan; active §404/§401',
    impactType: 'accelerated',
    impactSummary: 'High-profile test of CWA §404 veto limits (§1204), §401 bar & 2-yr SEIS cap.',
    baajaMechanism:
      'Entering a Supplemental EIS in late 2026, NorthMet is directly shaped by Title II §§1202 & 1204 (tightening state CWA §401 denial bars and limiting EPA §404 veto windows) plus Title I’s 2-year EIS cap and 150-day litigation limit.',
    beforeAfter: {
      before: 'Revoked CWA §404 permit and open-ended wetlands & water-quality disputes stalled mining.',
      after: 'Constrained EPA §404 veto timing, stricter §401 evidence bar, and 150-day §404 claim cap.',
    },
    statutes: ['divA-t2', 'divA-t1', 'divB-2213'],
    sourceLabel: 'USACE / USFS SEIS Notice (Oct 2026)',
    sourceUrl: 'https://www.usace.army.mil/',
    federalRegisterQuery: { term: '"NorthMet" OR "PolyMet"' },
  },
  {
    id: 'kings-mountain-lithium',
    name: 'Kings Mountain Lithium Mine',
    sponsor: 'Albemarle Corporation',
    category: 'mining',
    subSector: 'Hard-Rock Spodumene Lithium',
    states: ['NC'],
    locationLabel: 'Kings Mountain (Cleveland County), NC',
    coordinates: [-81.36, 35.22],
    scale: 'Domestic Battery-Grade Lithium Mine & Processing',
    leadAgency: 'USACE / FPISC',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Completed FAST-41 federal permitting Mar 26, 2026 (first in NC)',
    impactType: 'protected',
    impactSummary: 'Title IV §1401 locks in March 2026 completed FAST-41 federal approvals.',
    baajaMechanism:
      'As North Carolina’s first project to complete FAST-41 federal permitting (March 2026), Kings Mountain gains Title IV §1401 protection against permit revocation and Title II §§1204–1205 10-year CWA §404 durability.',
    beforeAfter: {
      before: 'Completed federal wetlands approvals remained exposed to protracted vacatur suits.',
      after: 'Protected by Title IV §1401 durability, 10-yr §404 general permits, and remand-without-vacatur.',
    },
    statutes: ['divA-t4', 'divA-t2', 'divA-t1'],
    sourceLabel: 'Permitting Council (FAST-41, Mar 2026)',
    sourceUrl: 'https://www.permitting.gov/',
    federalRegisterQuery: { term: '"Kings Mountain" lithium' },
  },
  {
    id: 'smackover-lithium-ar',
    name: 'Smackover Lithium (South West AR)',
    sponsor: 'Standard Lithium / Equinor',
    category: 'mining',
    subSector: 'Direct Lithium Extraction (Brine)',
    states: ['AR'],
    locationLabel: 'Lafayette & Columbia Counties, AR',
    coordinates: [-93.6, 33.24],
    scale: 'Commercial DLE Lithium Carbonate (DOE Supported)',
    leadAgency: 'DOE / FPISC',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'FAST-41 & DOE NEPA FONSI completed May 2026; advancing to construction',
    impactType: 'protected',
    impactSummary: 'Title IV §1401 secures May 2026 DOE FONSI & FAST-41 approvals into buildout.',
    baajaMechanism:
      'With its FAST-41 schedule and DOE Finding of No Significant Impact completed in May 2026, Smackover Lithium benefits from Title IV §1401 authorization certainty and Title I’s 150-day claim limit as commercial construction scales.',
    beforeAfter: {
      before: 'Federal DOE-supported critical mineral approvals faced 2-year FAST-41 claim windows.',
      after: 'Protected under §1401 Project Certainty and shortened 150-day federal challenge limits.',
    },
    statutes: ['divA-t4', 'divA-t1'],
    sourceLabel: 'Permitting Council & DOE (May 2026)',
    sourceUrl: 'https://www.permitting.gov/',
    federalRegisterQuery: { term: '"Smackover" lithium' },
  },
  {
    id: 'bear-lodge-rare-earth',
    name: 'Bear Lodge Rare Earth Project',
    sponsor: 'Rare Element Resources',
    category: 'mining',
    subSector: 'Rare Earth Elements',
    states: ['WY'],
    locationLabel: 'Crook County, WY',
    coordinates: [-104.44, 44.48],
    scale: 'Neodymium & Praseodymium Magnet Rare Earths',
    leadAgency: 'USFS',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Active FAST-41 permitting on National Forest land',
    impactType: 'accelerated',
    impactSummary: 'Section 2215 hardrock mill-site reform & 2-yr EIS cap clear USFS hurdles.',
    baajaMechanism:
      'Directly aided by Division B §2215 clarifying hardrock mining mill sites on federal lands, alongside Title I 2-year EIS limits and Title III streamlined ESA §7 consultations.',
    beforeAfter: {
      before: 'Hardrock mill-site acreage ambiguity on federal lands and multi-year USFS EIS reviews.',
      after: 'Section 2215 resolves mill-site rules; Title I & III enforce unified 2-year EIS & ESA clocks.',
    },
    statutes: ['divB-2213', 'divA-t1', 'divA-t3'],
    sourceLabel: 'Permitting Dashboard (FAST-41)',
    sourceUrl: 'https://www.permits.performance.gov/',
    federalRegisterQuery: { term: '"Bear Lodge" rare earth' },
  },
  {
    id: 'kilbourne-graphite',
    name: 'Kilbourne Graphite Project',
    sponsor: 'Titan Mining',
    category: 'mining',
    subSector: 'Natural Flake Graphite',
    states: ['NY'],
    locationLabel: 'St. Lawrence County, NY',
    coordinates: [-75.4, 44.32],
    scale: 'Integrated Flake Graphite Mine & Processing',
    leadAgency: 'FPISC',
    registryProgram: 'FAST-41 Transparency',
    currentStatus: 'Active FAST-41 Transparency review for domestic battery supply chain',
    impactType: 'accelerated',
    impactSummary: 'Faster NEPA/CWA §401 clocks and 150-day claim limit accelerate Northeast graphite.',
    baajaMechanism:
      'Tracked under FAST-41, Kilbourne benefits from Title I 1–2 year review ceilings, Title II CWA §401 "clear and convincing" state certification standards, and a 150-day limit on federal permit lawsuits.',
    beforeAfter: {
      before: 'Exposed to prolonged state CWA §401 review delays and multi-year NEPA challenges.',
      after: 'Stricter §401 standards, 1–2 year NEPA caps, and 150-day post-decision claim cutoff.',
    },
    statutes: ['divA-t1', 'divA-t2', 'divB-2213'],
    sourceLabel: 'Permitting Dashboard (FAST-41)',
    sourceUrl: 'https://www.permits.performance.gov/',
  },
  {
    id: 'ambler-arctic-ak',
    name: 'Arctic Deposit & Ambler Mining District',
    sponsor: 'Ambler Metals (South32 / Trilogy)',
    category: 'mining',
    subSector: 'Copper-Zinc-Lead (Critical Minerals)',
    states: ['AK'],
    locationLabel: 'Brooks Range (Ambler District), AK',
    coordinates: [-156.39, 67.19],
    scale: 'High-Grade Polymetallic Copper-Zinc-Lead Deposit',
    leadAgency: 'BLM / USACE',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Active FAST-41 right-of-way & federal wetlands permitting',
    impactType: 'accelerated',
    impactSummary: 'CWA §404 EPA veto window limit (§1204) & 10-yr permits streamline Alaska access.',
    baajaMechanism:
      'In wetlands-rich northern Alaska, Title II §1204 restricts EPA’s CWA §404 veto authority to the window between complete application and issuance, extends general permits to 10 years, and caps §404 lawsuits at 150 days.',
    beforeAfter: {
      before: 'Open-ended EPA §404(c) veto risk and shifting federal right-of-way reversals.',
      after: 'Constrained EPA §404 veto window, 10-year permits, 150-day claim cap, and §1401 durability.',
    },
    statutes: ['divA-t2', 'divA-t1', 'divA-t4'],
    sourceLabel: 'Permitting Council (FAST-41)',
    sourceUrl: 'https://www.permitting.gov/',
    federalRegisterQuery: { term: '"Ambler Road" OR "Ambler Mining District"' },
  },
  {
    id: 'graphite-creek-ak',
    name: 'Graphite Creek Project',
    sponsor: 'Graphite One',
    category: 'mining',
    subSector: 'Large-Scale Natural Graphite',
    states: ['AK'],
    locationLabel: 'Seward Peninsula (near Nome), AK',
    coordinates: [-165.43, 64.93],
    scale: 'Largest Known U.S. Natural Graphite Deposit',
    leadAgency: 'USACE / BLM',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Active FAST-41 federal permitting for domestic anode supply chain',
    impactType: 'accelerated',
    impactSummary: '2-yr EIS cap, 10-yr CWA §404 permits & 150-day claim cutoff accelerate U.S. graphite.',
    baajaMechanism:
      'As a FAST-41 covered critical mineral deposit near Nome, Graphite Creek gains Title I 2-year EIS ceilings, Title II 10-year CWA §404 permits, and shortened 150-day judicial review limits.',
    beforeAfter: {
      before: 'Multi-year wetlands permitting and extended judicial challenge windows.',
      after: 'Unified 2-year EIS schedule, 10-year §404 permits, and 150-day litigation cutoff.',
    },
    statutes: ['divA-t2', 'divA-t1', 'divB-2213'],
    sourceLabel: 'Permitting Council (FAST-41)',
    sourceUrl: 'https://www.permitting.gov/',
    federalRegisterQuery: { term: '"Graphite Creek"' },
  },

  // ==================== NATURAL GAS & LNG (5) ====================
  {
    id: 'rio-grande-lng',
    name: 'Rio Grande LNG (Trains 1–6)',
    sponsor: 'NextDecade',
    category: 'gas-lng',
    subSector: 'LNG Export & Expansion',
    states: ['TX'],
    locationLabel: 'Brownsville (Cameron County), TX',
    coordinates: [-97.26, 26.01],
    scale: '30.15 MTPA Authorized + Train 6 Expansion',
    leadAgency: 'FERC',
    registryProgram: 'FERC Docket',
    docketOrId: 'CP26-532-000',
    currentStatus: 'Trains 1–5 active/approved; Train 6 EIS scoping launched Jul–Sep 2026',
    impactType: 'accelerated',
    impactSummary: '2-yr EIS cap, 150-day claim cutoff & Title IV durability de-risk Train 6 expansion.',
    baajaMechanism:
      'With Train 6 (CP26-532) actively in FERC EIS drafting, BAAJA Title I caps EIS timelines at 2 years and bars vacatur over procedural NEPA defects—ending the vacatur cycles that hit Gulf Coast LNG—while §1401 shields Trains 1–5.',
    beforeAfter: {
      before: 'FERC LNG authorizations faced D.C. Circuit vacaturs over procedural NEPA defects.',
      after: 'Remand without vacatur (180-day fix), 2-yr EIS cap for Train 6, and §1401 permit protection.',
    },
    statutes: ['divA-t1', 'divA-t4', 'divA-t2'],
    sourceLabel: 'FERC Docket CP26-532-000',
    sourceUrl: 'https://www.ferc.gov/',
    federalRegisterQuery: { term: '"Rio Grande LNG"' },
  },
  {
    id: 'cp2-lng',
    name: 'CP2 LNG & Expansion',
    sponsor: 'Venture Global',
    category: 'gas-lng',
    subSector: 'LNG Export & Expansion',
    states: ['LA'],
    locationLabel: 'Cameron Parish, LA',
    coordinates: [-93.33, 29.78],
    scale: '28–35 MTPA + CP2 Expansion Blocks',
    leadAgency: 'FERC',
    registryProgram: 'FERC Docket',
    docketOrId: 'CP26-530 / CP26-533',
    currentStatus: 'D.C. Circuit upheld base permit Aug 2026; Expansion scoping Aug–Sep 2026',
    impactType: 'protected',
    impactSummary: 'Title IV locks in D.C. Circuit-upheld base permit; Title I speeds CP2 Expansion.',
    baajaMechanism:
      'Following the August 2026 D.C. Circuit ruling upholding CP2’s base authorization, Title IV §1401 protects it from administrative rollback while Title I & II accelerate the newly scoped CP2 Expansion (CP26-530/533).',
    beforeAfter: {
      before: 'Multi-year supplemental EIS litigation delayed final investment decisions.',
      after: 'Base permit shielded under §1401; Expansion gets 2-yr EIS cap and 150-day claim limit.',
    },
    statutes: ['divA-t4', 'divA-t1', 'divA-t2'],
    sourceLabel: 'FERC Docket CP26-530-000',
    sourceUrl: 'https://www.ferc.gov/',
    federalRegisterQuery: { term: '"CP2 LNG"' },
  },
  {
    id: 'plaquemines-lng-expansion',
    name: 'Plaquemines LNG Expansion',
    sponsor: 'Venture Global',
    category: 'gas-lng',
    subSector: 'LNG Brownfield Expansion',
    states: ['LA'],
    locationLabel: 'Plaquemines Parish, LA',
    coordinates: [-89.94, 29.62],
    scale: 'Major Brownfield LNG Expansion',
    leadAgency: 'FERC',
    registryProgram: 'FERC Docket',
    docketOrId: 'CP26-27-000',
    currentStatus: 'Base terminal commissioning; Expansion active in FERC Certificate Proceeding',
    impactType: 'accelerated',
    impactSummary: '2-yr NEPA cap, 10-yr CWA §404 permits & 150-day claim limit speed brownfield review.',
    baajaMechanism:
      'Entered FERC Certificate Proceeding (CP26-27) in late 2025; BAAJA caps environmental review clocks, doubles Army Corps §404 permit duration to 10 years, and shields future approval from vacatur.',
    beforeAfter: {
      before: 'Brownfield FERC certificate reviews faced open-ended environmental & court timelines.',
      after: 'Enforceable 1–2 year NEPA review ceilings, 10-year §404 permits, and 150-day claim limit.',
    },
    statutes: ['divA-t1', 'divA-t2', 'divA-t4'],
    sourceLabel: 'FERC Docket CP26-27-000',
    sourceUrl: 'https://www.ferc.gov/',
    federalRegisterQuery: { term: '"Plaquemines LNG"' },
  },
  {
    id: 'alaska-lng',
    name: 'Alaska LNG Project',
    sponsor: 'Glenfarne / AGDC',
    category: 'gas-lng',
    subSector: '800-mi Pipeline & LNG',
    states: ['AK'],
    locationLabel: 'North Slope → Nikiski, AK',
    coordinates: [-149.8, 63.4],
    routeCoordinates: [
      [-148.5, 70.2],
      [-147.7, 64.8],
      [-151.3, 60.68],
    ],
    scale: '800-mile Gas Pipeline & Export Terminal',
    leadAgency: 'FERC / DOE',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Active FAST-41 federal permitting & financing coordination',
    impactType: 'accelerated',
    impactSummary: '150-day litigation window, 10-yr CWA §404 permits & Title IV investor certainty.',
    baajaMechanism:
      'BAAJA cuts litigation uncertainty via 150-day claim caps and remand-without-vacatur, doubles Army Corps §404 nationwide permit duration to 10 years, and provides §1401 protection against political permit reversals.',
    beforeAfter: {
      before: 'Exposed to multi-year wetlands lawsuits and federal permit policy reversals.',
      after: '150-day litigation cutoff, 10-year §404 permits, and statutory §1401 permit durability.',
    },
    statutes: ['divA-t2', 'divA-t1', 'divA-t4'],
    sourceLabel: 'Permitting Council (FAST-41)',
    sourceUrl: 'https://www.permitting.gov/',
    federalRegisterQuery: { term: '"Alaska LNG"' },
  },
  {
    id: 'southeast-gas-expansions',
    name: 'South System Expansion 4 & MS Crossing',
    sponsor: 'Kinder Morgan / SNG',
    category: 'gas-lng',
    subSector: 'Interstate Gas Pipeline',
    states: ['MS', 'AL', 'GA'],
    locationLabel: 'Mississippi → Alabama → Georgia',
    coordinates: [-86.8, 32.7],
    routeCoordinates: [
      [-90.2, 32.3],
      [-86.8, 32.8],
      [-84.1, 33.4],
    ],
    scale: '199+ mi Interstate Pipeline Expansions',
    leadAgency: 'FERC',
    registryProgram: 'FAST-41 Covered',
    currentStatus: 'Active FAST-41 FERC review serving Southeast power load',
    impactType: 'accelerated',
    impactSummary: 'CWA §401 "clear & convincing" standard & 10-yr §404 permits curb corridor delays.',
    baajaMechanism:
      'Title II §1202 raises the bar for state CWA §401 denials to "clear and convincing evidence," §1204 codifies 10-year Army Corps linear general permits, and Title III aligns ESA §7 wildlife reviews with FERC clocks.',
    beforeAfter: {
      before: 'Interstate gas expansions frequently stalled on CWA §401 certifications and 5-yr §404 renewals.',
      after: 'Stricter §401 denial bar, 10-year §404 general permits, concurrent ESA §7, and 150-day claim limit.',
    },
    statutes: ['divA-t2', 'divA-t3', 'divA-t1'],
    sourceLabel: 'Permitting Council (FAST-41)',
    sourceUrl: 'https://www.permitting.gov/',
    federalRegisterQuery: { term: '"South System Expansion 4" OR "Mississippi Crossing"' },
  },

  // ==================== TRANSIT & WATER (2) ====================
  {
    id: 'gateway-hudson-tunnel',
    name: 'Gateway Program — Hudson Tunnel',
    sponsor: 'Gateway Development Commission',
    category: 'transit-water',
    subSector: 'Heavy Passenger Rail',
    states: ['NY', 'NJ'],
    locationLabel: 'Newark, NJ → Manhattan, NY',
    coordinates: [-74.06, 40.76],
    scale: 'Northeast Corridor Rail Tunnel',
    leadAgency: 'FRA / FTA (DOT)',
    registryProgram: 'DOT / USBR',
    currentStatus: 'Active construction & federal environmental tracking',
    impactType: 'accelerated',
    impactSummary: 'Transit NEPA exemptions (≤20% capacity) & streamlined NHPA §106 speed upgrades.',
    baajaMechanism:
      'BAAJA exempts public transit and passenger rail upgrades that preserve existing function and expand capacity ≤20% from full NEPA review, while Div. B §2301 streamlines NHPA §106 historic reviews.',
    beforeAfter: {
      before: 'Supplemental Northeast Corridor rail and station packages triggered lengthy NEPA & §106 cycles.',
      after: 'Targeted transit NEPA exemptions, streamlined §106 clocks, and Title IV protection.',
    },
    statutes: ['divB-2301', 'divA-t1', 'divA-t4'],
    sourceLabel: 'DOT & Permitting Dashboard',
    sourceUrl: 'https://www.permits.performance.gov/',
    federalRegisterQuery: { term: '"Hudson Tunnel" Gateway' },
  },
  {
    id: 'sites-reservoir',
    name: 'Sites Reservoir Project',
    sponsor: 'Sites Project Authority',
    category: 'transit-water',
    subSector: 'Western Water Storage',
    states: ['CA'],
    locationLabel: 'Colusa & Glenn Counties, CA',
    coordinates: [-122.34, 39.32],
    scale: '1.5M Acre-Feet Off-Stream Storage',
    leadAgency: 'USBR / USACE',
    registryProgram: 'DOT / USBR',
    currentStatus: 'Federal Bureau of Reclamation & state water permitting coordination',
    impactType: 'accelerated',
    impactSummary: 'Western water review reforms align USBR/USACE permits with ESA §7 & CWA clocks.',
    baajaMechanism:
      'BAAJA modifies federal environmental review procedures for Western water storage involving Bureau of Reclamation and Army Corps permits—aligning ESA §7 consultations, capping CWA §404 lawsuits at 150 days, and curbing vacatur.',
    beforeAfter: {
      before: 'Sequential USBR, USACE §404, and ESA §7 biological opinions created multi-year slippage.',
      after: 'Concurrent ESA/NEPA clocks, 150-day CWA §404 claim cap, and remand-without-vacatur.',
    },
    statutes: ['divA-t2', 'divA-t3', 'divA-t1'],
    sourceLabel: 'Bureau of Reclamation',
    sourceUrl: 'https://www.usbr.gov/',
    federalRegisterQuery: { term: '"Sites Reservoir"' },
  },
];

export const ROLLOUT_MILESTONES: RolloutMilestone[] = [
  {
    id: 'm-intro',
    date: '2026-09-30',
    dateLabel: 'Sep 30, 2026',
    title: 'Bipartisan Senate Introduction',
    agency: 'Senate EPW & ENR',
    section: 'H.R. 2347 / BAAJA',
    status: 'enacted',
    description:
      'Introduced jointly by Sens. Capito (R-WV), Whitehouse (D-RI), Lee (R-UT), and Heinrich (D-NM).',
  },
  {
    id: 'm-passed',
    date: '2026-12-03',
    dateLabel: 'Dec 3, 2026',
    title: 'Signed into Law (Public Law 119-155)',
    agency: 'White House & 119th Congress',
    section: 'Immediate Provisions',
    status: 'enacted',
    description:
      'Passed Senate 62–33 and House 249–176. Immediately activated 150-day claim caps, Title IV §1401 permit durability, 10-yr CWA §404 permits, NEPA 1–2 yr caps, and §2107 data center cost rules.',
  },
  {
    id: 'm-ferc-advisor',
    date: '2026-12-17',
    dateLabel: 'Dec 17, 2026',
    title: 'FERC Names BAAJA Implementation Advisor & Opens Public Portal',
    agency: 'FERC',
    section: 'Division B Rollout',
    status: 'enacted',
    description:
      'FERC Chairman Laura V. Swett appointed Michael Haddad as BAAJA Implementation Advisor and launched BAAJA@ferc.gov to collect stakeholder rulemaking priorities.',
  },
  {
    id: 'm-eia-2114',
    date: '2027-01-01',
    dateLabel: 'Jan 1, 2027',
    title: 'EIA Form 861 Revision for Computational Load Sites',
    agency: 'EIA',
    section: 'Div. B, §2114',
    status: 'upcoming',
    description:
      'Statutory deadline (90 days before the first April 1 after enactment) for the EIA Administrator to revise Form 861 to separately collect data on computational load sites.',
  },
  {
    id: 'm-ferc-comments',
    date: '2027-01-15',
    dateLabel: 'Jan 15, 2027',
    title: 'FERC Stakeholder Comment Deadline (BAAJA@ferc.gov)',
    agency: 'FERC',
    section: 'Implementation Prioritization',
    status: 'active',
    description:
      'Public deadline for utilities, developers, states, and ratepayers to submit BAAJA rulemaking prioritization comments to FERC.',
  },
  {
    id: 'm-ferc-2107',
    date: '2027-03-03',
    dateLabel: 'Mar 3, 2027',
    title: 'FERC Proposed Rule: Computational Load Transmission Pricing',
    agency: 'FERC',
    section: 'Div. B, §2107',
    status: 'upcoming',
    description:
      'Statutory 90-day deadline to revise the 1994 transmission pricing policy statement and issue a NOPR requiring embedded plus incremental transmission rates for FERC-defined eligible computational load customers (final rule due 1 year after NOPR).',
  },
  {
    id: 'm-ferc-tx',
    date: '2027-06-01',
    dateLabel: 'Jun 1, 2027',
    title: 'FERC Transmission Rules, DOE Community Toolkit & NEPA Updates',
    agency: 'FERC · DOE · CEQ · Agencies',
    section: 'Div. A Title I & Div. B §§2101, 2103, 2117',
    status: 'upcoming',
    description:
      '180-day statutory deadline for agencies to update NEPA rules, FERC to issue transmission planning and FPA §216 backstop siting rules, and DOE to launch the Data Center Community Assistance Program & Toolkit (§2117).',
  },
  {
    id: 'm-agency-180',
    date: '2027-06-03',
    dateLabel: 'Mid-2027',
    title: 'FPISC Transparency Tracker & Geothermal Office Rollout',
    agency: 'FPISC · DOI',
    section: 'Title I & §2224',
    status: 'upcoming',
    description:
      'Rolling 180-day deadlines covering Permitting Dashboard overdue-review tracking and the DOI Geothermal Ombudsman and Gold Book.',
  },
  {
    id: 'm-ferc-2028',
    date: '2028-06-01',
    dateLabel: 'Jun 2028',
    title: 'Consolidated Interconnection & Transmission Planning Reform',
    agency: 'FERC',
    section: 'Div. B, §§2106 & 2110',
    status: 'upcoming',
    description:
      'Statutory deadline to consolidate generator interconnection queue processing with long-term transmission planning to unlock the 2,061 GW national queue.',
  },
  {
    id: 'm-oversight',
    date: '2030-12-03',
    dateLabel: '2030 – 2032',
    title: 'Congressional Oversight & Multi-Year Impact Reports',
    agency: 'CEQ · FPISC · GAO',
    section: 'Oversight Reporting',
    status: 'upcoming',
    description:
      'Scheduled evaluations of NEPA duration compression, judicial outcomes, ratepayer protection effectiveness, and grid buildout.',
  },
];

export const OFFICIAL_SOURCES = [
  {
    name: 'U.S. Federal Register Official API (Live Sync)',
    detail: 'Live cron sync of FERC, NRC, BLM, BOEM, USFS, DOE & EPA permitting notices and project filings.',
    url: 'https://www.federalregister.gov/',
  },
  {
    name: 'Federal Permitting Dashboard (FAST-41)',
    detail: '85+ active FAST-41 Covered Projects and Transparency mineral portfolios tracked by FPISC.',
    url: 'https://www.permits.performance.gov/',
  },
  {
    name: 'Congress.gov — Public Law 119-155 (H.R. 2347)',
    detail: 'Enacted statutory text of BAAJA Division A (EPW) and Division B (ENR), signed Dec 3, 2026.',
    url: 'https://www.congress.gov/',
  },
  {
    name: 'Lawrence Berkeley National Lab — Queued Up: 2026',
    detail: 'National U.S. interconnection queue benchmark (2,061 GW across ~8,200 active projects).',
    url: 'https://emp.lbl.gov/queues',
  },
  {
    name: 'FERC BAAJA Implementation Portal',
    detail: 'FERC rulemaking dockets, §2107 90-day pricing clock, and transmission planning milestones.',
    url: 'https://www.ferc.gov/',
  },
];
