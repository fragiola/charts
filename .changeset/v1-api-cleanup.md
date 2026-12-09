---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The API cleanup before v1: what writing the documentation showed. Nothing was published, so every item below is a breaking change made while it is free.

**The bus**

- The payload's schema is checked before the middleware chain (it was after): a middleware never sees an unknown command or a payload that is not the command's shape, and a payload it replaces is validated again.
- An error's `path` has one base: a JSON Pointer into what the caller gave. `dispatch` points into the envelope (`/command`, `/payload`, `/payload/seriesId`, `/payload/commands/1/payload/axisId`; an unknown command is at `/command`); `run`, `can` and `check` into the payload (`/seriesId`, `/`). A batch step's path now goes through its `/payload` (`/commands/1/payload/axisId`, was `/commands/1/axisId`), and the `issues` of an invalid step point the same way.
- `can` and `check` take the same `RunOptions` as `run`, so a middleware reads the `meta` in a dry run.
- `ChartModelOptions.now` is gone: nothing read it.
- Every command's payload schema is one object at its top (`type: "object"`, no `oneOf`), as a tool definition's input schema must be. `viewport.zoom` and `viewport.fit` list the fields of both their forms; a payload that mixes or misses them is still `invalid_payload`, answered before any middleware. Their TypeScript payloads are unchanged. `chartFocusSchema` has `type: "object"` at its top.
- `COMMANDS` is a `ReadonlyMap<CommandName, CommandInfo>` (name, description, schemas). The 34 command definitions (`seriesHide`, `viewportZoom`, …, `batch`) and the `CommandDefinition` type are no longer exported: their reducers needed a context only the model has. A command's schemas are `COMMANDS.get(name)`.

**Painters**

- The mark painters speak `get` / `run` as the series painters do: `MarksPainter` and `MarksWebglPainter` have `get("paint-stats")` (was `stats()`), `run("repaint")` (was `repaint()`) and `run("set-style", { style })` (was `setStyle(style)`), typed by `MarksPainterGetMap` / `MarksPainterActionMap` and their WebGL counterparts.
- `CanvasPainter.get("unsupported")` answers an empty list, so the three series painters answer the same keys; `CrosshairPainter.run` is typed by `CrosshairPainterActionMap`.
- `WorkerPort.postMessage` takes its transfer list as options (`postMessage(message, { transfer })`), the form a `Worker`, a `MessagePort` and a worker's own scope share: `serveWorkerPainter(self)` needs no cast. A hand-written port reads `options?.transfer`.
- `ChartWorkerCanvas` follows a new engine of its root (another document, model or data): it renders a new canvas for a new worker and stops the old one. It kept the old engine's painter; no `key` is needed now.

**Engine and root**

- A drag the browser cancels (`pointercancel` under `touchAction="pan-y"`) ends where its last drawn step left it: the pan's closing commit moves nothing more (it applied the moves no frame had drawn).
- Where nothing can measure (no `ResizeObserver` and a 0 × 0 box, as in jsdom), the chart keeps `initialSize` or its pixel `width` / `height`; `hostOf(element).observeSize` no longer reports that 0 × 0 measure.
- The painters ship no colour: a mark no token colours takes the canvas' computed `color`, and where a style gives none, `currentColor` (it was a literal `#000`).
- The painters read their tokens again when the `class` or `data-theme` of the canvas or of one of its ancestors changes, not only the root element's: a theme scoped to a section of the page is followed with no `refresh-tokens` call.

**Parts**

- `Chart.FocusIndicator` no longer writes `data-focused` (it was always there while the indicator is rendered), and `Chart.Gridlines` no longer writes `data-edge` (gridlines are on no edge).

- `ChartDataTableRow.x` is `key` and `ChartDataTableCell.y` is `value`: they are named for what they hold (a horizontal bar's row is keyed by its `y` and its cell holds its `x`).
- `placeTooltip`'s `offset` defaults to 8 (it was 0): the default of `Chart.Tooltip`, which now has none of its own.
- `Chart.Points` takes `max` (default 5000, the limit it had): the most points drawn as elements.
- `useChartLegendItem` returns typed `props` (`ChartLegendToggleProps`, was `Record<string, unknown>`), and `useChartLayout` returns the `BufferView` the engine's `view.layout` is (it was typed as its base, `LayoutView`).

**Types and messages**

- `CoordinateSystem.kind` is `"cartesian"` (it admitted `"polar"`, which nothing produces).
- Validation messages name a series with its article ("an area series").

**Exports**

- Removed from `@fragiola/charts/canvas` (the painters' machinery, never an API): `rasterCounts`, `rasterDensity`, `rasterMask`, `rasterSquares`, `circleMask`, `shapeMask`, `parseCanvasColor`, `PointMask`, `RasterRegion`, `traceBars`, `BarsContext`, `TraceBarsOptions`, `paintBuffers`, `resolveLooks`, `BufferLooks`, `BufferPaintStats`, `PaintBuffersOptions`, `backingStore`, `BackingStore`, `DeviceSize`. Kept: `traceMark` with `TraceContext` (a layout's mark on an app's own canvas, the canvas counterpart of `markPath`) and `normalizeColor` (what a custom host's `parseColor` is made of).
- Removed from `@fragiola/charts/webgl`: `encodeValues`, `splitValue`, `tessellateBuffers`, `Tessellation`, `GeometryBatch`, `StreamRange`.
- Removed from the main entry: `lowerBound`, `MIN_MAX_BLOCK`, `runOffsets`, `columnAt`, `indexAt`, `angleOf`, `inRings`, `inSweep`, `sizeFactor`, `scaleAxisTransform`, `pointAxisTransform`, `emptyMarkBuffers`; `createSpatialIndex` with `SpatialIndex`, `SpatialIndexOptions` and `IndexedSeries` (the engine uses `createScatterIndex`); and what no v1 chart draws: `createSequentialScale` (`SequentialScale`, `SequentialScaleOptions`), `binValues` (`BinOptions`, `Bins`), `estimateDensity` (`DensityOptions`, `DensityCurve`), `downsampleOhlc` (`OhlcBars`), `summarizeQuartiles`, `quantileSorted` (`QuartileSummary`). The run types a layout emits (`ArcRun`, `RibbonRun`, `CandleRun`, `BoxRun`) stay.
- `MarkStyle`, `Rgba` and `PointShape` have one home, the main entry (`MarkStyle` came from both `/canvas` and `/webgl`, `Rgba` and `PointShape` from `/canvas`).
- Every type a public signature names is exported: `TraceOptions`, `AreaBase`, `PathSink`, `CellBox`, `ScatterCells`, `SampleGroups`, `LogAxis`, `IdleBudget`, `MarkRunBase` from the main entry, `AxisLine` from `/worker`, `SvgPartProps` and `HtmlPartProps` from `@fragiola/charts-react`. `pnpm build` checks it on the built declarations.
