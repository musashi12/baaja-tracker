import { STATUTES, type CategoryId } from './baajaCatalog.js';

export type EstimatorSector =
  | 'transmission-interstate'
  | 'transmission-reconductor'
  | 'data-center-large'
  | 'data-center-small'
  | 'nuclear'
  | 'geothermal'
  | 'hydropower'
  | 'onshore-renewables'
  | 'mining'
  | 'transit'
  | 'gas-lng';

export type EstimatorNexus =
  | 'federal-permit'
  | 'doe-loan-only'
  | 'existing-row'
  | 'issued-permit';

export type EstimatorStage =
  | 'pre-nepa'
  | 'active-review'
  | 'permitted'
  | 'litigation';

export interface EstimatorInput {
  sector: EstimatorSector;
  nexus: EstimatorNexus;
  stage: EstimatorStage;
}

export interface EstimatorBadge {
  label: string;
  tone: 'teal' | 'blue' | 'amber' | 'neutral';
}

export interface TimelineComparison {
  beforeLabel: string;
  afterLabel: string;
  beforeMonths: number;
  afterMonths: number;
  note: string;
}

export interface EstimatorRule {
  title: string;
  detail: string;
  timing: string;
}

export interface EstimatorDeadline {
  dateLabel: string;
  label: string;
}

export interface EstimatorResult {
  headline: string;
  badge: EstimatorBadge;
  nepaPathway: string;
  timelineComparison: TimelineComparison;
  keyRules: EstimatorRule[];
  statuteIds: string[];
  relatedCategory: CategoryId;
  nextDeadline: EstimatorDeadline | null;
}

export interface SelectorOption<T extends string> {
  id: T;
  label: string;
  shortHint: string;
}

export const SECTOR_OPTIONS: SelectorOption<EstimatorSector>[] = [
  {
    id: 'transmission-interstate',
    label: 'Interstate Transmission',
    shortHint: '230 kV+ multi-state lines',
  },
  {
    id: 'transmission-reconductor',
    label: 'Line Reconductoring',
    shortHint: 'Upgrades & GETs in corridor',
  },
  {
    id: 'data-center-large',
    label: 'Data Center / AI Campus',
    shortHint: 'Dedicated computational load site (§2107)',
  },
  {
    id: 'data-center-small',
    label: 'Ancillary / On-Prem IT',
    shortHint: 'Computing ancillary to non-IT facility (excluded)',
  },
  {
    id: 'nuclear',
    label: 'Nuclear / SMR',
    shortHint: 'New builds & restarts',
  },
  {
    id: 'geothermal',
    label: 'Geothermal',
    shortHint: 'EGS & federal leases',
  },
  {
    id: 'hydropower',
    label: 'Hydropower & Storage',
    shortHint: 'Hydro & pumped storage',
  },
  {
    id: 'onshore-renewables',
    label: 'Onshore Solar & Wind',
    shortHint: 'Federal land / grid ROW',
  },
  {
    id: 'mining',
    label: 'Critical Minerals',
    shortHint: 'Hardrock mines & mill sites',
  },
  {
    id: 'transit',
    label: 'Transit & Rail',
    shortHint: 'Corridor & station upgrades',
  },
  {
    id: 'gas-lng',
    label: 'Natural Gas & LNG',
    shortHint: 'Pipelines & export terminals',
  },
];

export const NEXUS_OPTIONS: SelectorOption<EstimatorNexus>[] = [
  {
    id: 'federal-permit',
    label: 'Federal Permit / Land',
    shortHint: 'NEPA, FERC, NRC, BLM, USACE',
  },
  {
    id: 'doe-loan-only',
    label: 'DOE Loan / Guarantee Only',
    shortHint: 'Sole federal tie is DOE financing',
  },
  {
    id: 'existing-row',
    label: 'Existing Right-of-Way',
    shortHint: 'Inside disturbed corridor or ROW',
  },
  {
    id: 'issued-permit',
    label: 'Permit Already Issued',
    shortHint: 'Valid federal ROD or authorization',
  },
];

export const STAGE_OPTIONS: SelectorOption<EstimatorStage>[] = [
  {
    id: 'pre-nepa',
    label: 'Pre-NEPA / Early',
    shortHint: 'Scoping & siting strategy',
  },
  {
    id: 'active-review',
    label: 'Active Review',
    shortHint: 'EA, EIS, or licensing underway',
  },
  {
    id: 'permitted',
    label: 'Permitted / Buildout',
    shortHint: 'Post-ROD construction phase',
  },
  {
    id: 'litigation',
    label: 'Active Litigation',
    shortHint: 'Judicial challenge or remand',
  },
];

interface SectorProfile {
  label: string;
  relatedCategory: CategoryId;
  baseStatutes: string[];
  baseBeforeMonths: number;
  baseAfterMonths: number;
  baseBeforeLabel: string;
  baseAfterLabel: string;
  baseNote: string;
  defaultHeadline: string;
  defaultNepaPathway: string;
  defaultBadge: EstimatorBadge;
  nextDeadline: EstimatorDeadline | null;
  primaryRules: EstimatorRule[];
}

const SECTOR_PROFILES: Record<EstimatorSector, SectorProfile> = {
  'transmission-interstate': {
    label: 'Interstate Transmission (230 kV+)',
    relatedCategory: 'transmission',
    baseStatutes: ['divB-2101', 'divA-t1', 'divA-t3', 'divB-2110'],
    baseBeforeMonths: 72,
    baseAfterMonths: 24,
    baseBeforeLabel: '60–84 mos (multi-state & NIETC bottleneck)',
    baseAfterLabel: '18–24 mos (2-yr EIS cap + FERC §216)',
    baseNote:
      'BAAJA removes the prior DOE NIETC prerequisite for FERC backstop siting on 230 kV+ interstate lines and enforces 2-year EIS ceilings alongside concurrent 60-day ESA §7 clocks.',
    defaultHeadline:
      'FERC backstop siting (§2101) and 2-year EIS ceilings unlock interstate grid review.',
    defaultNepaPathway: '1–2 Year Statutory EA/EIS Ceiling + FERC FPA §216 Backstop',
    defaultBadge: { label: 'Potential acceleration', tone: 'teal' },
    nextDeadline: {
      dateLabel: 'Jun 1, 2027',
      label: 'FERC FPA §216 backstop siting & interregional planning rule',
    },
    primaryRules: [
      {
        title: 'FERC FPA §216 Backstop Siting Without NIETC',
        detail:
          'Division B §§2101 & 2103 authorize FERC to site stalled 230 kV+ interstate lines directly without waiting for a prior DOE NIETC corridor designation.',
        timing: 'FERC rule due Jun 1, 2027',
      },
      {
        title: 'Enforceable 1-Year EA / 2-Year EIS Ceilings',
        detail:
          'Division A Title I codifies hard 1-year EA and 2-year EIS review timelines and limits federal permit challenges to 150 days in appellate courts.',
        timing: 'Immediate; agency rules Jun 1, 2027',
      },
      {
        title: 'Concurrent 60-Day ESA §7 Consultations',
        detail:
          'Division A Title III shortens targeted ESA §7 wildlife consultations from 90 to 60 days and runs them concurrently with the NEPA schedule.',
        timing: 'Immediate (Dec 3, 2026)',
      },
      {
        title: 'Consolidated Transmission & Queue Planning',
        detail:
          'Division B §§2106 & 2110 direct FERC to align long-term regional transmission planning with generator interconnection queues.',
        timing: 'Due Jun 2028',
      },
    ],
  },
  'transmission-reconductor': {
    label: 'Transmission Reconductoring & GETs',
    relatedCategory: 'transmission',
    baseStatutes: ['divB-2102', 'divA-t1', 'divA-t3'],
    baseBeforeMonths: 36,
    baseAfterMonths: 9,
    baseBeforeLabel: '24–36 mos (NEPA/NHPA corridor re-review)',
    baseAfterLabel: '6–12 mos (statutory NEPA/NHPA exclusion)',
    baseNote:
      'Reconductoring and grid-enhancing upgrades within existing transmission rights-of-way qualify for immediate statutory NEPA and NHPA exclusions under Division B §2102.',
    defaultHeadline:
      'Existing-ROW reconductoring qualifies for immediate NEPA and NHPA exclusions (§2102).',
    defaultNepaPathway: 'NEPA & NHPA Statutory Categorical Exclusion (§2102)',
    defaultBadge: { label: 'Statutory Exclusion (§2102)', tone: 'teal' },
    nextDeadline: {
      dateLabel: 'Jun 1, 2027',
      label: 'Agency NEPA implementing updates (§2102 exclusions already active)',
    },
    primaryRules: [
      {
        title: 'Statutory NEPA & NHPA Exclusions in Existing ROW',
        detail:
          'Division B §§2102 & 2109 exempt reconductoring and line upgrades inside existing rights-of-way from full NEPA and NHPA Section 106 review.',
        timing: 'Immediate exclusions',
      },
      {
        title: 'Grid-Enhancing Technologies (GETs) Promotion',
        detail:
          'Division B §2109 supports dynamic line ratings, power flow controllers, and advanced conductors to expand transfer capacity without greenfield siting.',
        timing: 'Immediate & FERC rollout 2027',
      },
      {
        title: 'ESA §7 Exemption for Qualifying ROW & CX',
        detail:
          'Division A Title III streamlines or exempts qualifying rights-of-way and categorical exclusions from standalone sequential ESA delays.',
        timing: 'Immediate (Dec 3, 2026)',
      },
    ],
  },
  'data-center-large': {
    label: 'Dedicated Computational Load / AI Data Center',
    relatedCategory: 'data-centers',
    baseStatutes: ['divB-2107', 'divB-2110', 'divA-t1'],
    baseBeforeMonths: 54,
    baseAfterMonths: 36,
    baseBeforeLabel: 'Multi-year queue backlog & rate-case disputes',
    baseAfterLabel: 'FERC §2107 NOPR (Mar 2027) & §2110 queue reform',
    baseNote:
      'The enrolled §2107 contains no statutory MW cutoff—it applies to dedicated computational load sites (with FERC defining "eligible computational load customer" by rule) and adds FPA §229 retail no-subsidy rules, upfront financial assurances, and EIA Form 861 reporting (§2114).',
    defaultHeadline:
      'Dedicated computational load sites face §2107 cost-allocation rules and §2114 EIA Form 861 reporting.',
    defaultNepaPathway: 'State/Local Siting + FERC §2107 Pricing & FPA §229 Retail Floor',
    defaultBadge: { label: 'New Cost Rules (§2107)', tone: 'amber' },
    nextDeadline: {
      dateLabel: 'Jan 1, 2027',
      label: 'EIA Form 861 revision (§2114); FERC §2107 NOPR due Mar 3, 2027',
    },
    primaryRules: [
      {
        title: 'Embedded + Incremental Transmission Pricing (FERC Scope)',
        detail:
          'Division B §2107(a) directs FERC (within 90 days) to revise its 1994 pricing policy and propose embedded + incremental transmission rates for eligible computational load customers (exact customer scope set by FERC rule—no 20 MW threshold in enrolled law).',
        timing: 'FERC NOPR due Mar 3, 2027',
      },
      {
        title: 'FPA §229 Retail No-Subsidy Floor & Financial Assurances',
        detail:
          'For computational load sites interconnecting on or after Dec 3, 2026, §2107(b) bars shifting retail incremental costs to other customers, requires continuing recovery on exit and upfront financial assurances, and confirms state open-season authority.',
        timing: 'Prospective from Dec 3, 2026',
      },
      {
        title: 'EIA Form 861 Revision & DOE Community Assistance (§2114 / §2117)',
        detail:
          '§2114 requires EIA to revise Form 861 by Jan 1, 2027 (90 days before April 1) to separately report computational load sites; §2117 directs DOE to launch a Community Assistance Program & Toolkit within 180 days.',
        timing: 'Jan 1, 2027 (EIA) · Jun 1, 2027 (DOE)',
      },
      {
        title: 'Consolidated Interconnection & Transmission Planning',
        detail:
          'Division B §§2106 & 2110 direct FERC to expedite generator and load interconnection queues alongside regional transmission buildout.',
        timing: 'Due Jun 2028',
      },
    ],
  },
  'data-center-small': {
    label: 'Ancillary / On-Prem Computing (Non-Data-Center Facility)',
    relatedCategory: 'data-centers',
    baseStatutes: ['divA-t1', 'divB-2110'],
    baseBeforeMonths: 30,
    baseAfterMonths: 18,
    baseBeforeLabel: 'Standard state/local utility interconnection',
    baseAfterLabel: 'Excluded from §2107 computational load site definition',
    baseNote:
      'Enrolled §2107(a)(2)(E)(ii) and FPA §229(a)(4)(B) explicitly exclude computing or data storage equipment that is ancillary to a facility whose primary purpose is another commercial or industrial activity (no MW cutoff appears in the enrolled text).',
    defaultHeadline:
      'Ancillary computing inside non-IT facilities is excluded from §2107 computational load rules.',
    defaultNepaPathway: 'Excluded from §2107 Definition · Standard NEPA Caps If Federal Permit Applies',
    defaultBadge: { label: 'Excluded from §2107 Scope', tone: 'neutral' },
    nextDeadline: {
      dateLabel: 'Jun 2028',
      label: 'FERC consolidated interconnection queue & planning rule (§2110)',
    },
    primaryRules: [
      {
        title: 'Explicit Statutory Exclusion for Ancillary Computing',
        detail:
          'Enrolled §§2107 and 2114 exclude computing or data-storage equipment that is ancillary to a facility primarily conducting another commercial or industrial activity. (For standalone data centers, FERC will set eligibility scope by rule rather than a statutory MW threshold.)',
        timing: 'Immediate definition (Dec 3, 2026)',
      },
      {
        title: '1-Year EA / 2-Year EIS Cap When Federal Nexus Exists',
        detail:
          'If federal land, wetlands, or power-marketing approvals apply, Division A Title I caps NEPA timelines and limits litigation to 150 days.',
        timing: 'Immediate; agency rules Jun 1, 2027',
      },
      {
        title: 'Interconnection Queue Consolidation (§2110)',
        detail:
          'Benefits indirectly from FERC directives to clear interconnection backlogs and align distribution/transmission upgrades.',
        timing: 'Due Jun 2028',
      },
    ],
  },
  nuclear: {
    label: 'Nuclear & Advanced SMR',
    relatedCategory: 'clean-power',
    baseStatutes: ['divA-t5', 'divA-t1', 'divB-2261'],
    baseBeforeMonths: 60,
    baseAfterMonths: 24,
    baseBeforeLabel: '48–72 mos (mandatory NRC hearings & EIS)',
    baseAfterLabel: '18–30 mos (no uncontested hearings + 2-yr EIS)',
    baseNote:
      'Title V §1501 removes mandatory NRC hearings for uncontested permits, licenses, and restarts—cutting 6–12+ months of procedural delay—while rigorous NRC technical safety reviews continue.',
    defaultHeadline:
      'Uncontested NRC licensing hearings eliminated (§1501) alongside 2-year NEPA caps.',
    defaultNepaPathway: 'NRC Technical Review + 1–2 Year EIS Cap (No Uncontested Hearing)',
    defaultBadge: { label: 'Potential NRC acceleration', tone: 'teal' },
    nextDeadline: {
      dateLabel: 'Jun 1, 2027',
      label: 'Agency NEPA implementing updates (§1501 hearing reform already active)',
    },
    primaryRules: [
      {
        title: 'No Mandatory NRC Hearings for Uncontested Applications',
        detail:
          'Division A Title V §1501 amends Atomic Energy Act §189(a) to eliminate mandatory public hearings for uncontested reactor construction permits, operating licenses, and restarts.',
        timing: 'Immediate (Dec 3, 2026)',
      },
      {
        title: '1-Year EA / 2-Year EIS NEPA Ceilings & 150-Day Cap',
        detail:
          'Division A Title I caps federal environmental reviews and limits judicial challenges to commenters filing within 150 days in appellate courts.',
        timing: 'Immediate; agency rules Jun 1, 2027',
      },
      {
        title: '72-Hour DOE Nuclear Transparency Notice (§2261)',
        detail:
          'Division B §2261 requires 72-hour advance public announcement by DOE before significant federal actions involving covered nuclear facilities.',
        timing: 'Immediate (Dec 3, 2026)',
      },
    ],
  },
  geothermal: {
    label: 'Geothermal & EGS',
    relatedCategory: 'clean-power',
    baseStatutes: ['divB-2221', 'divA-t1', 'divA-t3'],
    baseBeforeMonths: 48,
    baseAfterMonths: 14,
    baseBeforeLabel: '36–60 mos (multi-stage BLM NEPA reviews)',
    baseAfterLabel: '9–18 mos (expanded geothermal CX & Ombudsman)',
    baseNote:
      'Division B §§2221–2229 expand geothermal NEPA categorical exclusions on federal lands, create a Geothermal Ombudsman, and streamline leasing and exploratory drilling.',
    defaultHeadline:
      'Expanded geothermal categorical exclusions and DOI Ombudsman (§§2221–2229) compress review.',
    defaultNepaPathway: 'Expanded Geothermal Categorical Exclusion / 1-Year EA Ceiling',
    defaultBadge: { label: 'Geothermal CX Expanded', tone: 'teal' },
    nextDeadline: {
      dateLabel: 'Mid-2027',
      label: 'DOI Geothermal Ombudsman & Geothermal Gold Book rollout (§2224)',
    },
    primaryRules: [
      {
        title: 'Expanded Geothermal NEPA Categorical Exclusions',
        detail:
          'Division B §§2221–2229 expand categorical exclusions for geothermal exploration and development activities on federal lands.',
        timing: 'Immediate & DOI rollout 2027',
      },
      {
        title: 'Geothermal Ombudsman, Task Force & Gold Book',
        detail:
          'Establishes a dedicated federal Geothermal Ombudsman, reforms leasing/royalty administration, and directs publication of a Geothermal Gold Book.',
        timing: 'Mid-2027 rollout',
      },
      {
        title: 'Concurrent 60-Day ESA §7 & CX Alignment',
        detail:
          'Division A Title III aligns wildlife consultations with NEPA timelines and exempts qualifying categorical exclusions from duplicative delays.',
        timing: 'Immediate (Dec 3, 2026)',
      },
    ],
  },
  hydropower: {
    label: 'Hydropower & Pumped Storage',
    relatedCategory: 'clean-power',
    baseStatutes: ['divB-2231', 'divA-t2', 'divA-t1', 'divA-t3'],
    baseBeforeMonths: 72,
    baseAfterMonths: 30,
    baseBeforeLabel: '60–96 mos (FERC licensing + CWA §401/ESA)',
    baseAfterLabel: '24–36 mos (§2231 reform + CWA §401 bar)',
    baseNote:
      'Hydropower and pumped storage benefit from FERC licensing reform (§§2231–2234), a higher "clear and convincing evidence" bar for state/tribal CWA §401 denials, and concurrent 60-day ESA §7 timelines.',
    defaultHeadline:
      'FERC hydropower reform (§2231) and CWA §401 denial standards tighten licensing timelines.',
    defaultNepaPathway: '2-Year EIS Ceiling + Concurrent CWA §401 & ESA §7 Clocks',
    defaultBadge: { label: 'Potential acceleration', tone: 'teal' },
    nextDeadline: {
      dateLabel: 'Jun 1, 2027',
      label: 'FERC rulemaking & agency NEPA implementing procedure updates',
    },
    primaryRules: [
      {
        title: 'Hydropower & Pumped Storage Licensing Reform',
        detail:
          'Division B §§2231–2234 direct FERC to remove market barriers for hydropower and pumped storage, streamline license conditions, and simplify maintenance approvals.',
        timing: 'FERC actions 2027',
      },
      {
        title: 'CWA §401 "Clear and Convincing Evidence" Bar (§1202)',
        detail:
          'Division A Title II raises the evidentiary bar for state or tribal §401 water-quality denials and extends CWA §404 Nationwide Permits to 10 years (§1204).',
        timing: 'Immediate (Dec 3, 2026)',
      },
      {
        title: 'Concurrent 60-Day ESA §7 Consultations',
        detail:
          'Division A Title III runs Section 7 species consultations concurrently with NEPA clocks on a 60-day target.',
        timing: 'Immediate (Dec 3, 2026)',
      },
      {
        title: '150-Day Litigation Cap & Remand-Without-Vacatur',
        detail:
          'Division A Titles I & II cap NEPA and CWA §404 challenges at 150 days and preserve issued approvals during 180-day remand fixes.',
        timing: 'Immediate (Dec 3, 2026)',
      },
    ],
  },
  'onshore-renewables': {
    label: 'Onshore Solar & Wind',
    relatedCategory: 'clean-power',
    baseStatutes: ['divB-2213', 'divA-t1', 'divA-t3', 'divB-2110'],
    baseBeforeMonths: 48,
    baseAfterMonths: 18,
    baseBeforeLabel: '36–60 mos (BLM review + queue wait)',
    baseAfterLabel: '12–24 mos (§2213 siting + 1–2 yr NEPA)',
    baseNote:
      'Division B §§2213–2214 accelerate federal onshore solar/wind siting and grid rights-of-way while Title I enforces 1–2 year NEPA caps and §2110 targets the interconnection queue.',
    defaultHeadline:
      'Federal onshore renewable siting (§2213), 1–2 year NEPA caps, and ESA §7 alignment apply.',
    defaultNepaPathway: '1–2 Year Statutory EA/EIS Ceiling (§2213 Federal Land Siting)',
    defaultBadge: { label: 'Potential acceleration', tone: 'teal' },
    nextDeadline: {
      dateLabel: 'Jun 1, 2027',
      label: 'DOI onshore permitting guidance & agency NEPA rule updates',
    },
    primaryRules: [
      {
        title: 'Onshore Solar/Wind & Grid ROW Streamlining (§§2213–2214)',
        detail:
          'Division B §§2213–2214 accelerate federal onshore renewable energy permitting and streamline associated electric grid rights-of-way on public lands.',
        timing: 'Immediate & DOI guidance 2027',
      },
      {
        title: '1-Year EA / 2-Year EIS Ceilings & 150-Day Cap',
        detail:
          'Division A Title I sets binding NEPA review clocks and confines post-ROD legal challenges to commenters within 150 days.',
        timing: 'Immediate; agency rules Jun 1, 2027',
      },
      {
        title: 'Concurrent 60-Day ESA §7 Reviews',
        detail:
          'Division A Title III runs Section 7 habitat consultations concurrently with NEPA to prevent sequential BLM/FWS slippage.',
        timing: 'Immediate (Dec 3, 2026)',
      },
      {
        title: 'Interconnection Queue & Consolidated Planning (§2110)',
        detail:
          'Division B §§2106 & 2110 direct FERC to expedite generator interconnection queues and integrate them with long-term transmission planning.',
        timing: 'Due Jun 2028',
      },
    ],
  },
  mining: {
    label: 'Critical Minerals & Hardrock Mining',
    relatedCategory: 'mining',
    baseStatutes: ['divB-2213', 'divA-t1', 'divA-t2', 'divA-t3'],
    baseBeforeMonths: 84,
    baseAfterMonths: 28,
    baseBeforeLabel: '72–120 mos (EIS, mill-site & court delays)',
    baseAfterLabel: '24–36 mos (2-yr EIS cap + §2215 mill sites)',
    baseNote:
      'Division B §2215 resolves federal land-use rules for hardrock mining mill sites while Title I enforces a 2-year EIS ceiling, 150-day litigation cap, and remand-without-vacatur.',
    defaultHeadline:
      'Hardrock mill-site certainty (§2215), 2-year EIS caps, and CWA/ESA reforms compress mine permitting.',
    defaultNepaPathway: '2-Year Statutory EIS Ceiling + §2215 Mill-Site Authorization',
    defaultBadge: { label: 'Potential acceleration', tone: 'teal' },
    nextDeadline: {
      dateLabel: 'Jun 1, 2027',
      label: 'Agency NEPA procedure updates & DOI §2215 mill-site guidance',
    },
    primaryRules: [
      {
        title: 'Hardrock Mining Mill-Site Resolution (§2215)',
        detail:
          'Division B §2215 clarifies and resolves federal public-land rules for ancillary hardrock mining mill sites and tailings/processing facilities.',
        timing: 'Immediate & DOI guidance 2027',
      },
      {
        title: '2-Year EIS Ceiling & 150-Day Litigation Cutoff',
        detail:
          'Division A Title I caps federal EIS duration at 2 years, restricts standing to prior commenters within 150 days, and defaults to remand-without-vacatur.',
        timing: 'Immediate; agency rules Jun 1, 2027',
      },
      {
        title: 'CWA §401/§404 & Concurrent ESA §7 Clocks',
        detail:
          'Division A Titles II & III apply the "clear and convincing" §401 denial bar, 10-year §404 NWPs, 150-day §404 claim caps, and 60-day ESA §7 clocks.',
        timing: 'Immediate (Dec 3, 2026)',
      },
    ],
  },
  transit: {
    label: 'Public Transit & Passenger Rail',
    relatedCategory: 'transit-water',
    baseStatutes: ['divA-t1', 'divB-2301', 'divA-t2'],
    baseBeforeMonths: 36,
    baseAfterMonths: 12,
    baseBeforeLabel: '30–48 mos (NEPA & NHPA §106 reviews)',
    baseAfterLabel: '6–16 mos (§1102 exemption & §106 reform)',
    baseNote:
      'Division A §1102 exempts qualifying public transit and passenger rail upgrades that preserve existing function and expand capacity by ≤20% from NEPA, paired with NHPA §106 streamlining (§2301).',
    defaultHeadline:
      'Qualifying transit upgrades (≤20% capacity) gain §1102 NEPA exemption and §106 streamlining.',
    defaultNepaPathway: 'Statutory NEPA Exemption (§1102 ≤20% Upgrade) or 1–2 Year Cap',
    defaultBadge: { label: 'Transit Exemption (§1102)', tone: 'teal' },
    nextDeadline: {
      dateLabel: 'Jun 1, 2027',
      label: 'DOT / FTA / FRA NEPA implementing procedure updates',
    },
    primaryRules: [
      {
        title: '§1102 Transit Upgrade NEPA Exemption (≤20% Capacity)',
        detail:
          'Division A Title I (§1102) exempts transit and passenger rail upgrades preserving existing corridor function with ≤20% capacity expansion from full NEPA review.',
        timing: 'Immediate (Dec 3, 2026)',
      },
      {
        title: 'NHPA Section 106 Streamlining & Tribal Grants (§2301)',
        detail:
          'Division B §2301 narrows and accelerates historic preservation §106 reviews while authorizing Historic Preservation Fund grants for THPOs (§2302).',
        timing: 'Immediate (Dec 3, 2026)',
      },
      {
        title: '10-Year CWA §404 Nationwide Permits & 150-Day Cap',
        detail:
          'Division A Title II extends Army Corps §404 Nationwide Permits from 5 to 10 years and caps §404 challenges at 150 days.',
        timing: 'Immediate (Dec 3, 2026)',
      },
    ],
  },
  'gas-lng': {
    label: 'Natural Gas Pipelines & LNG',
    relatedCategory: 'gas-lng',
    baseStatutes: ['divA-t1', 'divA-t2', 'divA-t3'],
    baseBeforeMonths: 60,
    baseAfterMonths: 22,
    baseBeforeLabel: '48–72 mos (CWA §401 vetoes & APA remands)',
    baseAfterLabel: '18–24 mos (2-yr EIS cap & §401/§404 bar)',
    baseNote:
      'Interstate pipelines and LNG terminals gain immediate CWA §401 "clear and convincing evidence" denial protections (§1202), 10-year §404 Nationwide Permits (§1204), 2-year EIS caps, and remand-without-vacatur.',
    defaultHeadline:
      'CWA §401 denial standards, 2-year EIS ceilings, and remand-without-vacatur accelerate gas & LNG.',
    defaultNepaPathway: '1–2 Year Statutory EA/EIS Ceiling + CWA §401/§404 Reform',
    defaultBadge: { label: 'Potential acceleration', tone: 'teal' },
    nextDeadline: {
      dateLabel: 'Jun 1, 2027',
      label: 'FERC & agency-wide NEPA procedure updates (CWA §401/§404 active now)',
    },
    primaryRules: [
      {
        title: 'CWA §401 "Clear and Convincing Evidence" Bar (§1202)',
        detail:
          'Division A Title II requires clear and convincing evidence for state or tribal §401 water-quality denials and constrains EPA §404 veto timing (§1204).',
        timing: 'Immediate (Dec 3, 2026)',
      },
      {
        title: '10-Year CWA §404 Nationwide Permits & 150-Day Cap',
        detail:
          'Extends Army Corps Nationwide Permits from 5 to 10 years (§1204) and caps §404 judicial review at 150 days with remand-without-vacatur (§1205).',
        timing: 'Immediate (Dec 3, 2026)',
      },
      {
        title: '1–2 Year NEPA Ceilings & Remand-Without-Vacatur',
        detail:
          'Division A Title I caps FERC/federal EIS reviews at 2 years and prevents procedural defects from vacating active construction authorizations.',
        timing: 'Immediate; agency rules Jun 1, 2027',
      },
      {
        title: 'Concurrent 60-Day ESA §7 Consultations',
        detail:
          'Division A Title III runs ESA §7 consultations concurrently with NEPA on a 60-day schedule.',
        timing: 'Immediate (Dec 3, 2026)',
      },
    ],
  },
};

function dedupeStatutes(ids: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (STATUTES[id] && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function dedupeRules(rules: EstimatorRule[], max = 5): EstimatorRule[] {
  const seen = new Set<string>();
  const out: EstimatorRule[] = [];
  for (const rule of rules) {
    if (!seen.has(rule.title)) {
      seen.add(rule.title);
      out.push(rule);
      if (out.length >= max) break;
    }
  }
  return out;
}

const RULE_DOE_LOAN_EXEMPTION: EstimatorRule = {
  title: 'Statutory NEPA Exemption for DOE Loan / Guarantee Only',
  detail:
    'Division A Title I exempts private projects from NEPA when a DOE loan or loan guarantee is the sole federal nexus—removing 1–3 years of federal financing review.',
  timing: 'Immediate (Dec 3, 2026)',
};

const RULE_TITLE_IV_SHIELD: EstimatorRule = {
  title: 'Title IV §1401 Federal Permit Durability Shield',
  detail:
    'Division A Title IV §1401 bars federal agencies from arbitrarily revoking, suspending, or materially altering validly issued permits absent fraud, court order, or clear safety hazards.',
  timing: 'Immediate (Dec 3, 2026)',
};

const RULE_LITIGATION_CAP: EstimatorRule = {
  title: '150-Day Appellate Litigation Cap (Commenters Only)',
  detail:
    'Division A Title I caps federal permit lawsuits at 150 days, routes challenges directly to appellate courts, and limits standing to parties who submitted timely comments.',
  timing: 'Immediate (Dec 3, 2026)',
};

const RULE_REMAND_NO_VACATUR: EstimatorRule = {
  title: 'Default Remand-Without-Vacatur (180-Day Agency Fix)',
  detail:
    'When a court identifies a procedural defect, Division A Title I defaults to remanding the record for a 180-day agency fix without vacating the permit or halting construction.',
  timing: 'Immediate (Dec 3, 2026)',
};

const RULE_EXISTING_ROW_TX: EstimatorRule = {
  title: 'Existing-ROW Statutory NEPA & NHPA Exclusions (§2102)',
  detail:
    'Division B §2102 grants immediate statutory NEPA and NHPA Section 106 exclusions for reconductoring and upgrading transmission infrastructure within existing rights-of-way.',
  timing: 'Immediate exclusions',
};

const RULE_EXISTING_ROW_ESA: EstimatorRule = {
  title: 'Qualifying Right-of-Way & CX Alignment (ESA §7 / NHPA §106)',
  detail:
    'Division A Title III exempts qualifying existing rights-of-way and categorical exclusions from duplicative ESA §7 delays while Division B §2301 streamlines NHPA §106 review.',
  timing: 'Immediate (Dec 3, 2026)',
};

/**
 * Pure, deterministic statutory assessment for BAAJA (Public Law 119-155).
 * Maps any (sector, nexus, stage) profile to enacted provisions in `STATUTES`.
 */
export function evaluateBaajaProject(input: EstimatorInput): EstimatorResult {
  const { sector, nexus, stage } = input;
  const profile = SECTOR_PROFILES[sector];

  const isLargeDataCenter = sector === 'data-center-large';
  const isIssuedOrPermitted = nexus === 'issued-permit' || stage === 'permitted';
  const isDoeLoanOnly = nexus === 'doe-loan-only';
  const isExistingRow = nexus === 'existing-row';
  const isLitigation = stage === 'litigation';

  // Assemble governing statute IDs (strictly validated against STATUTES)
  const statuteIdsList: string[] = [...profile.baseStatutes];

  if (isDoeLoanOnly) {
    statuteIdsList.unshift('divA-t1');
  }

  if (isExistingRow) {
    if (sector === 'transmission-interstate' || sector === 'transmission-reconductor') {
      statuteIdsList.unshift('divB-2102');
      statuteIdsList.push('divA-t3');
    } else if (sector === 'transit') {
      statuteIdsList.unshift('divA-t1', 'divB-2301');
    } else {
      statuteIdsList.push('divA-t3', 'divB-2301');
    }
  }

  if (isIssuedOrPermitted) {
    statuteIdsList.unshift('divA-t4');
    statuteIdsList.push('divA-t1');
  }

  if (isLitigation) {
    statuteIdsList.unshift('divA-t1');
    if (nexus === 'issued-permit') {
      statuteIdsList.push('divA-t4');
    }
    if (
      sector === 'gas-lng' ||
      sector === 'hydropower' ||
      sector === 'mining' ||
      sector === 'transit'
    ) {
      statuteIdsList.push('divA-t2');
    }
  }

  const statuteIds = dedupeStatutes(statuteIdsList);

  // Start with sector baseline
  let headline = profile.defaultHeadline;
  let badge: EstimatorBadge = { ...profile.defaultBadge };
  let nepaPathway = profile.defaultNepaPathway;
  let timelineComparison: TimelineComparison = {
    beforeLabel: profile.baseBeforeLabel,
    afterLabel: profile.baseAfterLabel,
    beforeMonths: profile.baseBeforeMonths,
    afterMonths: profile.baseAfterMonths,
    note: profile.baseNote,
  };
  let nextDeadline: EstimatorDeadline | null = profile.nextDeadline;
  const rules: EstimatorRule[] = [];

  // 1. Litigation stage overlay (highest procedural urgency)
  if (isLitigation) {
    rules.push(RULE_LITIGATION_CAP, RULE_REMAND_NO_VACATUR);
    if (nexus === 'issued-permit') {
      rules.push(RULE_TITLE_IV_SHIELD);
    }
    if (isDoeLoanOnly) {
      rules.push(RULE_DOE_LOAN_EXEMPTION);
    }
    if (isExistingRow && (sector === 'transmission-interstate' || sector === 'transmission-reconductor')) {
      rules.push(RULE_EXISTING_ROW_TX);
    }
    rules.push(...profile.primaryRules);

    if (isLargeDataCenter) {
      badge = { label: '150-Day Cap · §2107 Rules Apply', tone: 'amber' };
      headline =
        '150-day litigation cap & remand-without-vacatur apply, while §2107 grid cost rules still govern.';
      nepaPathway =
        nexus === 'issued-permit'
          ? 'Litigation Defense (Title IV + Remand-Without-Vacatur) · §2107 Active'
          : isDoeLoanOnly
            ? 'DOE Loan NEPA Exemption + 150-Day Cap · §2107 Active'
            : '150-Day Appellate Review + Remand-Without-Vacatur · §2107 Active';
    } else if (nexus === 'issued-permit') {
      badge = { label: 'Title IV + Remand Shield', tone: 'blue' };
      headline =
        'Issued permit shielded by Title IV §1401, 150-day claim cutoff, and remand-without-vacatur.';
      nepaPathway = 'Permit Already Issued (Title IV Shield + 180-Day Remand Fix)';
    } else {
      badge = { label: '150-Day Litigation Cap', tone: 'blue' };
      headline =
        '150-day appellate claim limit and remand-without-vacatur (180-day fix) curb litigation shutdowns.';
      nepaPathway = isDoeLoanOnly
        ? 'Statutory NEPA Exemption (DOE Loan) + 150-Day Appellate Cap'
        : '150-Day Appellate Cap & Remand-Without-Vacatur (180-Day Fix)';
    }

    timelineComparison = {
      beforeLabel: '24–48 mos (district + appellate vacatur)',
      afterLabel: '6–12 mos (150-day cap · 180-day remand fix)',
      beforeMonths: 36,
      afterMonths: 9,
      note: isLargeDataCenter
        ? 'Title I narrows judicial challenges to commenters filing within 150 days and defaults to remand-without-vacatur, while dedicated computational load sites remain subject to FERC §2107 cost-allocation rules and FPA §229.'
        : 'Title I restricts standing to prior commenters within 150 days in appellate courts and defaults to remand-without-vacatur (180-day agency cure) so procedural defects do not halt construction.',
    };
  }
  // 2. Issued Permit / Permitted Stage (Title IV durability shield)
  else if (isIssuedOrPermitted) {
    rules.push(RULE_TITLE_IV_SHIELD, RULE_REMAND_NO_VACATUR, RULE_LITIGATION_CAP);
    if (isDoeLoanOnly) {
      rules.push(RULE_DOE_LOAN_EXEMPTION);
    }
    rules.push(...profile.primaryRules);

    if (isLargeDataCenter) {
      badge = { label: 'Title IV Protected · §2107 Rules', tone: 'amber' };
      headline =
        'Issued federal authorizations gain Title IV §1401 durability, while new computational load interconnections face §2107 pricing rules.';
      nepaPathway = 'Permit Already Issued (Title IV Shield) · §2107 Grid Rules Active';
      timelineComparison = {
        beforeLabel: '24–48 mos (revocation risk & tariff fights)',
        afterLabel: '12–24 mos (Title IV durability + §2107 compliance)',
        beforeMonths: 36,
        afterMonths: 18,
        note: 'Title IV §1401 bars arbitrary revocation of validly issued federal permits, while §2107(b) (FPA §229) prospectively applies retail no-subsidy and financial-assurance rules to computational load sites interconnecting on or after Dec 3, 2026 (state-approved pre-enactment arrangements remain in effect).',
      };
    } else {
      badge = { label: 'Permit Protected (Title IV)', tone: 'blue' };
      headline =
        'Title IV §1401 locks in valid federal permits and bars arbitrary federal revocation during buildout.';
      nepaPathway = 'Permit Already Issued (Title IV §1401 Shield)';
      timelineComparison = {
        beforeLabel: '24–48 mos (revocation & vacatur exposure)',
        afterLabel: '≤6 mos (150-day window · no arbitrary revocation)',
        beforeMonths: 36,
        afterMonths: 6,
        note: 'Title IV §1401 prohibits federal agencies from arbitrarily revoking or suspending validly issued authorizations absent fraud, court order, or clear safety hazards, while Title I caps challenges at 150 days.',
      };
    }
  }
  // 3. DOE Loan / Guarantee Only Nexus (Title I Statutory NEPA Exemption)
  else if (isDoeLoanOnly) {
    rules.push(RULE_DOE_LOAN_EXEMPTION, ...profile.primaryRules);

    if (isLargeDataCenter) {
      badge = { label: 'NEPA Exempt · §2107 Cost Rules', tone: 'amber' };
      headline =
        'DOE loan alone is NEPA-exempt (Title I), while dedicated computational load interconnections remain subject to §2107 pricing rules.';
      nepaPathway = 'Statutory NEPA Exemption (DOE Loan Only) · §2107 Pricing Applies';
      timelineComparison = {
        beforeLabel: '48–60 mos (DOE NEPA + queue & tariff uncertainty)',
        afterLabel: '24–30 mos (no DOE NEPA · FERC §2107 compliance)',
        beforeMonths: 54,
        afterMonths: 27,
        note: 'Title I removes federal NEPA triggered solely by a DOE loan or guarantee, while dedicated computational load sites interconnecting on/after Dec 3, 2026 remain subject to FERC §2107 transmission pricing (rule pending) and FPA §229 retail financial assurances.',
      };
    } else if (sector === 'nuclear') {
      badge = { label: 'DOE Loan NEPA Exempt + §1501', tone: 'teal' };
      headline =
        'DOE financing is NEPA-exempt under Title I; NRC reactor licensing still skips uncontested hearings (§1501).';
      nepaPathway = 'Statutory NEPA Exemption for DOE Loan (NRC Licensing Still Applies)';
      timelineComparison = {
        beforeLabel: '48–66 mos (duplicate DOE NEPA + NRC hearings)',
        afterLabel: '18–24 mos (no DOE NEPA · no uncontested NRC hearing)',
        beforeMonths: 57,
        afterMonths: 21,
        note: 'A DOE loan or guarantee alone no longer triggers a separate NEPA review under Title I, while commercial nuclear reactor construction/operating licenses remain subject to NRC safety review without mandatory uncontested hearings (§1501).',
      };
    } else {
      badge = { label: 'Statutory NEPA Exemption', tone: 'teal' };
      headline =
        'Private project with DOE loan/guarantee as its sole federal nexus is statutorily exempt from NEPA.';
      nepaPathway = 'Statutory NEPA Exemption (Title I — DOE Loan / Guarantee Only)';
      timelineComparison = {
        beforeLabel: '18–36 mos (DOE loan-triggered EA/EIS)',
        afterLabel: '3–6 mos (exempt from federal NEPA)',
        beforeMonths: 27,
        afterMonths: 5,
        note: 'Division A Title I clarifies that a DOE loan or loan guarantee alone does not trigger NEPA for private projects. State, local, and non-federal permits still apply.',
      };
    }
  }
  // 4. Existing Right-of-Way Nexus
  else if (isExistingRow) {
    if (sector === 'transmission-interstate' || sector === 'transmission-reconductor') {
      rules.push(RULE_EXISTING_ROW_TX, ...profile.primaryRules);
      badge = { label: 'Statutory Exclusion (§2102)', tone: 'teal' };
      headline =
        'Upgrades and reconductoring inside existing transmission ROW receive immediate NEPA & NHPA exclusions (§2102).';
      nepaPathway = 'NEPA & NHPA Statutory Exclusion (Div. B §2102 Existing ROW)';
      timelineComparison = {
        beforeLabel: '24–36 mos (federal EA/EIS & NHPA §106)',
        afterLabel: '6–12 mos (immediate §2102 exclusion)',
        beforeMonths: 30,
        afterMonths: 9,
        note: 'Division B §2102 grants immediate statutory NEPA and NHPA exclusions for reconductoring and upgrading transmission lines within existing rights-of-way, paired with ESA §7 ROW alignment.',
      };
    } else if (sector === 'transit') {
      rules.push(...profile.primaryRules, RULE_EXISTING_ROW_ESA);
      badge = { label: 'Transit Exemption (§1102)', tone: 'teal' };
      headline =
        'Existing-corridor transit upgrades (≤20% capacity) qualify for §1102 NEPA exemption and §106 streamlining.';
      nepaPathway = 'Statutory NEPA Exemption (§1102 Transit Upgrade ≤20%)';
      timelineComparison = {
        beforeLabel: '30–48 mos (corridor EA/EIS & NHPA §106)',
        afterLabel: '6–12 mos (§1102 NEPA exemption + §2301)',
        beforeMonths: 36,
        afterMonths: 9,
        note: 'Division A §1102 exempts public transit and passenger rail upgrades in existing corridors expanding capacity by ≤20% from NEPA, while §2301 streamlines NHPA §106.',
      };
    } else if (isLargeDataCenter) {
      rules.push(...profile.primaryRules, RULE_EXISTING_ROW_ESA);
      badge = { label: 'New Cost Rules (§2107)', tone: 'amber' };
      headline =
        'Existing-ROW tie-ins ease federal land review, while dedicated computational loads still face §2107 grid cost rules.';
      nepaPathway = 'Streamlined ROW Tie-In · FERC §2107 & FPA §229 Cost Rules';
      timelineComparison = {
        beforeLabel: '48–60 mos (tie-in review & queue backlog)',
        afterLabel: '24–34 mos (faster ROW · FERC §2107 compliance)',
        beforeMonths: 54,
        afterMonths: 29,
        note: 'Using an existing right-of-way streamlines federal land/ESA tie-in reviews, but does not exempt dedicated computational load sites from FERC §2107 transmission pricing or FPA §229 retail financial assurances.',
      };
    } else {
      rules.push(RULE_EXISTING_ROW_ESA, ...profile.primaryRules);
      const reducedAfter = Math.max(8, Math.round(profile.baseAfterMonths * 0.72));
      badge =
        sector === 'data-center-small'
          ? { label: 'ROW Streamlined · Excluded from §2107', tone: 'teal' }
          : { label: 'Potential ROW acceleration', tone: 'teal' };
      headline = `Operating within an existing right-of-way pairs ESA §7 / NHPA §106 streamlining with ${profile.label} reforms.`;
      nepaPathway = 'Qualifying ROW / Categorical Exclusion or 1-Year EA Ceiling';
      timelineComparison = {
        beforeLabel: profile.baseBeforeLabel,
        afterLabel: `${Math.max(6, reducedAfter - 4)}–${reducedAfter + 4} mos (existing-ROW alignment)`,
        beforeMonths: profile.baseBeforeMonths,
        afterMonths: reducedAfter,
        note: `Staying inside an existing disturbed right-of-way unlocks Title III ESA §7 ROW alignment and Division B §2301 NHPA §106 streamlining on top of ${profile.label} timelines.`,
      };
    }
  }
  // 5. Standard Federal Permit / Land nexus (pre-nepa or active-review)
  else {
    rules.push(...profile.primaryRules);
    if (stage === 'active-review') {
      if (!isLargeDataCenter) {
        const remainingAfter = Math.max(9, Math.round(profile.baseAfterMonths * 0.8));
        timelineComparison = {
          ...timelineComparison,
          afterMonths: remainingAfter,
          afterLabel: `${Math.max(6, remainingAfter - 4)}–${remainingAfter + 4} mos remaining under statutory caps`,
          note: `${profile.baseNote} For reviews already underway, immediate Title I/II/III statutory ceilings and 150-day litigation limits apply going forward.`,
        };
      } else {
        timelineComparison = {
          ...timelineComparison,
          note: `${profile.baseNote} Projects interconnecting on or after Dec 3, 2026 are captured by §2107 pricing and reporting rules while FERC finalizes its March 3, 2027 NPRM.`,
        };
      }
    }
  }

  // Ensure every non-litigation federal-permit scenario still surfaces the 150-day cap when room permits
  if (!isLitigation && !isLargeDataCenter && rules.length < 4) {
    rules.push(RULE_LITIGATION_CAP);
  }

  const keyRules = dedupeRules(rules, 5);

  return {
    headline,
    badge,
    nepaPathway,
    timelineComparison,
    keyRules,
    statuteIds,
    relatedCategory: profile.relatedCategory,
    nextDeadline,
  };
}
