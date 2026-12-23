import type {
  DashboardStats,
  HealthResponse,
  SessionDetailResponse,
  SessionRecord,
} from './types';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';
const ADMIN_KEY = import.meta.env.VITE_ADMIN_API_KEY ?? '';

function adminHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    ...(ADMIN_KEY ? { 'X-Admin-Key': ADMIN_KEY } : {}),
    ...extra,
  };
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/health`, { signal });
  if (!res.ok) throw new Error(`Health check failed (${res.status})`);
  return res.json();
}

export async function fetchSessions(
  params?: { status?: string; search?: string },
  signal?: AbortSignal
): Promise<{ sessions: SessionRecord[]; stats: DashboardStats }> {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
  if (params?.search?.trim()) qs.set('search', params.search.trim());
  const query = qs.toString() ? `?${qs.toString()}` : '';
  const res = await fetch(`${API_BASE}/v1/sessions${query}`, {
    headers: adminHeaders(),
    signal,
  });
  if (!res.ok) throw new Error(`Failed to fetch sessions (${res.status})`);
  return res.json();
}

export async function fetchSessionDetail(
  sessionId: string,
  signal?: AbortSignal
): Promise<SessionDetailResponse> {
  const res = await fetch(
    `${API_BASE}/v1/sessions/${encodeURIComponent(sessionId)}`,
    { headers: adminHeaders(), signal }
  );
  if (!res.ok) throw new Error(`Failed to load session (${res.status})`);
  return res.json();
}

export async function requestSessionReplay(sessionId: string) {
  const res = await fetch(
    `${API_BASE}/v1/sessions/${encodeURIComponent(sessionId)}/request`,
    { method: 'POST', headers: adminHeaders() }
  );
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

export async function deleteSession(sessionId: string) {
  const res = await fetch(
    `${API_BASE}/v1/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE', headers: adminHeaders() }
  );
  if (!res.ok) throw new Error(`Delete failed (${res.status})`);
  return res.json();
}

export async function toggleRemoteKillSwitch(enabled: boolean) {
  const res = await fetch(`${API_BASE}/v1/config`, {
    method: 'PATCH',
    headers: adminHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) throw new Error(`Config update failed (${res.status})`);
  return res.json();
}

export function frameUrl(sessionId: string, fileName: string): string {
  const base = `${API_BASE}/v1/sessions/${encodeURIComponent(sessionId)}/frames/${encodeURIComponent(fileName)}`;
  return ADMIN_KEY ? `${base}?adminKey=${encodeURIComponent(ADMIN_KEY)}` : base;
}

export function videoStreamUrl(sessionId: string): string {
  const base = `${API_BASE}/v1/sessions/${encodeURIComponent(sessionId)}/video`;
  return ADMIN_KEY ? `${base}?adminKey=${encodeURIComponent(ADMIN_KEY)}` : base;
}
