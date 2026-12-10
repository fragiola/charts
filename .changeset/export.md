---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
"@fragiola/charts-angular": minor
"@fragiola/charts-svelte": minor
---

Export: a new opt-in entry `@fragiola/charts/export` (mirrored by `@fragiola/charts-react/export`, `-vue/export`, `-angular/export` and `-svelte/export`; the main entries never import it) turns a chart into an SVG string, a PNG `Blob` or a CSV string, and never downloads anything. `exportSvg(root, { painters?, background? })` clones the root's SVG layers in document order with their computed presentation properties (resolved `var()` and `light-dark()`) as attributes, and embeds each canvas as an `<image>` of its painter's snapshot (`painters: { canvas, painter }[]`; a 2D canvas with no painter is copied as it is); HTML parts (tooltip, legend, data table) are not exported. `exportPng(root, { pixelRatio?, background?, painters? })` rasterises that SVG. `exportCsv(model, data, { seriesIds?, header?, value? })` writes the data table's rows (`chartDataTable`: each series' values, then the fields it shows): headers are ids (`<seriesId>.<field>` for a field), numbers as they are, times ISO 8601 with the axis zone's offset, a band axis' categories, RFC 4180 quoting and CRLF lines.

Every painter (`createCanvasPainter`, `createCrosshairPainter`, `createMarksPainter`, `createWebglPainter`, `createMarksWebglPainter`, `createWorkerPainter`) gains `snapshot(): Promise<ImageBitmap>`, read through the hosts' new optional `createImageBitmap` (a canvas painter draws a pending change first; WebGL draws again and reads in the same task, with no `preserveDrawingBuffer`; the worker answers a new `snapshot` protocol message, `WorkerSnapshot`, from its `OffscreenCanvas`, which needs the worker scope's `createImageBitmap`, now on `WorkerPort`).

The adapters bind the exports to the enclosing root: `useChartExport()` in React, Vue and Svelte, `injectChartExport()` in Angular, returning `{ svg(options?), png(options?), csv(options?) }` with the painters mounted in that root collected for the app (one list per root, no module state).
