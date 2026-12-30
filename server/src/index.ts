import express from 'express';
import cors from 'cors';
import {
  LAW_METADATA,
  NATIONAL_QUEUE_DATA,
  PROJECTS_CATALOG,
  ROLLOUT_MILESTONES,
  type DashboardPayload,
  type EnrichedProject,
  type SyncStatus,
} from '../../shared/baajaCatalog.js';
import {
  loadSyncCache,
  runFederalRegisterSync,
  type SyncCacheFile,
} from './federalRegister.js';
import { createExportsRouter } from './routes/exports.js';
import { handleChatQuery, streamChatQuery, type ChatMessage } from './chat.js';

const PORT = Number(process.env.PORT || 3001);
const SYNC_INTERVAL_MS = Number(process.env.SYNC_INTERVAL_MS || 6 * 60 * 60 * 1000); // 6 hours
const SYNC_SECRET = process.env.SYNC_SECRET || '';
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || '*';

const app = express();
app.use(
  cors({
    origin: FRONTEND_ORIGIN === '*' ? true : FRONTEND_ORIGIN.split(',').map((s) => s.trim()),
  })
);
app.use(express.json());

let cache: SyncCacheFile = {
  lastSyncedAt: null,
  source: 'Federal Register Official API (federalregister.gov)',
  feed: [],
  projectFilings: {},
};

let isSyncing = false;
let lastError: string | null = null;
let lastManualSyncMs = 0;

function getSyncStatus(): SyncStatus {
  const liveLlm = {
    configured: Boolean(process.env.OPENROUTER_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim()),
    provider: process.env.OPENROUTER_API_KEY?.trim()
      ? 'OpenRouter'
      : process.env.OPENAI_API_KEY?.trim()
      ? 'OpenAI'
      : null,
  };
  const fallbackFast41 = {
    configured: true,
    matchedProjects: Object.keys(cache.fast41ByProject ?? {}).length,
    totalRecords: 0,
    error: null,
  };
  const fallbackUsaSpending = {
    configured: true,
    matchedProjects: Object.keys(cache.awardsByProject ?? {}).length,
    awardCount: Object.values(cache.awardsByProject ?? {}).reduce(
      (sum, arr) => sum + arr.length,
      0
    ),
    error: null,
  };
  return {
    lastSyncedAt: cache.lastSyncedAt,
    source: cache.source,
    feedCount: cache.feed.length,
    matchedProjectsCount: Object.keys(cache.projectFilings).length,
    isSyncing,
    lastError,
    sources: cache.sources
      ? {
          ...cache.sources,
          fast41: cache.sources.fast41 ?? fallbackFast41,
          usaSpending: cache.sources.usaSpending ?? fallbackUsaSpending,
          llm: liveLlm,
        }
      : {
          federalRegister: {
            configured: true,
            count: cache.feed.length,
            matchedProjects: Object.keys(cache.projectFilings).length,
          },
          fast41: fallbackFast41,
          usaSpending: fallbackUsaSpending,
          eia: {
            configured: Boolean(process.env.EIA_API_KEY?.trim()),
            stateCount: Object.keys(cache.stateRates ?? {}).length,
            latestPeriod: cache.eiaLatestPeriod ?? null,
            error: null,
          },
          courtListener: {
            configured: Boolean(process.env.COURTLISTENER_API_KEY?.trim()),
            caseCount: (cache.courtCases ?? []).length,
            error: null,
          },
          congress: {
            configured: Boolean(process.env.CONGRESS_API_KEY?.trim()),
            actionCount: (cache.congressActions ?? []).length,
            error: null,
          },
          llm: liveLlm,
        },
  };
}

function getEnrichedProjects(): EnrichedProject[] {
  return PROJECTS_CATALOG.map((p) => ({
    ...p,
    liveFilings: cache.projectFilings[p.id] ?? [],
    courtCases: cache.projectCases?.[p.id] ?? [],
    fast41: cache.fast41ByProject?.[p.id],
    federalAwards: cache.awardsByProject?.[p.id],
  }));
}

async function performSync(reason: string): Promise<SyncStatus> {
  if (isSyncing) return getSyncStatus();
  isSyncing = true;
  lastError = null;
  console.log(`[sync] Starting Federal Register sync (${reason})...`);
  try {
    const res = await runFederalRegisterSync();
    cache = res.cache;
    console.log(
      `[sync] Complete: ${res.status.feedCount} feed filings, ${res.status.matchedProjectsCount}/${PROJECTS_CATALOG.length} projects matched.`
    );
    return res.status;
  } catch (err) {
    lastError = err instanceof Error ? err.message : String(err);
    console.error(`[sync] Failed: ${lastError}`);
    return getSyncStatus();
  } finally {
    isSyncing = false;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'baaja-tracker-api',
    uptimeSeconds: Math.round(process.uptime()),
    sync: getSyncStatus(),
  });
});

app.get('/api/dashboard', (_req, res) => {
  const payload: DashboardPayload = {
    law: LAW_METADATA,
    queue: NATIONAL_QUEUE_DATA,
    sync: getSyncStatus(),
    projects: getEnrichedProjects(),
    feed: cache.feed,
    milestones: ROLLOUT_MILESTONES,
    stateRates: cache.stateRates ?? {},
    courtCases: cache.courtCases ?? [],
    congressActions: cache.congressActions ?? [],
  };
  res.json(payload);
});

app.get('/api/projects', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : null;
  const state = typeof req.query.state === 'string' ? req.query.state.toUpperCase() : null;
  let items = getEnrichedProjects();
  if (category && category !== 'all') {
    items = items.filter((p) => p.category === category);
  }
  if (state) {
    items = items.filter((p) => p.states.includes(state));
  }
  res.json({ count: items.length, sync: getSyncStatus(), projects: items });
});

app.get('/api/projects/:id', (req, res) => {
  const item = getEnrichedProjects().find((p) => p.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  res.json(item);
});

app.get('/api/feed', (req, res) => {
  const agency = typeof req.query.agency === 'string' ? req.query.agency.toLowerCase() : null;
  let items = cache.feed;
  if (agency && agency !== 'all') {
    items = items.filter((f) => f.agency.toLowerCase().includes(agency));
  }
  res.json({ count: items.length, sync: getSyncStatus(), feed: items });
});

app.use(
  createExportsRouter({
    getEnrichedProjects,
    getFeed: () => cache.feed,
    getSyncStatus,
  })
);

function parseChatMessages(body: unknown): ChatMessage[] {
  const rawMessages =
    body && typeof body === 'object' && Array.isArray((body as { messages?: unknown }).messages)
      ? (body as { messages: unknown[] }).messages
      : [];
  return rawMessages
    .filter(
      (m: unknown): m is ChatMessage =>
        Boolean(m) &&
        typeof m === 'object' &&
        ((m as ChatMessage).role === 'user' || (m as ChatMessage).role === 'assistant') &&
        typeof (m as ChatMessage).content === 'string' &&
        (m as ChatMessage).content.trim().length > 0
    )
    .slice(-12);
}

app.post('/api/chat', async (req, res) => {
  const messages = parseChatMessages(req.body);

  if (messages.length === 0) {
    res.status(400).json({ error: 'Provide at least one message.' });
    return;
  }

  try {
    const response = await handleChatQuery(
      messages,
      getEnrichedProjects(),
      cache.feed,
      getSyncStatus(),
      {
        stateRates: cache.stateRates,
        courtCases: cache.courtCases,
        congressActions: cache.congressActions,
      }
    );
    res.json(response);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Chat query failed',
    });
  }
});

app.post('/api/chat/stream', async (req, res) => {
  const messages = parseChatMessages(req.body);

  if (messages.length === 0) {
    res.status(400).json({ error: 'Provide at least one message.' });
    return;
  }

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  const sendEvent = (event: string, data: unknown) => {
    if (res.writableEnded || abortController.signal.aborted) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    await streamChatQuery(
      messages,
      getEnrichedProjects(),
      cache.feed,
      getSyncStatus(),
      {
        stateRates: cache.stateRates,
        courtCases: cache.courtCases,
        congressActions: cache.congressActions,
      },
      {
        onMeta: (meta) => sendEvent('meta', meta),
        onToken: (delta) => sendEvent('token', { delta }),
        onDone: () => sendEvent('done', {}),
        signal: abortController.signal,
      }
    );
  } catch (err) {
    if (!abortController.signal.aborted) {
      sendEvent('error', {
        error: err instanceof Error ? err.message : 'Chat stream failed',
      });
    }
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

app.post('/api/sync', async (req, res) => {
  const providedSecret = req.header('x-sync-secret') || '';
  const isAuthorizedCron = Boolean(SYNC_SECRET && providedSecret === SYNC_SECRET);

  // Allow Render Cron Job anytime with secret; throttle public UI refresh to 60s
  if (!isAuthorizedCron) {
    const elapsed = Date.now() - lastManualSyncMs;
    if (elapsed < 60_000 && cache.lastSyncedAt) {
      res.json({
        skipped: true,
        message: 'Recently synced; returning cached live Federal Register data.',
        sync: getSyncStatus(),
      });
      return;
    }
    lastManualSyncMs = Date.now();
  }

  const status = await performSync(isAuthorizedCron ? 'render-cron' : 'manual-ui');
  res.json({ skipped: false, sync: status });
});

async function bootstrap() {
  cache = await loadSyncCache();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[api] BAAJA Tracker API listening on http://0.0.0.0:${PORT}`);
  });

  // Trigger initial live sync on startup if cache is missing, older than 1 hour,
  // or if a keyed source (EIA/CourtListener/Congress) is configured but not yet populated in cache
  const cacheAgeMs = cache.lastSyncedAt
    ? Date.now() - new Date(cache.lastSyncedAt).getTime()
    : Infinity;
  const needsKeyedSync =
    !cache.fast41ByProject ||
    !cache.awardsByProject ||
    (Boolean(process.env.EIA_API_KEY?.trim()) && Object.keys(cache.stateRates ?? {}).length === 0) ||
    (Boolean(process.env.COURTLISTENER_API_KEY?.trim()) && (cache.courtCases ?? []).length === 0) ||
    (Boolean(process.env.CONGRESS_API_KEY?.trim()) && (cache.congressActions ?? []).length === 0);

  if (cacheAgeMs > 60 * 60 * 1000 || needsKeyedSync) {
    void performSync('startup');
  }

  // Built-in background refresh every 6 hours (complements Render Cron Job)
  setInterval(() => {
    void performSync('interval-cron');
  }, SYNC_INTERVAL_MS);
}

void bootstrap();
