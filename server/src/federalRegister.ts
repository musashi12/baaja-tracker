import fs from 'node:fs/promises';
import path from 'node:path';
import {
  PROJECTS_CATALOG,
  type CongressActionItem,
  type CourtCaseItem,
  type FederalFiling,
  type SourceHealth,
  type StateElectricityMetric,
  type SyncStatus,
} from '../../shared/baajaCatalog.js';
import { fetchEiaStateRates } from './sources/eia.js';
import { fetchCourtListenerCases } from './sources/courtListener.js';
import { fetchCongressActions } from './sources/congress.js';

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
  stateRates?: Record<string, StateElectricityMetric>;
  eiaLatestPeriod?: string | null;
  courtCases?: CourtCaseItem[];
  projectCases?: Record<string, CourtCaseItem[]>;
  congressActions?: CongressActionItem[];
  sources?: SourceHealth;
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
          perPage: 3,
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
        projectFilings[project.id] = mapped;

        // Also promote recent (2025+) project filings into the national live feed
        for (const f of mapped) {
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

  // 3. Parallel live sync of optional official keyed sources (EIA, CourtListener, Congress.gov)
  const [eiaRes, courtRes, congressRes] = await Promise.all([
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
    source: 'Federal Register + EIA + CourtListener + Congress.gov',
    feed: sortedFeed,
    projectFilings,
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
