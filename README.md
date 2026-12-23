# Session Replay Dashboard (`session-replay-dashboard`)

Dark-mode admin console built with **React + Vite + TypeScript** for inspecting mobile sessions, requesting on-demand uploads, toggling the remote SDK kill-switch, and watching replays with a synced event/log timeline.

## Documentation
- **[API Contract](docs/API.md)** — Backend endpoints, headers, and environment variables consumed by the dashboard.
- **[Implementation Guide](docs/IMPLEMENTATION.md)** — Component architecture, dual MP4/frame-stream player, image preloading, debounced search, and polling lifecycle.

## Quick Start

```bash
npm install
npm run dev    # http://localhost:5173 (proxies /v1 & /health to http://localhost:8080)
```

## Production Build

```bash
npm run build
npm run preview
```

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `""` (uses Vite proxy) | Base URL of `session-replay-backend` |
| `VITE_ADMIN_API_KEY` | `""` | Sent as `X-Admin-Key` header when `ADMIN_API_KEY` is enabled on the backend |
