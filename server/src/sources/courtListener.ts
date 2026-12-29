import { PROJECTS_CATALOG } from '../../../shared/baajaCatalog.js';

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

export interface CourtListenerSyncResult {
  configured: boolean;
  lastSyncedAt: string | null;
  cases: CourtCaseItem[];
  projectCases: Record<string, CourtCaseItem[]>;
  error: string | null;
}

interface RawCLResult {
  cluster_id?: number;
  docket_id?: number;
  caseName?: string;
  court?: string;
  dateFiled?: string;
  docketNumber?: string;
  absolute_url?: string;
}

const LITIGATION_QUERIES: { projectId?: string; query: string }[] = [
  { projectId: 'empire-wind-1', query: '"Empire Wind"' },
  { projectId: 'resolution-copper', query: '"Resolution Copper"' },
  { projectId: 'stibnite-gold-antimony', query: '"Stibnite" "Perpetua"' },
  { projectId: 'rhyolite-ridge', query: '"Rhyolite Ridge" Ioneer' },
  { projectId: 'thacker-pass-lithium', query: '"Thacker Pass"' },
  { projectId: 'rio-grande-lng', query: '"Rio Grande LNG"' },
  { projectId: 'cp2-lng', query: '"CP2 LNG" OR "Venture Global CP2"' },
  { projectId: 'sunzia-transmission', query: '"SunZia"' },
  { projectId: 'newrange-northmet', query: '"PolyMet" OR "NorthMet"' },
  { query: '"Public Law 119-155" OR "Bipartisan American Affordability" OR "BAAJA" NEPA' },
];

/**
 * Fetches live federal court opinions & dockets from CourtListener REST API v4.
 * Requires free COURTLISTENER_API_KEY (token) from https://www.courtlistener.com/profile/
 */
export async function fetchCourtListenerCases(): Promise<CourtListenerSyncResult> {
  const token = process.env.COURTLISTENER_API_KEY?.trim();
  if (!token) {
    return {
      configured: false,
      lastSyncedAt: null,
      cases: [],
      projectCases: {},
      error: null,
    };
  }

  const projectMap = Object.fromEntries(PROJECTS_CATALOG.map((p) => [p.id, p.name]));
  const allMap = new Map<string, CourtCaseItem>();
  const projectCases: Record<string, CourtCaseItem[]> = {};

  const queryOne = async (item: { projectId?: string; query: string }) => {
    const qs = new URLSearchParams({
      q: item.query,
      type: 'o',
      order_by: 'dateFiled desc',
      page_size: '3',
    });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(
        `https://www.courtlistener.com/api/rest/v4/search/?${qs.toString()}`,
        {
          headers: {
            Authorization: `Token ${token}`,
            'User-Agent': 'baaja-tracker/2.0',
            Accept: 'application/json',
          },
          signal: controller.signal,
        }
      );
      if (!res.ok) throw new Error(`CourtListener HTTP ${res.status}`);
      const json = (await res.json()) as { results?: RawCLResult[] };
      return { item, results: json.results ?? [] };
    } finally {
      clearTimeout(timeout);
    }
  };

  try {
    const settled = await Promise.allSettled(LITIGATION_QUERIES.map(queryOne));
    let anySucceeded = false;
    let firstErr: string | null = null;

    for (const r of settled) {
      if (r.status === 'rejected') {
        firstErr ??= r.reason instanceof Error ? r.reason.message : String(r.reason);
        continue;
      }
      anySucceeded = true;
      const { item, results } = r.value;
      const mapped: CourtCaseItem[] = results
        .filter((x) => x.caseName && x.absolute_url)
        .map((x) => {
          const id = String(x.cluster_id ?? x.docket_id ?? `${x.caseName}-${x.dateFiled}`);
          const url = x.absolute_url!.startsWith('http')
            ? x.absolute_url!
            : `https://www.courtlistener.com${x.absolute_url}`;
          return {
            id,
            caseName: x.caseName!,
            court: x.court || 'Federal Court',
            dateFiled: x.dateFiled || '',
            docketNumber: x.docketNumber || '',
            absoluteUrl: url,
            matchedProjectId: item.projectId,
            matchedProjectName: item.projectId ? projectMap[item.projectId] : undefined,
          };
        });

      if (item.projectId && mapped.length > 0) {
        projectCases[item.projectId] = mapped;
      }
      for (const c of mapped) {
        if (!allMap.has(c.id)) {
          allMap.set(c.id, c);
        }
      }
    }

    if (!anySucceeded && firstErr) {
      throw new Error(firstErr);
    }

    const sorted = Array.from(allMap.values())
      .sort((a, b) => b.dateFiled.localeCompare(a.dateFiled))
      .slice(0, 30);

    return {
      configured: true,
      lastSyncedAt: new Date().toISOString(),
      cases: sorted,
      projectCases,
      error: null,
    };
  } catch (err) {
    return {
      configured: true,
      lastSyncedAt: null,
      cases: [],
      projectCases: {},
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
