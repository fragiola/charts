---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

Painters never skip silently, and do not leak.

- The worker painter sends its worker nothing more once it stopped painting (`paint-stats.error`): no frame, and no values, tails or drops of series either.
- The canvas painter keeps whether a colour hides what is under it for the last exact frame's colours only, not for every colour string a paint function or the themes went through.
- The engine forgets a deleted series' dropped head: what it kept per series id to move the focused point and the selection (`points.shift`) no longer outlives `data.delete`.
- The WebGL painter finishes a stream's uploads. A series it derives (a monotone or step curve, `connectGaps`, a stack, a log axis) compares its new values with the slots it has and writes from the first that changed, into the same buffer, a dropped head kept in place, instead of uploading the whole series at every append: a big series fed a point a frame is whole after a few frames instead of never. Without the data store, a big series keeps its last whole upload drawn while the next one arrives.
- An update that lowers the last x no longer marks a WebGL line's x as unsorted until the next full upload (it drew every segment, and no level of detail, meanwhile).
- A `light-dark()` colour token is resolved by the canvas element's colour scheme (its computed `color-scheme`, and `prefers-color-scheme` where it allows both) on the canvas, WebGL, worker and crosshair painters: `CanvasHost.colorScheme(element)` (optional; `canvasHostOf` gives it) and `readChartTokens(style, seriesIds, scheme?)`. WebGL and the worker left such a series out silently, and the canvas painted it in another series' colour.
- A colour no painter can parse is never silent: the WebGL and worker painters list the series in `painter.get("unsupported")` with the new reason `"color"` (`drawn: false`); the canvas painter draws it in the canvas element's own colour, never in the colour the context held before.
- The WebGL painter draws a line's dash (the `dash` token, on a line and an area's edge), along the line as the canvas strokes it and starting again after a gap. The `"dash"` reason of `painter.get("unsupported")` is left for a list of more than 16 lengths, drawn solid.
- `MarkStyle.dash` (`readonly number[]`, CSS pixels) dashes a mark's stroke on the canvas and WebGL marks painters; a path starts the list again.
