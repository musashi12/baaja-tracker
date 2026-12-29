import { runFederalRegisterSync } from './federalRegister.js';

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 10_000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Standalone entry point for the Render Cron Job (`0 *\/6 * * *`) or GitHub Actions schedule.
 * - If API_URL is provided, triggers POST ${API_URL}/api/sync with x-sync-secret and retries
 *   on 502/503/network errors to gracefully wake Render free-tier web services.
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
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        console.log(`[cron] Attempt ${attempt}/${MAX_ATTEMPTS}: POST ${target}...`);
        const res = await fetch(target, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(syncSecret ? { 'x-sync-secret': syncSecret } : {}),
          },
        });

        if (res.ok) {
          const data = await res.json();
          console.log('[cron] Remote sync succeeded:', JSON.stringify(data));
          return;
        }

        const body = await res.text();
        const isTransient = res.status === 502 || res.status === 503 || res.status === 504;
        if (!isTransient || attempt === MAX_ATTEMPTS) {
          throw new Error(`Remote sync failed (${res.status}): ${body}`);
        }
        console.warn(`[cron] Received ${res.status} (cold start?); retrying in ${RETRY_DELAY_MS / 1000}s...`);
      } catch (err) {
        if (attempt === MAX_ATTEMPTS) throw err;
        console.warn(`[cron] Network error (${err instanceof Error ? err.message : String(err)}); retrying in ${RETRY_DELAY_MS / 1000}s...`);
      }
      await sleep(RETRY_DELAY_MS);
    }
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
