import { Router } from 'express';
import {
  CATEGORIES,
  IMPACT_META,
  LAW_METADATA,
  ROLLOUT_MILESTONES,
  STATUTES,
  type CategoryId,
  type EnrichedProject,
  type FederalFiling,
  type ImpactType,
  type SyncStatus,
} from '../../../shared/baajaCatalog.js';

export interface ExportsRouterDeps {
  getEnrichedProjects: () => EnrichedProject[];
  getFeed: () => FederalFiling[];
  getSyncStatus: () => SyncStatus;
}

export interface ProjectFilterParams {
  category?: string | null;
  state?: string | null;
  impact?: string | null;
}

export interface RssFilterParams {
  state?: string | null;
  project?: string | null;
  agency?: string | null;
  category?: string | null;
}

export interface StateCount {
  state: string;
  count: number;
}

export interface NextStatutoryDeadline {
  id: string;
  title: string;
  agency: string;
  section: string;
  date: string;
  dateLabel: string;
  daysUntil: number;
}

export interface StatsPayload {
  generatedAt: string;
  publicLaw: string;
  totalProjects: number;
  totalUniqueStates: number;
  byImpactType: Record<ImpactType, number>;
  byCategory: Record<CategoryId, number>;
  byState: StateCount[];
  byStatute: Record<string, number>;
  liveFilingCoverage: {
    matchedProjects: number;
    totalProjects: number;
    coveragePercent: number;
    totalMatchedFilings: number;
    feedCount: number;
    lastSyncedAt: string | null;
  };
  nextStatutoryDeadline: NextStatutoryDeadline | null;
  daysUntilNextDeadline: number | null;
}

export const CSV_COLUMNS = [
  'id',
  'name',
  'sponsor',
  'category',
  'subSector',
  'states',
  'scale',
  'leadAgency',
  'registryProgram',
  'impactType',
  'impactSummary',
  'statutes',
  'latestFilingDate',
  'latestFilingDoc',
  'latestFilingUrl',
  'sourceUrl',
] as const;

export function filterProjects(
  projects: EnrichedProject[],
  filters: ProjectFilterParams
): EnrichedProject[] {
  const category = filters.category?.trim().toLowerCase() || null;
  const state = filters.state?.trim().toUpperCase() || null;
  const impact = filters.impact?.trim().toLowerCase() || null;

  return projects.filter((project) => {
    if (category && category !== 'all' && project.category !== category) {
      return false;
    }
    if (state && state !== 'ALL' && !project.states.includes(state)) {
      return false;
    }
    if (impact && impact !== 'all' && project.impactType !== impact) {
      return false;
    }
    return true;
  });
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getLatestFiling(filings: FederalFiling[]): FederalFiling | undefined {
  if (!filings || filings.length === 0) {
    return undefined;
  }
  return [...filings].sort((a, b) =>
    b.publicationDate.localeCompare(a.publicationDate)
  )[0];
}

export function projectsToCsv(projects: EnrichedProject[]): string {
  const lines: string[] = [CSV_COLUMNS.join(',')];

  for (const project of projects) {
    const latest = getLatestFiling(project.liveFilings);
    const rowValues: string[] = [
      project.id,
      project.name,
      project.sponsor,
      project.category,
      project.subSector,
      project.states.join('; '),
      project.scale,
      project.leadAgency,
      project.registryProgram,
      project.impactType,
      project.impactSummary,
      project.statutes.join('; '),
      latest?.publicationDate ?? '',
      latest?.documentNumber ?? '',
      latest?.htmlUrl ?? '',
      project.sourceUrl,
    ];
    lines.push(rowValues.map(escapeCsvCell).join(','));
  }

  return lines.join('\r\n');
}

export function escapeXml(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  // Strip illegal XML 1.0 control characters before escaping entities
  return String(value)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRfc822Date(dateStr: string | null | undefined): string {
  if (!dateStr) {
    return new Date().toUTCString();
  }
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? `${dateStr}T12:00:00Z`
    : dateStr;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toUTCString();
  }
  return parsed.toUTCString();
}

export function filterRssFeed(
  feed: FederalFiling[],
  projects: EnrichedProject[],
  filters: RssFilterParams
): FederalFiling[] {
  const project = filters.project?.trim().toLowerCase() || null;
  const rawState = filters.state?.trim().toUpperCase() || null;
  const state = rawState && rawState !== 'ALL' ? rawState : null;
  const rawCategory = filters.category?.trim().toLowerCase() || null;
  const category = rawCategory && rawCategory !== 'all' ? rawCategory : null;
  const agency = filters.agency?.trim().toLowerCase() || null;

  if (!project && !state && !category && !agency) {
    return feed;
  }

  const projectById = new Map<string, EnrichedProject>();
  for (const p of projects) {
    projectById.set(p.id.toLowerCase(), p);
  }

  const byDoc = new Map<string, FederalFiling>();
  for (const filing of feed) {
    if (!byDoc.has(filing.documentNumber)) {
      byDoc.set(filing.documentNumber, filing);
    }
  }

  if (project || state || category) {
    for (const p of projects) {
      if (project && p.id.toLowerCase() !== project) {
        continue;
      }
      if (state && !p.states.some((s) => s.toUpperCase() === state)) {
        continue;
      }
      if (category && p.category.toLowerCase() !== category) {
        continue;
      }
      for (const liveFiling of p.liveFilings) {
        const existing = byDoc.get(liveFiling.documentNumber);
        if (!existing) {
          byDoc.set(liveFiling.documentNumber, {
            ...liveFiling,
            matchedProjectId: liveFiling.matchedProjectId ?? p.id,
            matchedProjectName: liveFiling.matchedProjectName ?? p.name,
          });
        } else if (!existing.matchedProjectId) {
          byDoc.set(liveFiling.documentNumber, {
            ...existing,
            matchedProjectId: liveFiling.matchedProjectId ?? p.id,
            matchedProjectName: liveFiling.matchedProjectName ?? p.name,
          });
        }
      }
    }
  }

  const filtered = Array.from(byDoc.values()).filter((filing) => {
    const matchedProjectId = filing.matchedProjectId?.toLowerCase() ?? null;
    const matchedProject = matchedProjectId
      ? projectById.get(matchedProjectId)
      : undefined;

    if (project && matchedProjectId !== project) {
      return false;
    }
    if (
      state &&
      (!matchedProject ||
        !matchedProject.states.some((s) => s.toUpperCase() === state))
    ) {
      return false;
    }
    if (
      category &&
      (!matchedProject || matchedProject.category.toLowerCase() !== category)
    ) {
      return false;
    }
    if (agency && !filing.agency.toLowerCase().includes(agency)) {
      return false;
    }
    return true;
  });

  return filtered.sort(
    (a, b) =>
      b.publicationDate.localeCompare(a.publicationDate) ||
      b.documentNumber.localeCompare(a.documentNumber)
  );
}

export function buildRssFeed(
  feed: FederalFiling[],
  syncStatus: SyncStatus,
  selfUrl = 'https://www.federalregister.gov/',
  channelSuffix?: string
): string {
  const lastBuildDate = toRfc822Date(syncStatus.lastSyncedAt);
  const normalizedSuffix = channelSuffix?.trim()
    ? channelSuffix.startsWith(' — ') || channelSuffix.startsWith(' - ')
      ? channelSuffix
      : ` — ${channelSuffix.trim()}`
    : '';
  const channelTitle = `${LAW_METADATA.shortName} Tracker — Live Federal Register Filings${normalizedSuffix}`;
  const channelDescription = `Live Federal Register permitting notices, NEPA reviews, and agency filings tracked under the ${LAW_METADATA.fullName} (${LAW_METADATA.publicLaw}).`;

  const itemsXml = feed
    .map((filing) => {
      const descriptionParts: string[] = [];
      if (filing.matchedProjectName) {
        descriptionParts.push(`Matched Project: ${filing.matchedProjectName}`);
      }
      descriptionParts.push(
        `Agency: ${filing.agency} | Document: ${filing.documentNumber} (${filing.type})`
      );
      if (filing.abstract) {
        descriptionParts.push(filing.abstract);
      }

      const description = descriptionParts.join(' — ');
      const lines = [
        '    <item>',
        `      <title>${escapeXml(filing.title)}</title>`,
        `      <link>${escapeXml(filing.htmlUrl)}</link>`,
        `      <guid isPermaLink="false">${escapeXml(filing.documentNumber)}</guid>`,
        `      <pubDate>${escapeXml(toRfc822Date(filing.publicationDate))}</pubDate>`,
        `      <category>${escapeXml(filing.agency)}</category>`,
        `      <category>${escapeXml(filing.type)}</category>`,
        `      <description>${escapeXml(description)}</description>`,
        '    </item>',
      ];
      return lines.join('\n');
    })
    .join('\n');

  const itemsBlock = itemsXml ? `\n${itemsXml}` : '';

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(channelTitle)}</title>`,
    '    <link>https://www.federalregister.gov/</link>',
    `    <atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />`,
    `    <description>${escapeXml(channelDescription)}</description>`,
    '    <language>en-us</language>',
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    '    <generator>BAAJA Tracker API</generator>' + itemsBlock,
    '  </channel>',
    '</rss>',
  ].join('\n');
}

function parseUtcDateMs(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return Date.UTC(year, (month || 1) - 1, day || 1);
}

export function computeStats(
  projects: EnrichedProject[],
  syncStatus: SyncStatus,
  now: Date = new Date()
): StatsPayload {
  const byImpactType = Object.keys(IMPACT_META).reduce(
    (acc, key) => {
      acc[key as ImpactType] = 0;
      return acc;
    },
    {} as Record<ImpactType, number>
  );

  const byCategory = CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat.id] = 0;
      return acc;
    },
    {} as Record<CategoryId, number>
  );

  const byStatute = Object.keys(STATUTES).reduce(
    (acc, key) => {
      acc[key] = 0;
      return acc;
    },
    {} as Record<string, number>
  );

  const stateCounts = new Map<string, number>();
  let matchedProjects = 0;
  let totalMatchedFilings = 0;

  for (const project of projects) {
    byImpactType[project.impactType] =
      (byImpactType[project.impactType] ?? 0) + 1;
    byCategory[project.category] = (byCategory[project.category] ?? 0) + 1;

    for (const state of project.states) {
      stateCounts.set(state, (stateCounts.get(state) ?? 0) + 1);
    }

    for (const statuteId of project.statutes) {
      byStatute[statuteId] = (byStatute[statuteId] ?? 0) + 1;
    }

    if (project.liveFilings.length > 0) {
      matchedProjects += 1;
      totalMatchedFilings += project.liveFilings.length;
    }
  }

  const byState: StateCount[] = Array.from(stateCounts.entries())
    .map(([state, count]) => ({ state, count }))
    .sort((a, b) => b.count - a.count || a.state.localeCompare(b.state));

  const totalProjects = projects.length;
  const coveragePercent =
    totalProjects > 0
      ? Math.round((matchedProjects / totalProjects) * 1000) / 10
      : 0;

  const todayUtcMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );

  const upcomingMilestones = ROLLOUT_MILESTONES.filter(
    (m) => m.status === 'upcoming' && parseUtcDateMs(m.date) >= todayUtcMs
  ).sort((a, b) => parseUtcDateMs(a.date) - parseUtcDateMs(b.date));

  const nextMilestone = upcomingMilestones[0] ?? null;
  const nextStatutoryDeadline: NextStatutoryDeadline | null = nextMilestone
    ? {
        id: nextMilestone.id,
        title: nextMilestone.title,
        agency: nextMilestone.agency,
        section: nextMilestone.section,
        date: nextMilestone.date,
        dateLabel: nextMilestone.dateLabel,
        daysUntil: Math.max(
          0,
          Math.round((parseUtcDateMs(nextMilestone.date) - todayUtcMs) / 86_400_000)
        ),
      }
    : null;

  return {
    generatedAt: now.toISOString(),
    publicLaw: LAW_METADATA.publicLaw,
    totalProjects,
    totalUniqueStates: byState.length,
    byImpactType,
    byCategory,
    byState,
    byStatute,
    liveFilingCoverage: {
      matchedProjects,
      totalProjects,
      coveragePercent,
      totalMatchedFilings,
      feedCount: syncStatus.feedCount,
      lastSyncedAt: syncStatus.lastSyncedAt,
    },
    nextStatutoryDeadline,
    daysUntilNextDeadline: nextStatutoryDeadline?.daysUntil ?? null,
  };
}

export function createExportsRouter(deps: ExportsRouterDeps): Router {
  const router = Router();

  router.get('/api/export/projects.csv', (req, res) => {
    const filtered = filterProjects(deps.getEnrichedProjects(), {
      category: typeof req.query.category === 'string' ? req.query.category : null,
      state: typeof req.query.state === 'string' ? req.query.state : null,
      impact: typeof req.query.impact === 'string' ? req.query.impact : null,
    });

    const csv = projectsToCsv(filtered);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="baaja-projects.csv"'
    );
    res.send(csv);
  });

  router.get('/api/export/projects.json', (req, res) => {
    const filtered = filterProjects(deps.getEnrichedProjects(), {
      category: typeof req.query.category === 'string' ? req.query.category : null,
      state: typeof req.query.state === 'string' ? req.query.state : null,
      impact: typeof req.query.impact === 'string' ? req.query.impact : null,
    });

    res.json({
      generatedAt: new Date().toISOString(),
      publicLaw: LAW_METADATA.publicLaw,
      count: filtered.length,
      projects: filtered,
    });
  });

  router.get('/api/feed.xml', (req, res) => {
    const projects = deps.getEnrichedProjects();
    const filters: RssFilterParams = {
      state: typeof req.query.state === 'string' ? req.query.state : null,
      project: typeof req.query.project === 'string' ? req.query.project : null,
      agency: typeof req.query.agency === 'string' ? req.query.agency : null,
      category: typeof req.query.category === 'string' ? req.query.category : null,
    };

    const filteredFeed = filterRssFeed(deps.getFeed(), projects, filters);

    const suffixParts: string[] = [];
    const projectParam = filters.project?.trim() || null;
    if (projectParam) {
      const matched = projects.find(
        (p) => p.id.toLowerCase() === projectParam.toLowerCase()
      );
      suffixParts.push(matched ? matched.name : projectParam);
    }

    const stateParam = filters.state?.trim().toUpperCase() || null;
    if (stateParam && stateParam !== 'ALL') {
      suffixParts.push(`${stateParam} Projects`);
    }

    const categoryParam = filters.category?.trim().toLowerCase() || null;
    if (categoryParam && categoryParam !== 'all') {
      const matchedCat = CATEGORIES.find((c) => c.id === categoryParam);
      suffixParts.push(matchedCat ? matchedCat.label : filters.category!.trim());
    }

    const agencyParam = filters.agency?.trim() || null;
    if (agencyParam) {
      suffixParts.push(agencyParam);
    }

    const channelSuffix =
      suffixParts.length > 0 ? ` — ${suffixParts.join(' · ')}` : undefined;

    const host = req.get('host');
    const selfUrl = host
      ? `${req.protocol}://${host}${req.originalUrl}`
      : 'https://www.federalregister.gov/';
    const xml = buildRssFeed(
      filteredFeed,
      deps.getSyncStatus(),
      selfUrl,
      channelSuffix
    );
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.send(xml);
  });

  router.get('/api/stats', (_req, res) => {
    const stats = computeStats(deps.getEnrichedProjects(), deps.getSyncStatus());
    res.json(stats);
  });

  return router;
}
