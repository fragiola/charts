---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The WebGL painter draws every v1 mark and the worker painter draws lines and areas.

- WebGL: lines with round joins and ends (a capsule per segment, blended once per pixel when translucent), the area's fill (flat or stacked base), `"step"`, `"step-before"`, `"step-after"` and `"monotone"` curves, `connectGaps`, log axes and bars with their edges on device pixels like the canvas painter's (`--charts-bar-opacity`, `--charts-bar-radius`). Every token is a uniform; zoom and pan upload no values, for any mark.
- WebGL: values are stored less an origin in two floats, so a time axis in epoch milliseconds zoomed to seconds lines up with the SVG.
- WebGL: `createWebglPainter({ data })` (passed by `ChartWebgl`) follows `data.append` with a tail upload for straight, unstacked series on linear and time axes (`WebglPaintStats.tailUploads`, `tailSlots`); other series upload again whole.
- WebGL: the backing store follows the element's device pixel box (`WebglHost.observeDeviceSize`); a dense area's fill takes one vertex in several, about one per device pixel (one in fifteen at most: the widest stride WebGL takes).
- Worker: lines and areas are drawn beside the scatter with the canvas painter's own drawing, from the view's points; a scatter append posts only the new values (`"tail"` message), and columns on a `SharedArrayBuffer` are posted without a copy. `createWorkerPainter({ kind })` and `<ChartWorkerCanvas kind>` choose the kinds; `WorkerPaintStats.pending` says a frame is still with the worker.

Changed: `createWebglPainter` and `createWorkerPainter` now draw every kind by default (they drew scatter and line, and scatter); pass `kind` to keep a painter to some. `WebglUnsupported.reason` is now only `"point-size"` (a scatter whose points are wider than the driver draws: left out, `drawn: false`, for another painter): bars, curves, `connectGaps` and the area's fill are drawn. The worker painter lists bars in `painter.get("unsupported")` (`WorkerUnsupported`, reason `"bars"`) and leaves them to another painter.
