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
- **Optional audio track**: pick an audio file and it is decoded with the Web Audio
  API and muxed into the recording when the browser can encode audio (MP4/AAC or
  WebM/Opus). If it cannot, the studio says so and records video only.
- **Banner** reserves its own band (8.5% title-only, 12.5% with subtitle) so it never
  covers the artwork.

## 3D & WebGL capture

Pasted pages are captured through a small hook (`studio-capture-hook`) injected into
the preview document, so 3D scenes export as real video instead of blank frames:

- **`preserveDrawingBuffer` is forced on** for `webgl`, `experimental-webgl` and
  `webgl2` contexts created by the page (three.js, babylon.js, raw WebGL, etc.).
  Without it the browser clears the drawing buffer after compositing, so reads made
  outside the page's render loop return transparent pixels.
- **Frames are snapshotted right after each animation frame**, plus on a timer, so
  pages driven by `requestAnimationFrame` or `setInterval` both capture. The largest
  visible canvas wins, including canvases inside open shadow roots.
- **Blank frames are skipped** instead of overwriting the last good frame, so a
  page that clears and redraws cannot flash transparent video.
- **Tainted canvases abort early** with a CORS message instead of producing an
  unusable file.
- **Resize protocol**: on load and on every ratio change the studio posts
  `{ type: 'studio:resize', width, height, ratio }` into the frame and dispatches a
  `studio:resize` `CustomEvent` on both `window` and `document`. The request is also
  available as `window.__studioSize`. Listen for it to size your renderer to the
  export resolution instead of upscaling a small canvas:

  ```html
  <script>
    window.addEventListener('studio:resize', function (e) {
      var d = e.detail;                 // { width, height, ratio }
      renderer.setSize(d.width, d.height, false);
      camera.aspect = d.width / d.height;
      camera.updateProjectionMatrix();
    });
  </script>
  ```

- **Keep the tab visible while recording.** Browsers throttle hidden tabs to about
  1 FPS, which drops frames; the status line warns you if the window is hidden.
- **WebGPU is not handled automatically**: `getContext('webgpu')` has no
  `preserveDrawingBuffer`, so copy the swap-chain texture into a 2D canvas each frame
  if you export WebGPU content.
- **CSS/DOM 3D cannot be recorded.** Pages using `perspective`, `transform-style:
  preserve-3d` or `rotate3d` without a `<canvas>` export a flattened still PNG, and
  the export summary flags this.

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
- WebGL/3D canvas capture with automatic `preserveDrawingBuffer`, resize events and blank-frame protection
- Optional audio track muxed into the recording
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

- DOM/SVG pages export a static still image; CSS/SVG animation is not replayed, so CSS 3D
  transforms are flattened in PNG captures.
- Hidden or minimised tabs are throttled by the browser; keep the studio visible while
  recording. WebGPU pages need their own per-frame texture copy.
- Cross-origin images taint the canvas; such captures are refused with a message.
- Saved projects live in this browser's localStorage; videos live in the local DB.
- Video format depends on browser support: MP4 (H.264) when available, otherwise WebM (VP9/VP8). For Facebook/Instagram, use a browser/build that supports MP4 recording or convert WebM to MP4.
- Accounts/library are not available in static/Vercel hosting without a backend.
