# Multi-Ratio Video & Thumbnail Studio (v2)

A browser studio for adapting an HTML/canvas animation into platform ratios
(9:16 Reels/Shorts, 4:5 Portrait, 16:9 Landscape, 1:1 Square) and exporting PNG
thumbnails and video (MP4 when supported, WebM fallback). Video export reads 2D,
WebGL/WebGL2 and WebGPU canvases directly, and records DOM/SVG/CSS-3D animation
through tab capture.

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
- `tests/capture-hook.test.js` — Node tests that the injected capture hook is well formed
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
- **Video export** uses one of two capture routes, chosen with **Video source**:
  - *Auto* / *Canvas*: records the page's canvas (2D, WebGL or WebGPU) directly.
  - *Tab capture*: records the shared browser tab and crops it to the stage. Use this
    for DOM/SVG/CSS-3D animation, which no canvas rasterizer can reproduce.
  Either way the studio records its own stage canvas, never the studio UI, at 60 FPS
  by default and a high bitrate. Choose a duration that matches the animation's loop
  length (up to 60 seconds); the studio cannot change callout timing in pasted HTML.
  Recording can be cancelled, and a recording that produced no frames is reported
  instead of downloading an empty file.
- **Optional audio track**: pick an audio file and it is decoded with the Web Audio
  API and muxed into the recording when the browser can encode audio (MP4/AAC or
  WebM/Opus). If it cannot, the studio says so and records video only.
- **Watermark**: the `@Chusi Creator Studio` text (editable, saved with the project)
  is burned into every PNG and video export, bottom-right, with a soft shadow so it
  stays readable over light and dark artwork.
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
- **WebGPU is read back through the GPU**: the hook adds `COPY_SRC` to the canvas
  configuration, and after each `queue.submit()` it copies the current swap-chain
  texture into a buffer, maps it, converts BGRA to RGBA (and un-premultiplies alpha),
  and publishes the frame as `window.__studioFrame`. `drawImage()` on a WebGPU canvas
  returns transparent pixels, which is why this readback exists. Readbacks are
  throttled (every frame while recording, ~4/s when idle) and skipped if a buffer is
  still in flight, so a slow GPU lowers the frame rate instead of stalling the page.
- **CSS/DOM 3D is recorded with tab capture.** Switch **Video source** to
  *Tab capture* (Auto picks it automatically when the page has no canvas). The studio
  expands the stage to the exact export aspect ratio, hides its own overlays, asks for
  permission to share **This Tab**, then crops the captured tab to the stage and
  composes the banner/watermark on top. Stopping the share (or the browser's "Stop
  sharing" bar) finishes the recording cleanly; refusing permission changes nothing
  and leaves the preview as it was. While the stage is maximised the top bar is
  hidden, so use **Finish & save** in the stage footer to stop early and keep the
  take.

## Security

- Pasted HTML runs in a sandboxed iframe (`allow-scripts allow-same-origin`).
  `allow-same-origin` is required so the studio can read the preview canvas/DOM for
  layout, thumbnails, and export. The tradeoff: scripts in pasted HTML run with the
  same origin as the studio page. **Only paste HTML/JS you trust.** This preview is
  not an untrusted-code sandbox.
- The iframe uses `referrerpolicy="no-referrer"`.
- User-provided strings (title, subtitle, labels, status) are written with
  `textContent`, never `innerHTML`.
- Tab capture calls `navigator.mediaDevices.getDisplayMedia` with
  `preferCurrentTab` and stops the shared tracks as soon as recording ends or is
  cancelled. The permission prompt is controlled by the browser; nothing is captured
  until you accept it, and the stream is never uploaded - it is composited locally
  into the recorded canvas.

## Features

- Four platform ratios plus custom width/height ratios
- Safe-zone overlays with labels for every platform
- Per-ratio and batch PNG capture
- Video recording (MP4 when supported, WebM fallback) with FPS choice and cancel
- Canvas capture for 2D, WebGL/WebGL2 and WebGPU pages (automatic
  `preserveDrawingBuffer`, GPU texture readback, resize events, blank-frame protection)
- Tab capture for DOM/SVG/CSS-3D animation, cropped to the exact export ratio with the
  banner and watermark composed on top
- Burned-in watermark text, saved with the project
- Optional audio track muxed into the recording
- Undo/redo (Ctrl+Z / Ctrl+Shift+Z) and local project save/load
- Responsive sidebar drawer on mobile
- Keyboard focus styles, skip link, `aria-live` status announcements
- Local accounts and expiring video library (server mode)

## Tests

```bash
node tests/geometry.test.js
node tests/capture-hook.test.js
python tests/test_server.py      # starts its own server on a test port
```

## Known limitations

- DOM/SVG pages export a static still image for PNG; CSS/SVG animation is only
  recorded through **Tab capture**, which captures the screen (the share picker
  excludes browser chrome, but the page must be visible).
- Tab capture is limited to screen resolution: a 1080×1920 export of a ~356 px-wide
  stage is upscaled, so maximise the window for the sharpest result. CSS-3D depth is
  preserved because the browser itself rasterises the page.
- Tab capture needs `getDisplayMedia` and a user gesture; Safari and Firefox use
  different pickers and may not offer "This Tab".
- Hidden or minimised tabs are throttled by the browser; keep the studio visible while
  recording.
- WebGPU readback costs a GPU round-trip per frame, so WebGPU pages may record at a
  lower frame rate than 60 FPS on slow hardware.
- Cross-origin images taint the canvas; such captures are refused with a message.
- Saved projects live in this browser's localStorage; videos live in the local DB.
- Video format depends on browser support: MP4 (H.264) when available, otherwise WebM (VP9/VP8). For Facebook/Instagram, use a browser/build that supports MP4 recording or convert WebM to MP4.
- Accounts/library are not available in static/Vercel hosting without a backend.
