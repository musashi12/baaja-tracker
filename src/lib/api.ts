import {
  LAW_METADATA,
  NATIONAL_QUEUE_DATA,
  PROJECTS_CATALOG,
  ROLLOUT_MILESTONES,
  type DashboardPayload,
  type SyncStatus,
} from '../../shared/baajaCatalog';

function resolveApiBase(): string {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');
  if (!raw) return '';
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

export const API_BASE = resolveApiBase();

export function getFallbackDashboard(): DashboardPayload {
  return {
    law: LAW_METADATA,
    queue: NATIONAL_QUEUE_DATA,
    sync: {
      lastSyncedAt: null,
      source: 'Federal Register Official API (federalregister.gov)',
      feedCount: 0,
      matchedProjectsCount: 0,
      isSyncing: false,
      lastError: null,
    },
    projects: PROJECTS_CATALOG.map((p) => ({ ...p, liveFilings: [] })),
    feed: [],
    milestones: ROLLOUT_MILESTONES,
  };
}

export async function fetchDashboard(): Promise<DashboardPayload> {
  const res = await fetch(`${API_BASE}/api/dashboard`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`API returned ${res.status}`);
  }
  return (await res.json()) as DashboardPayload;
}

export interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatApiResponse {
  reply: string;
  mode: 'llm' | 'grounded';
  model?: string;
  matchedProjects: { id: string; name: string; states: string[]; impactType: string }[];
  matchedFilings: {
    documentNumber: string;
    title: string;
    publicationDate: string;
    htmlUrl: string;
  }[];
}

export async function sendChat(messages: ChatMessageInput[]): Promise<ChatApiResponse> {
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
  });
  if (!res.ok) {
    throw new Error(`Chat failed (${res.status})`);
  }
  return (await res.json()) as ChatApiResponse;
}

export async function triggerSync(): Promise<{ skipped: boolean; sync: SyncStatus }> {
  const res = await fetch(`${API_BASE}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Sync failed (${res.status})`);
  }
  return (await res.json()) as { skipped: boolean; sync: SyncStatus };
}
