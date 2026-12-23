import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, Pause, Play, RotateCcw } from 'lucide-react';
import { frameUrl, videoStreamUrl } from '../api';
import type { SessionDetailResponse } from '../types';

interface Props {
  detail: SessionDetailResponse;
  onBack: () => void;
}

function formatMs(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((totalSec - Math.floor(totalSec)) * 10);
  return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
}

export function ReplayPlayer({ detail, onBack }: Props) {
  const { session, frames, events, videoUrl } = detail;
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const totalDurationMs = useMemo(() => {
    if (frames.length > 0) {
      const last = frames[frames.length - 1];
      return Math.max(session.durationMs, last.offsetMs + last.durationMs);
    }
    return Math.max(session.durationMs, 1000);
  }, [frames, session.durationMs]);

  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [currentMs, setCurrentMs] = useState(0);

  // Frame-stream timer for READY_FRAMES playback (works even without ffmpeg).
  useEffect(() => {
    if (videoUrl || !playing) return;
    let raf = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const delta = (now - lastTs) * speed;
      lastTs = now;
      setCurrentMs((prev) => {
        const next = prev + delta;
        if (next >= totalDurationMs) {
          setPlaying(false);
          return totalDurationMs;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, totalDurationMs, videoUrl]);

  const activeFrameIndex = useMemo(() => {
    if (frames.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < frames.length; i++) {
      if (frames[i].offsetMs <= currentMs) idx = i;
      else break;
    }
    return idx;
  }, [frames, currentMs]);

  const activeFrame = activeFrameIndex >= 0 ? frames[activeFrameIndex] : null;

  // Preload the next 3 frames so frame-stream playback stays flicker-free.
  useEffect(() => {
    if (videoUrl || activeFrameIndex < 0) return;
    for (let i = activeFrameIndex + 1; i <= Math.min(activeFrameIndex + 3, frames.length - 1); i++) {
      const img = new Image();
      img.src = frameUrl(session.sessionId, frames[i].fileName);
    }
  }, [activeFrameIndex, frames, session.sessionId, videoUrl]);

  const activeEventIndex = useMemo(() => {
    let idx = -1;
    for (let i = 0; i < events.length; i++) {
      if (events[i].offsetMs <= currentMs) idx = i;
      else break;
    }
    return idx;
  }, [events, currentMs]);

  const seekTo = (ms: number) => {
    const clamped = Math.max(0, Math.min(ms, totalDurationMs));
    setCurrentMs(clamped);
    if (videoRef.current) {
      videoRef.current.currentTime = clamped / 1000;
    }
  };

  return (
    <div>
      <div className="toolbar" style={{ marginBottom: 18 }}>
        <button className="btn" onClick={onBack}>
          <ArrowLeft size={14} /> Back to Sessions
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className={`badge badge-${session.status}`}>{session.status}</span>
          <span className="mono" style={{ color: 'var(--muted)' }}>
            {session.sessionId}
          </span>
          {videoUrl && (
            <a
              className="btn btn-primary"
              href={videoStreamUrl(session.sessionId)}
              download={`replay-${session.sessionId}.mp4`}
            >
              <Download size={14} /> Download MP4
            </a>
          )}
        </div>
      </div>

      {session.errorMessage && (
        <div className="notice">{session.errorMessage}</div>
      )}

      <div className="replay-layout">
        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">
              {videoUrl ? 'Stitched MP4 Player' : 'Interactive Frame-Stream Player'}
            </span>
            <span className="mono" style={{ color: 'var(--muted)' }}>
              {activeFrame?.route ?? session.routes[0] ?? '/'}
            </span>
          </div>

          <div className="player-stage">
            <div className="phone-frame">
              {videoUrl ? (
                <video
                  ref={videoRef}
                  src={videoStreamUrl(session.sessionId)}
                  controls
                  onTimeUpdate={(e) =>
                    setCurrentMs(e.currentTarget.currentTime * 1000)
                  }
                />
              ) : activeFrame ? (
                <img
                  src={frameUrl(session.sessionId, activeFrame.fileName)}
                  alt={activeFrame.fileName}
                />
              ) : (
                <div className="empty">No frames uploaded yet.</div>
              )}
            </div>
          </div>

          {!videoUrl && frames.length > 0 && (
            <div className="player-controls">
              <input
                type="range"
                className="scrubber"
                min={0}
                max={totalDurationMs}
                step={50}
                value={currentMs}
                onChange={(e) => seekTo(Number(e.target.value))}
              />
              <div className="controls-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      if (currentMs >= totalDurationMs) setCurrentMs(0);
                      setPlaying((p) => !p);
                    }}
                  >
                    {playing ? <Pause size={13} /> : <Play size={13} />}
                    {playing ? 'Pause' : 'Play'}
                  </button>
                  <button
                    className="btn btn-sm"
                    onClick={() => {
                      setPlaying(false);
                      seekTo(0);
                    }}
                  >
                    <RotateCcw size={13} />
                  </button>
                </div>

                <span className="mono" style={{ color: 'var(--muted)' }}>
                  {formatMs(currentMs)} / {formatMs(totalDurationMs)}
                </span>

                <div style={{ display: 'flex', gap: 4 }}>
                  {[0.5, 1, 2, 4].map((s) => (
                    <button
                      key={s}
                      className={`filter-btn ${speed === s ? 'active' : ''}`}
                      onClick={() => setSpeed(s)}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">
              Synced Event & Log Timeline ({events.length})
            </span>
            <span className="mono" style={{ color: 'var(--muted)' }}>
              {session.userId ?? 'anonymous'} · {session.platform ?? 'mobile'} ·{' '}
              {frames.length} frames
            </span>
          </div>

          <div className="events-list">
            {events.length === 0 ? (
              <div className="empty">No events recorded for this session.</div>
            ) : (
              events.map((ev, i) => (
                <div
                  key={`${ev.offsetMs}-${i}`}
                  className={`event-row ${i === activeEventIndex ? 'active' : ''}`}
                  onClick={() => seekTo(ev.offsetMs)}
                >
                  <span className="event-time">+{formatMs(ev.offsetMs)}</span>
                  <span className={`event-type type-${ev.type}`}>
                    {ev.type}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13 }}>{ev.message}</div>
                    {ev.route && (
                      <div className="mono" style={{ color: 'var(--muted)', fontSize: 11 }}>
                        {ev.route}
                        {ev.x != null && ev.y != null
                          ? ` · tap(${Math.round(ev.x * 100)}%, ${Math.round(ev.y * 100)}%)`
                          : ''}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
