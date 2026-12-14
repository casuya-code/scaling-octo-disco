# Multi-Ratio Video & Thumbnail Studio (v2)

A browser studio for adapting an HTML/canvas animation into platform ratios
(9:16 Reels/Shorts, 4:5 Portrait, 16:9 Landscape, 1:1 Square) and exporting PNG
thumbnails and video (MP4 when supported, WebM fallback).

The app has two ways to run:

1. **Static mode** — open `index.html` directly. All editing, preview, capture and
   recording work, but accounts and the video library are unavailable.
2. **Local server mode** — run `server.py`. Adds accounts and a SQLite video library
   where recorded videos are stored for a limited time.

## Files

- `index.html` — app shell (sidebar + stage + editor + thumbnails + library)
- `styles.css` — visual design, responsive sidebar drawer, focus styles
- `presets.js` — the two bundled animation presets (HTML strings)
- `geometry.js` — pure layout math (testable in Node)
- `app.js` — UI, rendering, export, video, accounts and library logic
- `server.py` — local HTTP server: accounts + video library (Python stdlib only)
- `tests/geometry.test.js` — Node unit tests for the layout math
- `tests/test_server.py` — Python tests for the local server API
- `start-localhost.bat` — Windows launcher (runs `server.py` on port 900, then opens the browser)
- `vercel.json` — static-hosting config (Vercel serves the static app; accounts need a backend)

## Run locally (recommended)

Double-click `start-localhost.bat`, or run:

```bash
python server.py 900
```

Then open **http://localhost:900/index.html**. The server window must stay open.

On first use: create an account in the sidebar (Create account), then log in.
Recorded videos are automatically saved to your local library and can be played,
downloaded or deleted there. Videos expire automatically after **24 hours** (change
with the `VIDEO_TTL_HOURS` environment variable, e.g. `set VIDEO_TTL_HOURS=72`).

## Accounts & video library

- Accounts: signup / login / logout, passwords hashed with PBKDF2-SHA256,
  session cookies (HttpOnly, SameSite=Lax).
- Each user has their own video library — per-user auth isolation is enforced.
- Uploaded videos (base64 video) are stored as BLOBs in `studio.db`.
- Videos are removed automatically after the TTL; expired sessions are cleaned too.
- The local database file (`studio.db`) is gitignored and stays on your machine.

API endpoints (all under the same origin):

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/health` | health check |
| GET | `/api/me` | current user + TTL |
| POST | `/api/signup` | create account |
| POST | `/api/login` | log in |
| POST | `/api/logout` | log out |
| GET | `/api/videos` | list my videos |
| POST | `/api/videos` | save a video (`{name, dataUrl}`) |
| GET | `/api/video/<id>` | stream a video |
| DELETE | `/api/video/<id>` | delete one video |
| DELETE | `/api/videos` | clear my library |

## Static mode & Vercel

Opening `index.html` directly (or hosting the static files on Vercel) works for all
studio features. The UI detects that no backend is present and disables the account
and library panels with an explanatory note. To have accounts/library on a deployed
site, a backend with a database is required (the included `server.py` is for local use).

## How adapting works

`buildAdaptedDocument()` injects one `<style id="studio-ratio-adapter">` into the
pasted document. **Fit Inside** centers the canvas with `object-fit: contain` and
caps its size, showing the whole animation with paper margins. **Fill Frame** uses
`object-fit: cover` and fills the frame, cropping as needed; the status line reports
the exact percentage cropped.

The same pure geometry (`geometry.js`) drives the preview backdrop, PNG capture and
Video recording, so the ruled-paper backdrop stays continuous across the canvas edge
and exports match the preview.

## Export behaviour

- **Canvas pages** export pixel-for-pixel from the live canvas, including animation.
- **DOM/SVG-only pages** export a still PNG via an SVG `<foreignObject>` snapshot,
  cached by a fingerprint of the pasted content (so edits invalidate it).
- **Video export requires a `<canvas>`** and MediaRecorder support. The studio
  records its stage canvas directly (not the surrounding page) at 60 FPS by default,
  with a high video bitrate. Choose a duration that matches the animation's loop
  length (up to 60 seconds); the studio cannot change callout timing in pasted HTML.
  Recording can be cancelled.
- **Banner** reserves its own band (8.5% title-only, 12.5% with subtitle) so it never
  covers the artwork.

## Security

- Pasted HTML runs in a sandboxed iframe (`allow-scripts allow-same-origin`).
  `allow-same-origin` is required so the studio can read the preview canvas/DOM for
  layout, thumbnails, and export. The tradeoff: scripts in pasted HTML run with the
  same origin as the studio page. **Only paste HTML/JS you trust.** This preview is
  not an untrusted-code sandbox.
- The iframe uses `referrerpolicy="no-referrer"`.
- User-provided strings (title, subtitle, labels, status) are written with
  `textContent`, never `innerHTML`.

## Features

- Four platform ratios plus custom width/height ratios
- Safe-zone overlays with labels for every platform
- Per-ratio and batch PNG capture
- Video recording (MP4 when supported, WebM fallback) with FPS choice and cancel
- Undo/redo (Ctrl+Z / Ctrl+Shift+Z) and local project save/load
- Responsive sidebar drawer on mobile
- Keyboard focus styles, skip link, `aria-live` status announcements
- Local accounts and expiring video library (server mode)

## Tests

```bash
node tests/geometry.test.js
python tests/test_server.py      # starts its own server on a test port
```

## Known limitations

- DOM/SVG pages export a static still image; CSS/SVG animation is not replayed.
- Cross-origin images taint the canvas; such captures are refused with a message.
- Saved projects live in this browser's localStorage; videos live in the local DB.
- Video format depends on browser support: MP4 (H.264) when available, otherwise WebM (VP9/VP8). For Facebook/Instagram, use a browser/build that supports MP4 recording or convert WebM to MP4.
- Accounts/library are not available in static/Vercel hosting without a backend.
