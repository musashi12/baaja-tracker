export interface CongressActionItem {
  actionDate: string;
  text: string;
  chamber?: string;
  sourceUrl: string;
}

export interface CongressSyncResult {
  configured: boolean;
  lastSyncedAt: string | null;
  billTitle: string | null;
  latestAction: CongressActionItem | null;
  actions: CongressActionItem[];
  error: string | null;
}

interface RawCongressAction {
  actionDate?: string;
  text?: string;
  sourceSystem?: { name?: string };
}

/**
 * Fetches official Public Law 119-155 / H.R. 2347 legislative actions from the
 * official Congress.gov API v3 (https://api.congress.gov/sign-up/).
 */
export async function fetchCongressActions(): Promise<CongressSyncResult> {
  const apiKey = process.env.CONGRESS_API_KEY?.trim();
  if (!apiKey) {
    return {
      configured: false,
      lastSyncedAt: null,
      billTitle: null,
      latestAction: null,
      actions: [],
      error: null,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  const billUrl = 'https://www.congress.gov/bill/119th-congress/house-bill/2347';

  try {
    const [billRes, actionsRes] = await Promise.all([
      fetch(
        `https://api.congress.gov/v3/bill/119/hr/2347?format=json&api_key=${encodeURIComponent(apiKey)}`,
        { signal: controller.signal, headers: { 'User-Agent': 'baaja-tracker/2.0' } }
      ),
      fetch(
        `https://api.congress.gov/v3/bill/119/hr/2347/actions?limit=15&format=json&api_key=${encodeURIComponent(apiKey)}`,
        { signal: controller.signal, headers: { 'User-Agent': 'baaja-tracker/2.0' } }
      ),
    ]);

    if (!billRes.ok) throw new Error(`Congress.gov HTTP ${billRes.status}`);

    const billJson = (await billRes.json()) as {
      bill?: { title?: string; latestAction?: { actionDate?: string; text?: string } };
    };
    const actionsJson = actionsRes.ok
      ? ((await actionsRes.json()) as { actions?: RawCongressAction[] })
      : { actions: [] };

    const actions: CongressActionItem[] = (actionsJson.actions ?? [])
      .filter((a) => a.actionDate && a.text)
      .map((a) => ({
        actionDate: a.actionDate!,
        text: a.text!,
        chamber: a.sourceSystem?.name,
        sourceUrl: billUrl,
      }))
      .slice(0, 12);

    const latestRaw = billJson.bill?.latestAction;
    const latestAction: CongressActionItem | null =
      latestRaw?.actionDate && latestRaw?.text
        ? {
            actionDate: latestRaw.actionDate,
            text: latestRaw.text,
            sourceUrl: billUrl,
          }
        : actions[0] ?? null;

    return {
      configured: true,
      lastSyncedAt: new Date().toISOString(),
      billTitle: billJson.bill?.title ?? null,
      latestAction,
      actions,
      error: null,
    };
  } catch (err) {
    return {
      configured: true,
      lastSyncedAt: null,
      billTitle: null,
      latestAction: null,
      actions: [],
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timeout);
  }
}
