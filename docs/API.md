# Dashboard API Contract

All API calls are centralized in `src/api.ts`. When `VITE_ADMIN_API_KEY` is configured, every admin request sends:

```http
X-Admin-Key: <VITE_ADMIN_API_KEY>
```

| Function | Endpoint | Purpose |
| --- | --- | --- |
| `fetchHealth(signal?)` | `GET /health` | Shows FFmpeg mode, storage driver, retention window, and kill-switch state. |
| `fetchSessions({ status, search }, signal?)` | `GET /v1/sessions` | Populates the session table and summary KPI cards. |
| `fetchSessionDetail(sessionId, signal?)` | `GET /v1/sessions/:id` | Loads manifest frames, events/logs, and optional `videoUrl`. |
| `requestSessionReplay(sessionId)` | `POST /v1/sessions/:id/request` | Queues an on-demand replay upload from the mobile device. |
| `deleteSession(sessionId)` | `DELETE /v1/sessions/:id` | Deletes session metadata and stored artifacts (with confirmation dialog). |
| `toggleRemoteKillSwitch(enabled)` | `PATCH /v1/config` | Persists global SDK ON/OFF state (confirms before disabling). |
| `frameUrl(sessionId, fileName)` | `GET /v1/sessions/:id/frames/:fileName` | Image URL for the interactive frame-stream replay player. |
| `videoStreamUrl(sessionId)` | `GET /v1/sessions/:id/video` | MP4 stream URL supporting HTTP `206` Range seeking & download. |

## Session Status Badges

| Status | Meaning |
| --- | --- |
| `LOCAL_ONLY` | Metadata synced; frames are still only on the user's phone. |
| `REQUESTED` | Admin requested replay; waiting for silent push or next app resume. |
| `UPLOADING` | Device is actively uploading compressed JPEG frames. |
| `STITCHING` | Backend `ffmpeg` worker is encoding the MP4. |
| `READY` | Stitched H.264 MP4 is ready to stream and download. |
| `READY_FRAMES` | Frames & logs uploaded; playable in the interactive frame-stream player. |
| `FAILED` / `EXPIRED` | Upload/stitch failure or past retention TTL. |
