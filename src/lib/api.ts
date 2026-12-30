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

export interface ChatStreamMeta {
  mode: 'llm' | 'grounded';
  model?: string;
  matchedProjects: ChatApiResponse['matchedProjects'];
  matchedFilings: ChatApiResponse['matchedFilings'];
}

export interface StreamChatHandlers {
  onMeta?: (meta: ChatStreamMeta) => void;
  onToken?: (delta: string) => void;
  onDone?: () => void;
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

export async function streamChat(
  messages: ChatMessageInput[],
  handlers: StreamChatHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({ messages }),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Chat stream failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let doneEmitted = false;

  const dispatchBlock = (block: string) => {
    const trimmedBlock = block.trim();
    if (!trimmedBlock) return;

    let eventName = 'message';
    const dataLines: string[] = [];

    for (const rawLine of trimmedBlock.split('\n')) {
      const line = rawLine.trimEnd();
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');

    let parsed: unknown = null;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      return;
    }

    if (eventName === 'meta' && parsed && typeof parsed === 'object') {
      handlers.onMeta?.(parsed as ChatStreamMeta);
    } else if (eventName === 'token' && parsed && typeof parsed === 'object') {
      const delta = (parsed as { delta?: unknown }).delta;
      if (typeof delta === 'string' && delta.length > 0) {
        handlers.onToken?.(delta);
      }
    } else if (eventName === 'done') {
      doneEmitted = true;
      handlers.onDone?.();
    } else if (eventName === 'error' && parsed && typeof parsed === 'object') {
      const msg = (parsed as { error?: unknown }).error;
      throw new Error(typeof msg === 'string' ? msg : 'Chat stream failed');
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

      let sepIdx = buffer.indexOf('\n\n');
      while (sepIdx !== -1) {
        const block = buffer.slice(0, sepIdx);
        buffer = buffer.slice(sepIdx + 2);
        dispatchBlock(block);
        sepIdx = buffer.indexOf('\n\n');
      }
    }

    buffer += decoder.decode().replace(/\r\n/g, '\n');
    if (buffer.trim()) {
      for (const block of buffer.split('\n\n')) {
        dispatchBlock(block);
      }
    }

    if (!doneEmitted && !signal?.aborted) {
      handlers.onDone?.();
    }
  } finally {
    reader.releaseLock();
  }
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
