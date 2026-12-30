import fs from 'node:fs/promises';
import path from 'node:path';
import {
  PROJECTS_CATALOG,
  type CongressActionItem,
  type CourtCaseItem,
  type Fast41ProjectSync,
  type FederalAwardItem,
  type FederalFiling,
  type ProjectRecord,
  type SourceHealth,
  type StateElectricityMetric,
  type SyncStatus,
} from '../../shared/baajaCatalog.js';
import { fetchEiaStateRates } from './sources/eia.js';
import { fetchCourtListenerCases } from './sources/courtListener.js';
import { fetchCongressActions } from './sources/congress.js';
import { fetchFast41Projects } from './sources/fast41.js';
import { fetchUsaSpendingAwards } from './sources/usaSpending.js';

const CACHE_PATH = path.resolve(process.cwd(), 'server/data/sync-cache.json');
const FR_BASE = 'https://www.federalregister.gov/api/v1/documents.json';

interface RawFRDoc {
  document_number: string;
  title: string;
  type: string;
  publication_date: string;
  html_url: string;
  abstract?: string | null;
  agencies?: { name?: string; raw_name?: string }[];
}

export interface SyncCacheFile {
  lastSyncedAt: string | null;
  source: string;
  feed: FederalFiling[];
  projectFilings: Record<string, FederalFiling[]>;
  fast41ByProject?: Record<string, Fast41ProjectSync>;
  awardsByProject?: Record<string, FederalAwardItem[]>;
  stateRates?: Record<string, StateElectricityMetric>;
  eiaLatestPeriod?: string | null;
  courtCases?: CourtCaseItem[];
  projectCases?: Record<string, CourtCaseItem[]>;
  congressActions?: CongressActionItem[];
  sources?: SourceHealth;
}

const GENERIC_QUOTED_PHRASES = new Set([
  'environmental impact statement',
  'environmental impact statements',
  'record of decision',
  'notice of availability',
  'environmental assessment',
  'construction permit',
  'finding of no significant impact',
  'section 404',
  'nationwide permit',
]);

const GENERIC_PROJECT_TOKENS = new Set([
  'and', 'the', 'for', 'of', 'to', 'in', 'at', 'by', 'on', 'or', 'from', 'with',
  'project', 'projects', 'energy', 'power', 'clean', 'grid', 'transmission',
  'line', 'lines', 'wind', 'solar', 'offshore', 'onshore', 'geothermal',
  'lithium', 'copper', 'gold', 'nickel', 'cobalt', 'antimony', 'graphite',
  'mineral', 'minerals', 'critical', 'rare', 'earth', 'mine', 'mining',
  'nuclear', 'reactor', 'reactors', 'lng', 'gas', 'natural', 'pipeline',
  'expansion', 'expansions', 'phase', 'unit', 'units', 'station', 'center',
  'storage', 'hydro', 'pumped', 'corridor', 'campus', 'cluster', 'portfolio',
  'program', 'tunnel', 'reservoir', 'intertie', 'connector', 'system',
  'restart', 'commercial', 'deposit', 'district', 'resiliency', 'link',
  'rail', 'water', 'facility', 'plant', 'terminal', 'hub', 'express',
  'crossing', 'north', 'south', 'east', 'west', 'central', 'midatlantic',
  'southeast', 'southwest', 'northern', 'southern', 'western', 'eastern',
  'new', 'valley', 'creek', 'ridge', 'mountain', 'pass', 'river', 'island',
  'bay', 'lake', 'shores', 'atlantic', 'coastal', 'virginia', 'alaska',
  'nevada', 'arkansas', 'texas', 'ohio', 'louisiana', 'montana', 'california',
  'arizona', 'idaho', 'utah', 'wyoming', 'minnesota', 'michigan', 'tennessee',
  'pennsylvania', 'iowa', 'washington', 'oregon', 'georgia', 'alabama',
  'mississippi', 'carolina', 'york', 'jersey', 'smr', 'smrs', 'hvdc', 'ac',
  'kv', 'mw', 'gw', 'dle', 'egs', 'ai', 'ferc', 'nrc', 'blm', 'boem', 'usfs',
  'usace', 'doe', 'epa', 'dot', 'usbr', 'pjm', 'miso', 'ercot', 'fast', 'tva',
  'aep', 'pioneer', 'trains', 'base', 'load', 'federal', 'national', 'united',
  'states', 'state', 'american', 'america',
]);

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesBoundaryPhrase(haystack: string, phrase: string): boolean {
  const clean = phrase.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean) return false;
  const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(clean)}([^a-z0-9]|$)`, 'i');
  return re.test(haystack);
}

function extractDocketTokens(docketOrId?: string): string[] {
  if (!docketOrId) return [];
  const tokens = new Set<string>();
  for (const part of docketOrId.split(/[/,;]+/)) {
    const clean = part.trim().toLowerCase();
    if (!clean) continue;
    tokens.add(clean);
    const withoutSuffix = clean.replace(/-000$/, '');
    if (withoutSuffix && withoutSuffix !== clean) {
      tokens.add(withoutSuffix);
    }
  }
  return Array.from(tokens);
}

function extractSpecificQuotedPhrases(term?: string): string[] {
  if (!term) return [];
  const phrases: string[] = [];
  const regex = /"([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(term)) !== null) {
    const normalized = match[1].trim().toLowerCase().replace(/\s+/g, ' ');
    if (normalized.length >= 3 && !GENERIC_QUOTED_PHRASES.has(normalized)) {
      phrases.push(normalized);
    }
  }
  return phrases;
}

function extractDistinguishingTokens(
  project: Pick<ProjectRecord, 'name' | 'federalRegisterQuery'>,
  quotedPhrases: string[]
): string[] {
  const sources = [project.name, ...quotedPhrases];
  const tokens = new Set<string>();
  for (const src of sources) {
    const words = src
      .toLowerCase()
      .replace(/['’]/g, ' ')
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
    for (const w of words) {
      if (w.length < 3) continue;
      if (/^\d+$/.test(w)) continue;
      if (GENERIC_PROJECT_TOKENS.has(w)) continue;
      tokens.add(w);
    }
  }
  return Array.from(tokens);
}

/**
 * Filters Federal Register search results for a specific catalog project so generic
 * unrelated omnibus notices are rejected while genuine project-specific filings
 * (matching docket ID, quoted project phrase, or distinguishing project name tokens)
 * are preserved.
 */
export function filterRelevantProjectFilings(
  project: Pick<ProjectRecord, 'id' | 'name' | 'docketOrId' | 'federalRegisterQuery'>,
  filings: FederalFiling[]
): FederalFiling[] {
  if (filings.length === 0) return [];

  const dockets = extractDocketTokens(project.docketOrId);
  const quotedPhrases = extractSpecificQuotedPhrases(project.federalRegisterQuery?.term);
  const distinguishingTokens = extractDistinguishingTokens(project, quotedPhrases);

  if (
    dockets.length === 0 &&
    quotedPhrases.length === 0 &&
    distinguishingTokens.length === 0
  ) {
    return filings;
  }

  const strongMatches: FederalFiling[] = [];
  const tokenMatches: FederalFiling[] = [];

  for (const filing of filings) {
    const haystack = `${filing.title} ${filing.abstract ?? ''}`
      .toLowerCase()
      .replace(/['’]/g, ' ')
      .replace(/\s+/g, ' ');

    const hasDocket = dockets.some((d) => matchesBoundaryPhrase(haystack, d));
    const hasQuotedPhrase = quotedPhrases.some((p) =>
      matchesBoundaryPhrase(haystack, p)
    );
    const matchedTokenCount = distinguishingTokens.filter((t) =>
      matchesBoundaryPhrase(haystack, t)
    ).length;

    if (
      hasDocket ||
      hasQuotedPhrase ||
      (distinguishingTokens.length >= 2 && matchedTokenCount >= 2)
    ) {
      strongMatches.push(filing);
    } else if (matchedTokenCount >= 1) {
      tokenMatches.push(filing);
    }
  }

  return strongMatches.length > 0 ? strongMatches : tokenMatches;
}

const FIELDS = [
  'document_number',
  'title',
  'type',
  'publication_date',
  'html_url',
  'abstract',
  'agencies',
];

function toFiling(
  doc: RawFRDoc,
  matched?: { id: string; name: string }
): FederalFiling {
  const firstAgency =
    doc.agencies?.[0]?.name || doc.agencies?.[0]?.raw_name || 'Federal Agency';
  return {
    documentNumber: doc.document_number,
    title: doc.title,
    type: doc.type,
    publicationDate: doc.publication_date,
    agency: firstAgency,
    htmlUrl: doc.html_url,
    abstract: doc.abstract ?? null,
    matchedProjectId: matched?.id,
    matchedProjectName: matched?.name,
  };
}

async function queryFederalRegister(params: {
  term?: string;
  agencies?: string[];
  perPage?: number;
}): Promise<RawFRDoc[]> {
  const qs = new URLSearchParams();
  qs.set('per_page', String(params.perPage ?? 5));
  qs.set('order', 'newest');
  for (const field of FIELDS) {
    qs.append('fields[]', field);
  }
  if (params.term) {
    qs.set('conditions[term]', params.term);
  }
  if (params.agencies) {
    for (const slug of params.agencies) {
      qs.append('conditions[agencies][]', slug);
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${FR_BASE}?${qs.toString()}`, {
      headers: {
        'User-Agent': 'baaja-tracker/2.0 (+https://github.com/musashi12/baaja-tracker)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Federal Register HTTP ${res.status}`);
    }
    const json = (await res.json()) as { results?: RawFRDoc[] };
    return json.results ?? [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadSyncCache(): Promise<SyncCacheFile> {
  try {
    const raw = await fs.readFile(CACHE_PATH, 'utf8');
    return JSON.parse(raw) as SyncCacheFile;
  } catch {
    return {
      lastSyncedAt: null,
      source: 'Federal Register Official API (federalregister.gov)',
      feed: [],
      projectFilings: {},
    };
  }
}

export async function saveSyncCache(cache: SyncCacheFile): Promise<void> {
  await fs.mkdir(path.dirname(CACHE_PATH), { recursive: true });
  await fs.writeFile(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf8');
}

export async function runFederalRegisterSync(): Promise<{
  cache: SyncCacheFile;
  status: SyncStatus;
}> {
  const feedMap = new Map<string, FederalFiling>();
  const projectFilings: Record<string, FederalFiling[]> = {};

  // 1. Broad national regulatory feeds tied to BAAJA permitting agencies
  const nationalQueries: {
    term?: string;
    agencies?: string[];
    perPage: number;
  }[] = [
    {
      term: '"Bipartisan American Affordability" OR "119-155" OR "BAAJA" OR "FAST-41"',
      perPage: 10,
    },
    {
      agencies: ['federal-energy-regulatory-commission'],
      term: 'transmission OR interconnection OR hydropower OR LNG OR pipeline OR "ratepayer"',
      perPage: 12,
    },
    {
      agencies: [
        'land-management-bureau',
        'ocean-energy-management-bureau',
        'forest-service',
      ],
      term: '"Environmental Impact Statement" OR "Record of Decision" OR geothermal OR "offshore wind" OR "critical minerals"',
      perPage: 12,
    },
    {
      agencies: ['nuclear-regulatory-commission', 'energy-department'],
      term: '"Construction Permit" OR "Environmental Assessment" OR reactor OR transmission',
      perPage: 10,
    },
    {
      agencies: ['environmental-protection-agency'],
      term: '"Environmental Impact Statements; Notice of Availability"',
      perPage: 6,
    },
    {
      agencies: ['engineers-corps', 'council-on-environmental-quality'],
      term: '"Environmental Impact Statement" OR "Record of Decision" OR "Section 404" OR "NEPA" OR "Nationwide Permit"',
      perPage: 8,
    },
  ];

  const nationalResults = await Promise.allSettled(
    nationalQueries.map((q) => queryFederalRegister(q))
  );

  for (const r of nationalResults) {
    if (r.status === 'fulfilled') {
      for (const doc of r.value) {
        if (!feedMap.has(doc.document_number)) {
          feedMap.set(doc.document_number, toFiling(doc));
        }
      }
    }
  }

  // 2. Project-specific filings (batched politely, 5 at a time)
  const projectsWithQueries = PROJECTS_CATALOG.filter(
    (p) => p.federalRegisterQuery
  );
  const BATCH_SIZE = 5;

  for (let i = 0; i < projectsWithQueries.length; i += BATCH_SIZE) {
    const batch = projectsWithQueries.slice(i, i + BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map(async (project) => {
        const docs = await queryFederalRegister({
          term: project.federalRegisterQuery!.term,
          agencies: project.federalRegisterQuery!.agencySlug
            ? [project.federalRegisterQuery!.agencySlug]
            : undefined,
          perPage: 5,
        });
        return { project, docs };
      })
    );

    for (const item of settled) {
      if (item.status === 'fulfilled' && item.value.docs.length > 0) {
        const { project, docs } = item.value;
        const mapped = docs.map((d) =>
          toFiling(d, { id: project.id, name: project.name })
        );
        const relevant = filterRelevantProjectFilings(project, mapped).slice(0, 3);
        if (relevant.length === 0) continue;

        projectFilings[project.id] = relevant;

        // Also promote recent (2025+) project filings into the national live feed
        for (const f of relevant) {
          if (f.publicationDate >= '2025-01-01') {
            feedMap.set(f.documentNumber, f);
          }
        }
      }
    }
  }

  const sortedFeed = Array.from(feedMap.values())
    .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate))
    .slice(0, 60);

  // 3. Parallel live sync of unkeyed (FAST-41, USAspending) and keyed (EIA, CourtListener, Congress.gov) official sources
  const [fast41Res, usaSpendingRes, eiaRes, courtRes, congressRes] = await Promise.all([
    fetchFast41Projects(),
    fetchUsaSpendingAwards(),
    fetchEiaStateRates(),
    fetchCourtListenerCases(),
    fetchCongressActions(),
  ]);

  const sources: SourceHealth = {
    federalRegister: {
      configured: true,
      count: sortedFeed.length,
      matchedProjects: Object.keys(projectFilings).length,
    },
    fast41: {
      configured: fast41Res.configured,
      matchedProjects: fast41Res.matchedProjects,
      totalRecords: fast41Res.totalRecords,
      error: fast41Res.error,
    },
    usaSpending: {
      configured: usaSpendingRes.configured,
      matchedProjects: usaSpendingRes.matchedProjects,
      awardCount: usaSpendingRes.awardCount,
      error: usaSpendingRes.error,
    },
    eia: {
      configured: eiaRes.configured,
      stateCount: Object.keys(eiaRes.states).length,
      latestPeriod: eiaRes.latestPeriod,
      error: eiaRes.error,
    },
    courtListener: {
      configured: courtRes.configured,
      caseCount: courtRes.cases.length,
      error: courtRes.error,
    },
    congress: {
      configured: congressRes.configured,
      actionCount: congressRes.actions.length,
      error: congressRes.error,
    },
    llm: {
      configured: Boolean(process.env.OPENROUTER_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim()),
      provider: process.env.OPENROUTER_API_KEY?.trim()
        ? 'OpenRouter'
        : process.env.OPENAI_API_KEY?.trim()
        ? 'OpenAI'
        : null,
    },
  };

  const cache: SyncCacheFile = {
    lastSyncedAt: new Date().toISOString(),
    source: 'Federal Register + FAST-41 + USAspending + EIA + CourtListener + Congress.gov',
    feed: sortedFeed,
    projectFilings,
    fast41ByProject: fast41Res.byProject,
    awardsByProject: usaSpendingRes.byProject,
    stateRates: eiaRes.states,
    eiaLatestPeriod: eiaRes.latestPeriod,
    courtCases: courtRes.cases,
    projectCases: courtRes.projectCases,
    congressActions: congressRes.actions,
    sources,
  };

  try {
    await saveSyncCache(cache);
  } catch (err) {
    console.warn(
      `[sync] Could not persist cache to disk (continuing in-memory): ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  const status: SyncStatus = {
    lastSyncedAt: cache.lastSyncedAt,
    source: cache.source,
    feedCount: sortedFeed.length,
    matchedProjectsCount: Object.keys(projectFilings).length,
    isSyncing: false,
    lastError: null,
    sources,
  };

  return { cache, status };
}
