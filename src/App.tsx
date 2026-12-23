import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CloudUpload,
  Play,
  Power,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  deleteSession,
  fetchHealth,
  fetchSessionDetail,
  fetchSessions,
  requestSessionReplay,
  toggleRemoteKillSwitch,
} from './api';
import { ReplayPlayer } from './components/ReplayPlayer';
import type {
  DashboardStats,
  HealthResponse,
  SessionDetailResponse,
  SessionRecord,
} from './types';

const STATUS_FILTERS = [
  'ALL',
  'LOCAL_ONLY',
  'REQUESTED',
  'UPLOADING',
  'READY_FRAMES',
  'READY',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function formatTime(ms: number): string {
  if (!ms) return '-';
  return new Date(ms).toLocaleString();
}

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeDetail, setActiveDetail] = useState<SessionDetailResponse | null>(
    null
  );

  // Debounce search input (250ms) so typing doesn't spam the backend.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setError(null);
        const [h, data] = await Promise.all([
          fetchHealth(signal).catch(() => null),
          fetchSessions({ status: statusFilter, search: debouncedSearch }, signal),
        ]);
        if (signal?.aborted) return;
        if (h) setHealth(h);
        setSessions(data.sessions);
        setStats(data.stats);
      } catch (e) {
        if (signal?.aborted) return;
        setError(e instanceof Error ? e.message : 'Backend unreachable');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [statusFilter, debouncedSearch]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);

    // Pause polling while watching a replay or when the browser tab is hidden.
    if (activeDetail) {
      return () => controller.abort();
    }
    const id = setInterval(() => {
      if (!document.hidden) {
        loadData(controller.signal);
      }
    }, 5000);
    return () => {
      clearInterval(id);
      controller.abort();
    };
  }, [loadData, activeDetail]);

  const handleRequest = async (sessionId: string) => {
    try {
      await requestSessionReplay(sessionId);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to request replay');
    }
  };

  const handleOpen = async (sessionId: string) => {
    try {
      const detail = await fetchSessionDetail(sessionId);
      setActiveDetail(detail);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load replay');
    }
  };

  const handleDelete = async (sessionId: string) => {
    if (!window.confirm(`Permanently delete session ${sessionId}?`)) return;
    try {
      await deleteSession(sessionId);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete session');
    }
  };

  const handleToggleKillSwitch = async () => {
    if (!health) return;
    const next = !health.remoteEnabled;
    if (
      !next &&
      !window.confirm('Disable Session Replay recording across all mobile devices?')
    ) {
      return;
    }
    try {
      await toggleRemoteKillSwitch(next);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to toggle SDK config');
    }
  };

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <div className="brand-icon">
            <Activity size={20} />
          </div>
          <div>
            <h1>Session Replay Console</h1>
            <p>On-demand Flutter mobile replay · 7-day auto-retention</p>
          </div>
        </div>

        <div className="header-actions">
          {health && (
            <>
              <span className="pill">
                <span className={`dot ${health.ffmpegAvailable ? '' : 'warn'}`} />
                {health.ffmpegAvailable ? 'FFmpeg ready' : 'Frame-stream mode'}
              </span>
              <button className="btn btn-sm" onClick={handleToggleKillSwitch}>
                <Power size={13} />
                SDK: {health.remoteEnabled ? 'ON' : 'OFF'}
              </button>
            </>
          )}
          <button className="btn btn-sm" onClick={() => loadData()}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </header>

      {error && (
        <div className="notice" style={{ borderColor: 'var(--red)', color: '#fca5a5' }}>
          {error} — backend target:{' '}
          <span className="mono">
            {import.meta.env.VITE_API_BASE_URL || window.location.origin}
          </span>
        </div>
      )}

      {activeDetail ? (
        <ReplayPlayer
          detail={activeDetail}
          onBack={() => {
            setActiveDetail(null);
            loadData();
          }}
        />
      ) : (
        <>
          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Total Sessions</div>
              <div className="stat-value">{stats?.totalSessions ?? 0}</div>
              <div className="stat-sub">
                {stats?.retentionDays ?? 7}-day rolling retention
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Ready to Watch</div>
              <div className="stat-value" style={{ color: 'var(--green)' }}>
                {stats?.ready ?? 0}
              </div>
              <div className="stat-sub">Uploaded frames / stitched MP4</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Pending Device Upload</div>
              <div className="stat-value" style={{ color: 'var(--amber)' }}>
                {(stats?.requested ?? 0) + (stats?.uploading ?? 0)}
              </div>
              <div className="stat-sub">Queued via push + fallback poll</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Server Storage Used</div>
              <div className="stat-value">{formatBytes(stats?.totalBytes ?? 0)}</div>
              <div className="stat-sub">
                Storage: {health?.storage ?? 'local_disk'}
              </div>
            </div>
          </section>

          <div className="toolbar">
            <div className="search-box">
              <Search size={15} className="search-icon" />
              <input
                placeholder="Search session ID, user ID, device, or route..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="filters">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  className={`filter-btn ${statusFilter === st ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="table-card">
            {loading ? (
              <div className="empty">Loading sessions...</div>
            ) : sessions.length === 0 ? (
              <div className="empty">
                No sessions found. Run{' '}
                <span className="mono">dart run bin/seed_demo.dart</span> in{' '}
                <span className="mono">session-replay-backend</span> to load demo
                data.
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Session ID</th>
                    <th>User / Device</th>
                    <th>Started</th>
                    <th>Duration</th>
                    <th>Screens</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => {
                    const playable =
                      s.status === 'READY' || s.status === 'READY_FRAMES';
                    return (
                      <tr key={s.sessionId}>
                        <td>
                          <div className="mono" style={{ color: 'var(--text)' }}>
                            {s.sessionId}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                            {s.frameCount} frames · {formatBytes(s.sizeBytes)}
                          </div>
                        </td>
                        <td>
                          <div>{s.userId ?? 'anonymous'}</div>
                          <div className="mono" style={{ fontSize: 11, color: 'var(--muted)' }}>
                            {s.platform ?? 'mobile'} · {s.osVersion ?? s.deviceId}
                          </div>
                        </td>
                        <td style={{ color: 'var(--muted)', fontSize: 12 }}>
                          {formatTime(s.startedAtMs)}
                        </td>
                        <td className="mono">{formatDuration(s.durationMs)}</td>
                        <td>
                          <div className="routes-wrap">
                            {s.routes.slice(0, 3).map((r) => (
                              <span key={r} className="route-chip">
                                {r}
                              </span>
                            ))}
                            {s.routes.length > 3 && (
                              <span className="route-chip">
                                +{s.routes.length - 3}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className={`badge badge-${s.status}`}>
                            {s.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {playable ? (
                              <button
                                className="btn btn-primary btn-sm"
                                onClick={() => handleOpen(s.sessionId)}
                              >
                                <Play size={12} /> Watch
                              </button>
                            ) : (
                              <button
                                className="btn btn-sm"
                                disabled={
                                  s.status === 'REQUESTED' ||
                                  s.status === 'UPLOADING' ||
                                  s.status === 'STITCHING'
                                }
                                onClick={() => handleRequest(s.sessionId)}
                              >
                                <CloudUpload size={12} />
                                {s.status === 'REQUESTED'
                                  ? 'Waiting...'
                                  : 'Request'}
                              </button>
                            )}
                            <button
                              className="btn btn-danger btn-sm"
                              title="Delete session"
                              onClick={() => handleDelete(s.sessionId)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default App;
