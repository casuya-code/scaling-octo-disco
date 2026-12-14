# Multi-Ratio Video & Thumbnail Studio (v2)

A browser-only studio for adapting an HTML/canvas animation into platform ratios
(9:16 Reels/Shorts, 4:5 Portrait, 16:9 Landscape, 1:1 Square) and exporting PNG
thumbnails and WebM video. No build step, server, or dependencies required.

## Files

- `index.html` — app shell (sidebar + stage + editor + thumbnails)
- `styles.css` — visual design, responsive sidebar drawer, focus styles
- `presets.js` — the two bundled animation presets (HTML strings)
- `geometry.js` — pure layout math (testable in Node)
- `app.js` — UI, rendering, export and video logic
- `tests/geometry.test.js` — Node unit tests for the layout math
- `start-localhost.bat` — Windows launcher for a local HTTP server on port 8000
- `vercel.json` — static-hosting config for Vercel

## Run locally

Open `index.html` directly, or run `start-localhost.bat` (double-click) then open
`http://localhost:8000`.

Run the tests with:

```bash
node tests/geometry.test.js
```

## How adapting works

`buildAdaptedDocument()` injects one `<style id="studio-ratio-adapter">` into the
pasted document. **Fit Inside** centers the canvas with `object-fit: contain` and
caps its size, showing the whole animation with paper margins. **Fill Frame** uses
`object-fit: cover` and fills the frame, cropping as needed; the status line
reports the exact percentage cropped.

The same pure geometry (`geometry.js`) drives the preview backdrop, PNG capture and
WebM recording, so the ruled-paper backdrop stays continuous across the canvas edge
and exports match the preview.

## Export behaviour

- **Canvas pages** export pixel-for-pixel from the live canvas, including animation.
- **DOM/SVG-only pages** export a still PNG via an SVG `<foreignObject>` snapshot,
  cached by a fingerprint of the pasted content (so edits invalidate it).
- **Video export requires a `<canvas>`** and WebM/MediaRecorder support. Duration is
  capped at 60 seconds and FPS is selectable to limit CPU/memory use. Recording can
  be cancelled.
- **Banner** reserves its own band (8.5% title-only, 12.5% with subtitle) so it never
  covers the artwork.

## Security

- Pasted HTML runs in a same-origin iframe because the studio must read its canvas.
  **Only paste HTML you trust.**
- User-provided strings (title, subtitle, labels, status) are written with
  `textContent`, never `innerHTML`.
- The iframe uses `referrerpolicy="no-referrer"`.

## Features

- Four platform ratios plus custom width/height ratios
- Safe-zone overlays with labels for every platform
- Per-ratio and batch PNG capture
- WebM video recording with FPS choice and cancel
- Undo/redo (Ctrl+Z / Ctrl+Shift+Z) and local project save/load
- Responsive sidebar drawer on mobile
- Keyboard focus styles, focus skip link, `aria-live` status announcements

## Known limitations

- DOM/SVG pages export a static still image; CSS/SVG animation is not replayed.
- Cross-origin images taint the canvas; such captures are refused with a message.
- No server-side features; saved projects live in this browser's localStorage.
- Video is WebM only (VP9 where supported), not MP4.
