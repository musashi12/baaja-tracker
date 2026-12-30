import type { FederalAwardItem } from '../../../shared/baajaCatalog.js';

export interface RawUsaSpendingRow {
  'Award ID'?: string | null;
  'Recipient Name'?: string | null;
  'Award Amount'?: number | string | null;
  'Loan Value'?: number | string | null;
  'Awarding Agency'?: string | null;
  'Start Date'?: string | null;
  'Issued Date'?: string | null;
  Description?: string | null;
  generated_internal_id?: string | null;
}

export interface UsaSpendingSyncResult {
  configured: boolean;
  lastSyncedAt: string | null;
  matchedProjects: number;
  awardCount: number;
  byProject: Record<string, FederalAwardItem[]>;
  error: string | null;
}

type AwardKind = 'grants' | 'loans';

interface UsaSpendingTarget {
  projectId: string;
  kind: AwardKind;
  recipientSearchText?: string[];
  keywords?: string[];
  requiredTerms: string[];
}

const USASPENDING_URL =
  'https://api.usaspending.gov/api/v2/search/spending_by_award/';

const GRANT_CODES = ['02', '03', '04', '05'];
const LOAN_CODES = ['07', '08'];

const GRANT_FIELDS = [
  'Award ID',
  'Recipient Name',
  'Award Amount',
  'Awarding Agency',
  'Start Date',
  'Description',
  'generated_internal_id',
];

const LOAN_FIELDS = [
  'Award ID',
  'Recipient Name',
  'Loan Value',
  'Awarding Agency',
  'Issued Date',
  'Description',
  'generated_internal_id',
];

/**
 * Targeted, high-signal project/sponsor queries with federal DOE/DOT/DOD/DOI
 * grant or LPO loan exposure. Strict `requiredTerms` ensure unrelated recipients
 * are rejected during normalization.
 */
const USASPENDING_TARGETS: UsaSpendingTarget[] = [
  {
    projectId: 'grain-belt-express',
    kind: 'loans',
    keywords: ['Grain Belt Express'],
    requiredTerms: ['grain belt express'],
  },
  {
    projectId: 'north-plains-connector',
    kind: 'grants',
    keywords: ['North Plains Connector'],
    requiredTerms: ['north plains connector'],
  },
  {
    projectId: 'terrapower-natrium',
    kind: 'grants',
    recipientSearchText: ['TERRAPOWER'],
    requiredTerms: ['terrapower'],
  },
  {
    projectId: 'palisades-nuclear',
    kind: 'loans',
    recipientSearchText: ['HOLTEC PALISADES'],
    requiredTerms: ['holtec palisades'],
  },
  {
    projectId: 'palisades-nuclear',
    kind: 'grants',
    recipientSearchText: ['HOLTEC GOVERNMENT SERVICES'],
    requiredTerms: ['holtec'],
  },
  {
    projectId: 'crane-clean-energy-tmi',
    kind: 'grants',
    recipientSearchText: ['CONSTELLATION ENERGY GENERATION'],
    requiredTerms: ['constellation energy'],
  },
  {
    projectId: 'duane-arnold-restart',
    kind: 'loans',
    keywords: ['Duane Arnold'],
    requiredTerms: ['duane arnold'],
  },
  {
    projectId: 'fervo-cape-station',
    kind: 'grants',
    recipientSearchText: ['FERVO ENERGY'],
    requiredTerms: ['fervo energy'],
  },
  {
    projectId: 'hells-kitchen-geothermal',
    kind: 'grants',
    recipientSearchText: ['CONTROLLED THERMAL RESOURCES'],
    requiredTerms: ['controlled thermal resources'],
  },
  {
    projectId: 'thacker-pass-lithium',
    kind: 'loans',
    recipientSearchText: ['LITHIUM NEVADA'],
    requiredTerms: ['lithium nevada', 'thacker pass'],
  },
  {
    projectId: 'rhyolite-ridge',
    kind: 'loans',
    recipientSearchText: ['IONEER RHYOLITE RIDGE'],
    requiredTerms: ['ioneer rhyolite', 'ioneer'],
  },
  {
    projectId: 'south32-hermosa',
    kind: 'grants',
    recipientSearchText: ['SOUTH32 HERMOSA'],
    requiredTerms: ['south32 hermosa', 'south32'],
  },
  {
    projectId: 'kings-mountain-lithium',
    kind: 'grants',
    recipientSearchText: ['ALBEMARLE U.S.'],
    requiredTerms: ['albemarle'],
  },
  {
    projectId: 'stibnite-gold-antimony',
    kind: 'grants',
    recipientSearchText: ['PERPETUA RESOURCES'],
    requiredTerms: ['perpetua resources', 'stibnite'],
  },
  {
    projectId: 'smackover-lithium-ar',
    kind: 'grants',
    recipientSearchText: ['STANDARD LITHIUM', 'SMACKOVER LITHIUM'],
    requiredTerms: ['standard lithium', 'smackover lithium'],
  },
  {
    projectId: 'bear-lodge-rare-earth',
    kind: 'grants',
    recipientSearchText: ['RARE ELEMENT RESOURCES'],
    requiredTerms: ['rare element resources'],
  },
  {
    projectId: 'graphite-creek-ak',
    kind: 'grants',
    recipientSearchText: ['GRAPHITE ONE'],
    requiredTerms: ['graphite one'],
  },
  {
    projectId: 'gateway-hudson-tunnel',
    kind: 'grants',
    recipientSearchText: ['GATEWAY DEVELOPMENT COMMISSION'],
    requiredTerms: ['gateway development commission'],
  },
  {
    projectId: 'sites-reservoir',
    kind: 'grants',
    recipientSearchText: ['SITES PROJECT AUTHORITY'],
    requiredTerms: ['sites project authority'],
  },
];

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesTermWithBoundary(haystack: string, term: string): boolean {
  const cleanTerm = term.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleanTerm) return false;
  const pattern = new RegExp(
    `(^|[^a-z0-9])${escapeRegExp(cleanTerm)}([^a-z0-9]|$)`,
    'i'
  );
  return pattern.test(haystack);
}

function normalizeIsoDate(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw.trim());
  return match ? match[1] : null;
}

function cleanDescription(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= 240) return collapsed;
  return `${collapsed.slice(0, 237).trimEnd()}...`;
}

/**
 * Pure normalization & strict relevance filter for USAspending award rows.
 * Rejects unrelated recipients/descriptions and non-positive amounts,
 * deduplicates by award ID, sorts descending by amount, and caps to top `maxItems`.
 */
export function normalizeUsaSpendingAwards(
  rows: RawUsaSpendingRow[],
  requiredTerms: string[],
  maxItems = 3
): FederalAwardItem[] {
  const normalizedTerms = requiredTerms
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const byId = new Map<string, FederalAwardItem>();

  for (const row of rows) {
    const rawAmount =
      row['Award Amount'] !== undefined && row['Award Amount'] !== null && row['Award Amount'] !== ''
        ? row['Award Amount']
        : row['Loan Value'];
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const recipientName = (row['Recipient Name'] ?? '').trim();
    const description = cleanDescription(row.Description);
    const haystack = `${recipientName} ${description}`.toLowerCase().replace(/\s+/g, ' ');

    if (
      normalizedTerms.length > 0 &&
      !normalizedTerms.some((term) => matchesTermWithBoundary(haystack, term))
    ) {
      continue;
    }

    const internalId = (row.generated_internal_id ?? '').trim();
    const awardId = (row['Award ID'] ?? internalId).trim();
    if (!awardId) continue;

    const awardUrl = internalId
      ? `https://www.usaspending.gov/award/${encodeURIComponent(internalId)}`
      : 'https://www.usaspending.gov/search';

    const item: FederalAwardItem = {
      awardId,
      recipientName: recipientName || 'Federal Award Recipient',
      awardAmount: Math.round(amount),
      awardingAgency: (row['Awarding Agency'] ?? 'Federal Agency').trim() || 'Federal Agency',
      startDate: normalizeIsoDate(row['Start Date'] ?? row['Issued Date']),
      description,
      awardUrl,
    };

    const existing = byId.get(awardId);
    if (!existing || item.awardAmount > existing.awardAmount) {
      byId.set(awardId, item);
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => b.awardAmount - a.awardAmount)
    .slice(0, maxItems);
}

async function queryUsaSpendingTarget(
  target: UsaSpendingTarget
): Promise<RawUsaSpendingRow[]> {
  const isLoan = target.kind === 'loans';
  const filters: Record<string, unknown> = {
    award_type_codes: isLoan ? LOAN_CODES : GRANT_CODES,
  };
  if (target.recipientSearchText?.length) {
    filters.recipient_search_text = target.recipientSearchText;
  }
  if (target.keywords?.length) {
    filters.keywords = target.keywords;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(USASPENDING_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'baaja-tracker/2.0 (+https://github.com/musashi12/baaja-tracker)',
      },
      body: JSON.stringify({
        fields: isLoan ? LOAN_FIELDS : GRANT_FIELDS,
        filters,
        limit: 8,
        page: 1,
        sort: isLoan ? 'Loan Value' : 'Award Amount',
        order: 'desc',
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`USAspending HTTP ${res.status}`);
    }
    const json = (await res.json()) as { results?: RawUsaSpendingRow[] };
    return Array.isArray(json.results) ? json.results : [];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetches verified federal grants and loans from USAspending.gov API v2
 * (zero API keys required) in polite batches of 4 concurrent requests.
 */
export async function fetchUsaSpendingAwards(): Promise<UsaSpendingSyncResult> {
  const BATCH_SIZE = 4;
  const collected = new Map<string, FederalAwardItem[]>();
  let anySucceeded = false;
  let firstError: string | null = null;

  for (let i = 0; i < USASPENDING_TARGETS.length; i += BATCH_SIZE) {
    const batch = USASPENDING_TARGETS.slice(i, i + BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map(async (target) => {
        const rows = await queryUsaSpendingTarget(target);
        return {
          target,
          awards: normalizeUsaSpendingAwards(rows, target.requiredTerms, 3),
        };
      })
    );

    for (const outcome of settled) {
      if (outcome.status === 'rejected') {
        firstError ??=
          outcome.reason instanceof Error
            ? outcome.reason.message
            : String(outcome.reason);
        continue;
      }

      anySucceeded = true;
      const { target, awards } = outcome.value;
      if (awards.length === 0) continue;

      const existing = collected.get(target.projectId) ?? [];
      const mergedMap = new Map<string, FederalAwardItem>();
      for (const item of [...existing, ...awards]) {
        const prev = mergedMap.get(item.awardId);
        if (!prev || item.awardAmount > prev.awardAmount) {
          mergedMap.set(item.awardId, item);
        }
      }
      const merged = Array.from(mergedMap.values())
        .sort((a, b) => b.awardAmount - a.awardAmount)
        .slice(0, 3);
      collected.set(target.projectId, merged);
    }
  }

  if (!anySucceeded && firstError) {
    return {
      configured: true,
      lastSyncedAt: null,
      matchedProjects: 0,
      awardCount: 0,
      byProject: {},
      error: firstError,
    };
  }

  const byProject = Object.fromEntries(collected.entries());
  const awardCount = Object.values(byProject).reduce(
    (sum, items) => sum + items.length,
    0
  );

  return {
    configured: true,
    lastSyncedAt: new Date().toISOString(),
    matchedProjects: Object.keys(byProject).length,
    awardCount,
    byProject,
    error: null,
  };
}
