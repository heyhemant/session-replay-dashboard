# Dashboard Implementation Guide

## Component Architecture

```text
src/
├── main.tsx                     # React StrictMode mount
├── api.ts                       # Typed fetch client + X-Admin-Key + AbortSignal
├── types.ts                     # Shared TypeScript interfaces matching Dart backend
├── styles.css                   # Dark-mode CSS variables & responsive layout
├── App.tsx                      # Stats cards, kill-switch, debounced search, session table
└── components/
    └── ReplayPlayer.tsx         # Dual MP4 / frame-stream player + synced event timeline
```

## Key Engineering Decisions

1. **Dual Playback Engine (`ReplayPlayer.tsx`)**:
   - Uses native HTML5 `<video controls>` + **Download MP4** button when `videoUrl` is returned by the backend.
   - Falls back automatically to a `requestAnimationFrame`-driven **variable-frame-rate frame-stream player** (`0.5x`, `1x`, `2x`, `4x`, scrubber) when `ffmpeg` is not installed.
2. **Flicker-Free Preloading**: Whenever `activeFrameIndex` advances in frame-stream mode, the player preloads the next 3 JPEG frames via `new Image()`.
3. **Smart Polling & Race Prevention (`App.tsx`)**:
   - Search input is debounced (`250ms`) to prevent spamming the backend while typing.
   - Every fetch accepts an `AbortSignal` so stale responses never overwrite newer queries.
   - Auto-refresh (`5s`) pauses automatically when watching a replay or when `document.hidden` is `true`.
4. **Safety Guards**: Confirmation prompts guard both **Delete Session** and disabling the global **SDK Kill-Switch**.
5. **Isolated PostCSS Config**: `postcss.config.js` prevents Vite from inheriting Tailwind configs from parent directories.
