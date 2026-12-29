import { runFederalRegisterSync } from './federalRegister.js';

/**
 * Standalone entry point for the Render Cron Job (`0 *\/6 * * *`).
 * - If API_URL is provided (on Render), triggers POST ${API_URL}/api/sync with x-sync-secret
 *   so the running backend refreshes its in-memory + disk cache immediately.
 * - Otherwise, executes the Federal Register sync locally and writes server/data/sync-cache.json.
 */
async function main() {
  const rawApiUrl = process.env.API_URL?.trim().replace(/\/$/, '');
  const apiUrl = rawApiUrl
    ? /^https?:\/\//i.test(rawApiUrl)
      ? rawApiUrl
      : `https://${rawApiUrl}`
    : undefined;
  const syncSecret = process.env.SYNC_SECRET || '';

  if (apiUrl) {
    const target = `${apiUrl}/api/sync`;
    console.log(`[cron] Triggering remote sync at ${target}...`);
    const res = await fetch(target, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(syncSecret ? { 'x-sync-secret': syncSecret } : {}),
      },
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Remote sync failed (${res.status}): ${body}`);
    }

    const data = await res.json();
    console.log('[cron] Remote sync succeeded:', JSON.stringify(data));
    return;
  }

  console.log('[cron] Running direct local Federal Register sync...');
  const { status } = await runFederalRegisterSync();
  console.log(
    `[cron] Local sync complete: ${status.feedCount} feed filings, ${status.matchedProjectsCount} projects matched at ${status.lastSyncedAt}.`
  );
}

main().catch((err) => {
  console.error('[cron] Sync error:', err);
  process.exit(1);
});
