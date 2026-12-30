export interface StateElectricityMetric {
  stateCode: string;
  period: string; // e.g. "2026-09"
  residentialCentsKwh: number | null;
  industrialCentsKwh: number | null;
  allSectorCentsKwh: number | null;
}

export interface EiaSyncResult {
  configured: boolean;
  lastSyncedAt: string | null;
  latestPeriod: string | null;
  states: Record<string, StateElectricityMetric>;
  error: string | null;
}

interface RawEiaRow {
  period?: string;
  stateid?: string;
  sectorid?: string;
  price?: number | string | null;
}

/**
 * Fetches latest state-level retail electricity prices (cents/kWh) from the official
 * U.S. Energy Information Administration (EIA) Open Data API v2.
 * Requires free EIA_API_KEY from https://www.eia.gov/opendata/register.php
 */
export async function fetchEiaStateRates(): Promise<EiaSyncResult> {
  const apiKey = process.env.EIA_API_KEY?.trim();
  if (!apiKey) {
    return {
      configured: false,
      lastSyncedAt: null,
      latestPeriod: null,
      states: {},
      error: null,
    };
  }

  const now = new Date();
  const startDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 10, 1)
  );
  const startPeriod = `${startDate.getUTCFullYear()}-${String(
    startDate.getUTCMonth() + 1
  ).padStart(2, '0')}`;

  const qs = new URLSearchParams();
  qs.set('api_key', apiKey);
  qs.set('frequency', 'monthly');
  qs.set('start', startPeriod);
  qs.append('data[0]', 'price');
  qs.append('facets[sectorid][]', 'RES');
  qs.append('facets[sectorid][]', 'IND');
  qs.append('facets[sectorid][]', 'ALL');
  qs.append('sort[0][column]', 'period');
  qs.append('sort[0][direction]', 'desc');
  qs.set('length', '250');

  const url = `https://api.eia.gov/v2/electricity/retail-sales/data/?${qs.toString()}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 28_000);

  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent':
          'Mozilla/5.0 (compatible; BAAJA-Tracker/2.0; +https://baaja-tracker-web.onrender.com)',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(
        `EIA API HTTP ${res.status}${detail ? `: ${detail.slice(0, 120)}` : ''}`
      );
    }

    const json = (await res.json()) as {
      response?: { data?: RawEiaRow[] };
    };
    const rows = json.response?.data ?? [];
    const states: Record<string, StateElectricityMetric> = {};
    let latestPeriod: string | null = null;

    for (const row of rows) {
      const code = row.stateid?.trim().toUpperCase();
      const period = row.period?.trim();
      const sector = row.sectorid?.trim().toUpperCase();
      const price =
        row.price !== null && row.price !== undefined && row.price !== ''
          ? Number(row.price)
          : null;

      if (!code || code.length !== 2 || !period || price === null || Number.isNaN(price)) {
        continue;
      }

      if (!latestPeriod || period > latestPeriod) {
        latestPeriod = period;
      }

      const existing = states[code];
      if (!existing) {
        states[code] = {
          stateCode: code,
          period,
          residentialCentsKwh: sector === 'RES' ? price : null,
          industrialCentsKwh: sector === 'IND' ? price : null,
          allSectorCentsKwh: sector === 'ALL' ? price : null,
        };
      } else if (existing.period === period) {
        if (sector === 'RES' && existing.residentialCentsKwh === null) {
          existing.residentialCentsKwh = price;
        }
        if (sector === 'IND' && existing.industrialCentsKwh === null) {
          existing.industrialCentsKwh = price;
        }
        if (sector === 'ALL' && existing.allSectorCentsKwh === null) {
          existing.allSectorCentsKwh = price;
        }
      }
    }

    return {
      configured: true,
      lastSyncedAt: new Date().toISOString(),
      latestPeriod,
      states,
      error: null,
    };
  } catch (err) {
    return {
      configured: true,
      lastSyncedAt: null,
      latestPeriod: null,
      states: {},
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timeout);
  }
}
