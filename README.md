# Multi-Ratio Video & Thumbnail Studio (v2)

## Folder Structure
```text
multi-ratio-video-studio-v2/
├── index.html   # Studio UI, safe-zone toggle, fit modes & batch thumbnail controls
├── styles.css   # Dark studio styling, platform safe-zone overlays & preview banner
├── app.js       # All-8-theorems preset, ratio engine, batch thumbnails & video export
└── README.md    # Setup and usage notes
```

Open `index.html` in a browser. No build step, server or dependencies required.

## Included Features
- **Complete 8-Theorem Preset (`All 8 Circle Theorems`):** Preloaded so you can test multi-ratio adaptation immediately or paste any custom HTML animation.
- **Platform Safe-Zone Overlays:** Visual overlays for **Instagram Reels / YouTube Shorts (`9:16`)**, **IG/FB Portrait (`4:5`)**, **YouTube / FB Landscape (`16:9`)**, and **Square Feed (`1:1`)**.
- **Fit Mode (`Fit Inside` vs `Fill Frame`):** Both modes drive the preview, the PNG capture and the WEBM recording from one shared layout, so what you see is what gets exported.
- **1-Click Batch Thumbnails:** Capture `.PNG` thumbnails for all 4 platform ratios at once with custom title and subtitle banners.
- **Video Export (`.WEBM`):** Record any selected ratio directly from the browser stage.

## How adapting works
`app.js` injects a small `<style id="studio-ratio-adapter">` block into the pasted
document. It forces the page into the space below the thumbnail banner and then either

- **Fit Inside** — the canvas keeps its aspect ratio, is capped to the available area
  and centred, leaving notebook-paper margins, or
- **Fill Frame** — the canvas fills the available area and is cropped with
  `object-fit: cover`. The status line reports exactly how much is cropped
  (for example "Fill Frame crops 71% of the height") so nothing is lost silently.

The same geometry is recomputed on the export canvas, and the ruled-paper backdrop
is painted from that geometry, so the letterboxed strips line up with the paper
inside the animation instead of showing a seam. The live preview and the exported
file therefore agree pixel-for-pixel.

## Export behaviour
- **Pages with a `<canvas>`** are exported pixel-for-pixel from the live canvas,
  including animation, at 30 fps for video.
- **Pages with only DOM/SVG content** are rasterised once through an SVG
  `<foreignObject>` snapshot for the PNG capture. The snapshot is a still frame:
  CSS/SVG animation is not replayed, and cross-origin assets may be missing.
- **Video export requires a `<canvas>`.** Recording a DOM page would only produce a
  still video, so the studio reports this instead of writing a useless file.
- **Nothing is covered.** The thumbnail banner (8.5% with a title, 12.5% with a
  subtitle) reserves its own band at the top; the animation is scaled and centred
  below it in the preview and in every export. The studio only warns that the banner
  sits over the platform's own UI band on Reels/Portrait/Square.
- **Saved thumbnails** are shown with `object-fit: contain`, so the strip never
  crops a preview.

## Notes
- The adaptation, capture and recording paths all rely on same-origin access to the
  preview iframe, which the current studio layout provides.
- Cross-origin images drawn into a pasted canvas taint it; captures are refused with
  an explanation rather than silently failing.
