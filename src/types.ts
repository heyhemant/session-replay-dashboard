export type SessionStatus =
  | 'LOCAL_ONLY'
  | 'REQUESTED'
  | 'UPLOADING'
  | 'STITCHING'
  | 'READY'
  | 'READY_FRAMES'
  | 'FAILED'
  | 'EXPIRED';

export interface SessionRecord {
  sessionId: string;
  deviceId: string;
  userId?: string | null;
  platform?: string | null;
  appVersion?: string | null;
  osVersion?: string | null;
  startedAtMs: number;
  endedAtMs?: number | null;
  durationMs: number;
  frameCount: number;
  uploadedFrameCount: number;
  sizeBytes: number;
  status: SessionStatus;
  requestedAtMs?: number | null;
  videoReady: boolean;
  videoFileName?: string | null;
  errorMessage?: string | null;
  updatedAtMs?: number | null;
  pushToken?: string | null;
  routes: string[];
}

export interface FrameEntry {
  fileName: string;
  offsetMs: number;
  durationMs: number;
  wallClockMs: number;
  route?: string | null;
  width?: number | null;
  height?: number | null;
  sizeBytes?: number | null;
}

export interface ReplayEvent {
  type: 'log' | 'route' | 'tap' | 'lifecycle' | 'error' | string;
  offsetMs: number;
  wallClockMs: number;
  message: string;
  level?: 'info' | 'warn' | 'error' | string | null;
  route?: string | null;
  x?: number | null;
  y?: number | null;
}

export interface DashboardStats {
  totalSessions: number;
  localOnly: number;
  requested: number;
  uploading: number;
  ready: number;
  totalBytes: number;
  retentionDays: number;
}

export interface SessionDetailResponse {
  session: SessionRecord;
  frames: FrameEntry[];
  events: ReplayEvent[];
  videoUrl: string | null;
}

export interface HealthResponse {
  status: string;
  ffmpegAvailable: boolean;
  storage: string;
  retentionDays: number;
  remoteEnabled: boolean;
}
