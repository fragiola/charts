---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The canvas painter at volume, on any pixel ratio and under forced colours.

- Bars are traced from the series buffers through its transform with their edges on device pixels, one path per series (`traceBars`); `--charts-bar-opacity` and `--charts-bar-radius` (and their per-series forms) style them. `PaintMark.bars` is built only when a paint function reads it.
- The big-scatter path takes round, translucent and mixed-size points: beyond the plot's pixels they are counted per cell and each pixel is blended once (`rasterCounts`), in the level of detail, the progressive frame and the gesture steps.
- The backing store is sized from the element's device pixel content box where the browser gives it (`CanvasHost.observeDeviceSize`, `backingStore(width, height, pixelRatio, device)`), so fractional ratios draw crisp one-pixel lines and bar edges; a resize keeps the last picture until the new one is painted.
- The theme is read again when `forced-colors` or `prefers-contrast` changes, beside the class and `prefers-color-scheme`. A colour canvas keeps in another space (`oklch(...)`) or a system colour reaches the raster paths as RGB (`normalizeColor`, `CanvasHost.parseColor`). The library ships no colour: an app maps its tokens to system colours inside `@media (forced-colors: active)`.
- A zoom step over downsampled lines re-stamps the last frame's ink on device pixel columns instead of stretching the picture (`PaintStats.restamps`).
- During a gesture the exact frame waits for a rest as long as the last exact frame took (it was one frame with no step): a step that comes a frame late on a slow page no longer starts a repaint that holds the next steps back.
- The crosshair painter's marker is no longer clipped to the plot, like `Chart.CrosshairMarker`.

Changed: bars drawn by the canvas painter in token mode are snapped to device pixels (they were drawn at fractional positions); `--charts-bar-opacity` and `--charts-bar-radius` are now read by the canvas painter, so a theme that already set them for its SVG bars sees them on canvas too.
