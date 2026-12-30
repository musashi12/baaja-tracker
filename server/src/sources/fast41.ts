import {
  PROJECTS_CATALOG,
  type Fast41MilestoneItem,
  type Fast41ProjectSync,
  type ProjectRecord,
} from '../../../shared/baajaCatalog.js';

export interface RawFast41Row {
  project_id?: string | number | null;
  project_title?: string | null;
  project_field_project_status?: string | null;
  project_field_project_lead_agency?: string | null;
  project_category?: string | null;
  project_url?: { url?: string | null } | string | null;
  action_milestone_name?: string | null;
  action_milestone_completion_target?: string | null;
  action_milestone_completion_actual?: string | null;
  action_milestone_complete?: boolean | string | null;
  action_milestone_na?: boolean | string | null;
  action_status?: string | null;
}

export interface Fast41SyncResult {
  configured: boolean;
  lastSyncedAt: string | null;
  totalRecords: number;
  matchedProjects: number;
  byProject: Record<string, Fast41ProjectSync>;
  error: string | null;
}

const DEFAULT_DASHBOARD_URL = 'https://www.permits.performance.gov/';

const SELECT_FIELDS = [
  'project_id',
  'project_title',
  'project_field_project_status',
  'project_field_project_lead_agency',
  'project_category',
  'project_url',
  'action_milestone_name',
  'action_milestone_completion_target',
  'action_milestone_completion_actual',
  'action_milestone_na',
  'action_status',
].join(',');

/**
 * Primary Socrata dataset ("Permitting Dashboard Full Dataset" — mcm3-xbid) covers
 * FAST-41 Covered Projects, FAST-41 Transparency Projects, and DOT major projects
 * (e.g. Hudson Tunnel) with full milestone dates in a single filtered HTTP request.
 * Fallback dataset (pnz4-qn4r) covers all non-cancelled FAST-41 Covered Projects.
 */
const PRIMARY_FAST41_URL =
  `https://data.permits.performance.gov/resource/mcm3-xbid.json` +
  `?$select=${encodeURIComponent(SELECT_FIELDS)}` +
  `&$where=${encodeURIComponent(
    "(project_category in('FAST-41 Covered Projects','FAST-41 Transparency Projects') OR project_id='71696') AND project_field_project_status != 'Cancelled'"
  )}` +
  `&$limit=50000`;

const FALLBACK_FAST41_URL =
  `https://data.permits.performance.gov/resource/pnz4-qn4r.json` +
  `?$select=${encodeURIComponent(SELECT_FIELDS)}` +
  `&$limit=50000`;

/**
 * High-precision alias dictionary mapping BAAJA catalog project IDs to known
 * Permitting Dashboard titles or distinguishing title phrases.
 */
const FAST41_PROJECT_ALIASES: Record<string, string[]> = {
  'grain-belt-express': ['grain belt express'],
  'transwest-express': ['transwest express'],
  'greenlink-north': ['greenlink north'],
  'silver-rock-transmission': ['silver rock transmission'],
  'boardman-hemingway': ['boardman to hemingway'],
  'swip-north': ['southwest intertie project', 'swip north'],
  'sunzia-transmission': ['sunzia southwest transmission', 'sunzia'],
  'north-plains-connector': ['north plains connector'],
  'terrapower-natrium': ['terrapower natrium', 'kemmerer unit 1'],
  'palisades-nuclear': ['palisades nuclear', 'palisades restart'],
  'coastal-virginia-offshore': ['coastal virginia offshore wind'],
  'empire-wind-1': ['empire wind energy project', 'empire wind'],
  'southcoast-wind': ['southcoast wind'],
  'atlantic-shores-south': ['atlantic shores south'],
  'fervo-cape-station': ['cape station'],
  'hells-kitchen-geothermal': ['hell s kitchen', 'hells kitchen'],
  'larrea-solar': ['larrea solar project', 'larrea solar'],
  'royal-slope-solar': ['royal slope'],
  'thacker-pass-lithium': ['thacker pass'],
  'stibnite-gold-antimony': ['stibnite gold project', 'stibnite gold'],
  'resolution-copper': ['resolution copper project', 'resolution copper'],
  'rhyolite-ridge': ['rhyolite ridge'],
  'south32-hermosa': ['south32 hermosa', 'hermosa critical minerals'],
  'newrange-northmet': ['northmet project', 'northmet'],
  'kings-mountain-lithium': ['kings mountain lithium'],
  'smackover-lithium-ar': ['south west arkansas project', 'smackover lithium'],
  'bear-lodge-rare-earth': ['bear lodge rare earth', 'bear lodge'],
  'kilbourne-graphite': ['kilbourne graphite'],
  'ambler-arctic-ak': ['arctic project', 'ambler mining district', 'ambler road'],
  'graphite-creek-ak': ['graphite creek'],
  'alaska-lng': ['alaska lng'],
  'southeast-gas-expansions': ['south system expansion 4'],
  'gateway-hudson-tunnel': ['hudson tunnel project'],
  'sites-reservoir': ['sites reservoir'],
};

function normalizeTitle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stripParenthetical(raw: string): string {
  return raw.replace(/\([^)]*\)/g, ' ').trim();
}

function hasWholePhrase(haystack: string, phrase: string): boolean {
  if (!haystack || !phrase) return false;
  return ` ${haystack} `.includes(` ${phrase} `);
}

function normalizeIsoDate(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  return match ? match[1] : null;
}

function normalizeDashboardUrl(
  raw?: { url?: string | null } | string | null
): string {
  const candidate =
    typeof raw === 'string'
      ? raw.trim()
      : raw && typeof raw === 'object' && typeof raw.url === 'string'
      ? raw.url.trim()
      : '';
  if (candidate && /^https?:\/\//i.test(candidate)) {
    return candidate;
  }
  return DEFAULT_DASHBOARD_URL;
}

function isTruthyFlag(val?: boolean | string | null): boolean {
  return val === true || val === 'true';
}

function cleanMilestoneName(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

interface AggregatedFast41Group {
  projectId: string;
  title: string;
  normalizedTitle: string;
  status: string;
  leadAgency: string;
  category: string;
  dashboardUrl: string;
  completedMilestones: number;
  totalMilestones: number;
  nextMilestone: Fast41MilestoneItem | null;
  latestActualMilestone: Fast41MilestoneItem | null;
}

function aggregateFast41Groups(rows: RawFast41Row[]): AggregatedFast41Group[] {
  const grouped = new Map<string, RawFast41Row[]>();

  for (const row of rows) {
    const rawTitle = row.project_title?.trim();
    if (!rawTitle) continue;
    const status = row.project_field_project_status?.trim() || '';
    if (status.toLowerCase() === 'cancelled') continue;

    const pid =
      row.project_id !== undefined && row.project_id !== null && String(row.project_id).trim() !== ''
        ? String(row.project_id).trim()
        : normalizeTitle(rawTitle);

    const bucket = grouped.get(pid);
    if (bucket) {
      bucket.push(row);
    } else {
      grouped.set(pid, [row]);
    }
  }

  const groups: AggregatedFast41Group[] = [];

  for (const [projectId, projectRows] of grouped.entries()) {
    const first = projectRows[0];
    const title = first.project_title?.trim() || '';
    const status = first.project_field_project_status?.trim() || 'In Progress';
    const leadAgency =
      first.project_field_project_lead_agency?.trim() || 'Federal Agency';
    const category = first.project_category?.trim() || '';

    let dashboardUrl = DEFAULT_DASHBOARD_URL;
    for (const r of projectRows) {
      const normalized = normalizeDashboardUrl(r.project_url);
      if (normalized !== DEFAULT_DASHBOARD_URL) {
        dashboardUrl = normalized;
        break;
      }
    }

    let totalMilestones = 0;
    let completedMilestones = 0;
    let nextMilestone: Fast41MilestoneItem | null = null;
    let latestActualMilestone: Fast41MilestoneItem | null = null;

    const projectIsComplete = status.toLowerCase() === 'complete';

    for (const r of projectRows) {
      if (isTruthyFlag(r.action_milestone_na)) continue;
      const actionStatus = r.action_status?.trim().toLowerCase() || '';
      if (actionStatus === 'cancelled') continue;
      const name = cleanMilestoneName(r.action_milestone_name);
      if (!name) continue;

      totalMilestones += 1;

      const targetDate = normalizeIsoDate(r.action_milestone_completion_target);
      const actualDate = normalizeIsoDate(r.action_milestone_completion_actual);
      const isComplete = Boolean(actualDate) || isTruthyFlag(r.action_milestone_complete);

      if (isComplete) {
        completedMilestones += 1;
      }

      if (actualDate) {
        if (
          !latestActualMilestone ||
          (latestActualMilestone.actualDate && actualDate > latestActualMilestone.actualDate)
        ) {
          latestActualMilestone = { name, targetDate, actualDate };
        }
      } else if (!isComplete && !projectIsComplete && actionStatus !== 'complete' && targetDate) {
        if (
          !nextMilestone ||
          (nextMilestone.targetDate && targetDate < nextMilestone.targetDate)
        ) {
          nextMilestone = { name, targetDate, actualDate: null };
        }
      }
    }

    groups.push({
      projectId,
      title,
      normalizedTitle: normalizeTitle(title),
      status,
      leadAgency,
      category,
      dashboardUrl,
      completedMilestones,
      totalMilestones,
      nextMilestone,
      latestActualMilestone,
    });
  }

  return groups;
}

function scoreCatalogMatch(
  project: Pick<ProjectRecord, 'id' | 'name'>,
  group: AggregatedFast41Group
): number {
  const gt = group.normalizedTitle;
  if (!gt) return 0;

  const aliases = FAST41_PROJECT_ALIASES[project.id] ?? [];
  for (const rawAlias of aliases) {
    const alias = normalizeTitle(rawAlias);
    if (!alias) continue;
    if (gt === alias) return 100;
    if (hasWholePhrase(gt, alias)) return 90;
  }

  const normalizedName = normalizeTitle(project.name);
  const strippedName = normalizeTitle(stripParenthetical(project.name));

  if (normalizedName && gt === normalizedName) return 95;
  if (strippedName && gt === strippedName) return 92;

  // Guard against overly short generic fallback matches
  if (
    strippedName &&
    (strippedName.includes(' ') || strippedName.length >= 10) &&
    hasWholePhrase(gt, strippedName)
  ) {
    return 80;
  }

  if (
    gt &&
    (gt.includes(' ') || gt.length >= 10) &&
    strippedName &&
    hasWholePhrase(strippedName, gt)
  ) {
    return 75;
  }

  return 0;
}

/**
 * Pure helper matching FAST-41 Permitting Dashboard rows to BAAJA catalog projects
 * and aggregating milestone progress deterministically.
 */
export function matchFast41RowsToCatalog(
  rows: RawFast41Row[],
  projects: readonly Pick<ProjectRecord, 'id' | 'name'>[] = PROJECTS_CATALOG
): Record<string, Fast41ProjectSync> {
  const groups = aggregateFast41Groups(rows);
  const matched: Record<string, Fast41ProjectSync> = {};

  for (const project of projects) {
    let bestGroup: AggregatedFast41Group | null = null;
    let bestScore = 0;

    for (const group of groups) {
      const score = scoreCatalogMatch(project, group);
      if (score === 0) continue;

      const isBetter =
        score > bestScore ||
        (score === bestScore &&
          bestGroup !== null &&
          (group.totalMilestones > bestGroup.totalMilestones ||
            (group.totalMilestones === bestGroup.totalMilestones &&
              group.category === 'FAST-41 Covered Projects' &&
              bestGroup.category !== 'FAST-41 Covered Projects')));

      if (isBetter) {
        bestScore = score;
        bestGroup = group;
      }
    }

    if (bestGroup) {
      matched[project.id] = {
        projectId: bestGroup.projectId,
        title: bestGroup.title,
        status: bestGroup.status,
        leadAgency: bestGroup.leadAgency,
        dashboardUrl: bestGroup.dashboardUrl,
        completedMilestones: bestGroup.completedMilestones,
        totalMilestones: bestGroup.totalMilestones,
        nextMilestone: bestGroup.nextMilestone,
        latestActualMilestone: bestGroup.latestActualMilestone,
      };
    }
  }

  return matched;
}

async function fetchSocrataRows(url: string): Promise<RawFast41Row[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18_000);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'baaja-tracker/2.0 (+https://github.com/musashi12/baaja-tracker)',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`FAST-41 Socrata HTTP ${res.status}`);
    }
    const json = (await res.json()) as unknown;
    if (!Array.isArray(json)) {
      throw new Error('Unexpected FAST-41 Socrata payload');
    }
    return json as RawFast41Row[];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetches live FAST-41 Permitting Dashboard project & milestone data from
 * data.permits.performance.gov (Socrata JSON API — zero API keys required).
 */
export async function fetchFast41Projects(): Promise<Fast41SyncResult> {
  try {
    let rows: RawFast41Row[];
    try {
      rows = await fetchSocrataRows(PRIMARY_FAST41_URL);
    } catch {
      rows = await fetchSocrataRows(FALLBACK_FAST41_URL);
    }

    const byProject = matchFast41RowsToCatalog(rows, PROJECTS_CATALOG);
    return {
      configured: true,
      lastSyncedAt: new Date().toISOString(),
      totalRecords: rows.length,
      matchedProjects: Object.keys(byProject).length,
      byProject,
      error: null,
    };
  } catch (err) {
    return {
      configured: true,
      lastSyncedAt: null,
      totalRecords: 0,
      matchedProjects: 0,
      byProject: {},
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
