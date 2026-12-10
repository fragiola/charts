# @fragiola/charts-react

## 0.2.0

### Minor Changes

- [#71](https://github.com/fragiola/charts/pull/71) [`d30a387`](https://github.com/fragiola/charts/commit/d30a387d928cd6d4025a4fce86608849af903411) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Annotations: reference lines, bands, regions and point notes as document state. The document's new `annotations` field (`AnnotationJson[]`: `{ id, kind: "line", axisId, value }`, `{ id, kind: "band", ranges }` reusing the brush's `AxisRange`, `{ id, kind: "point", values }` or `{ id, kind: "point", at: PointRef }`, each with `extent?: boolean`) is changed by the commands `annotation.add`, `annotation.set` and `annotation.remove`, read with `get("annotations")`, validated (unique ids, known axes and series, one range or value per dimension), published in `schema/chart.json` (`annotationSchema`) and restored by `restoreCommands` (`ChartInteraction.annotations`). `ChartTypes` takes an optional `annotationId` (`AnnotationIdOf<T>`), so existing registries still compile. `ChartView.annotations` places them in pixels from the axes' maps (`AnnotationView`, over `AnnotationViewBase`: a line's ends, a band's rectangle cut at the plot, a point; a label anchor and `inPlot`), so zoom and pan run no layout; `dataExtentOf` counts an annotation with `extent: true`; `get("summary")` lists them. `series.remove` removes the point notes at its points; `axis.remove` is refused while an annotation is placed on the axis.
  
  New parts in React, Vue, Angular and Svelte: `Chart.Annotations` (a `g`, one `Chart.Annotation` or the app's children per annotation, a `kind` filter) and `Chart.Annotation` (a `line`, `rect` or `circle` with `data-charts-part="annotation"`, `data-annotation-id`, `data-kind`, `data-in-plot`), unstyled and with no text: labels are the app's SVG at the core's anchor. `Chart.Root` takes a controlled `annotations` prop (Angular: input), brought to the model in one batch when it differs and seeding a model the root creates (`ChartRootControlled.annotations`); `typedChart` lists the new parts.

- [#71](https://github.com/fragiola/charts/pull/71) [`55ce3bc`](https://github.com/fragiola/charts/commit/55ce3bc792966554b83753ef547016160a2df4ae) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Axis polish. `AxisDescriptor.alignTicks` (an axis id) puts a linear axis' ticks on another linear axis' gridlines: the other axis is built first, then this one's unzoomed domain widens to as many ticks on a round step (1, 2, 2.5 or 5 × 10ⁿ) that covers its data; a zoomed aligned axis is its own (an unzoomed one follows the other axis' zoomed ticks), and `nice` is not read on it. Validation refuses a missing axis, another dimension, a scale that is not linear, or a loop; `axis.remove` is refused while another axis aligns on it.
  
  `ChartDocument.weekStart` (`WeekStart`, ISO 8601: 1 Monday, the default, to 7 Sunday) with an axis override (`AxisDescriptor.weekStart`) sets the day weekly ticks fall on, in the axis' zone; `chart.set` takes and answers it beside `timeZone` (its result gains `weekStart`). `timeTicks` and `timeIntervalBounds` take an optional `weekStart`, and `TimeScale` carries one (`createTimeScale({ weekStart })`; optional in the type, read as 1 when absent).
  
  `AxisDescriptor.barInterval` (`BarInterval`: `"minute"`, `"hour"`, `"day"`, `"week"`, `"month"`, `"quarter"` or `"year"`, valid on a time axis only) puts bar series on a time axis: each bar spans the calendar interval its `x` is in (`timeBarSpan`, a new export: `[floor(x), ceil(x))` on the axis' zone, so months differ in width and a DST day is 23 or 25 hours wide), laid out as a band axis' bars (`bandPadding`, `barGap`, `barMode`; floating bars and rules too), and the axis' extent reaches the end of the last interval. `BandLayout.bandwidth` may be a function of the index. Such a bar is joined by its x, not its index: the hover points, the tooltip's `pointValues(...).along`, the data table (`byIndex: false`), CSV export, the keyboard walk and `pointsInBrush`. `AxisView.barInterval` and `SeriesView.barInterval` name the interval. A zoom or a pan stays a transform: the rectangles are laid out once. A horizontal bar is inferred when its y axis is a time axis with a `barInterval` and its x axis is not; a band axis places bars first (a band y over a time x with an interval stays horizontal).

- [#69](https://github.com/fragiola/charts/pull/69) [`321298a`](https://github.com/fragiola/charts/commit/321298ae4d637727e45cedfff6aa3b0e3488b64c) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Bubbles: a scatter whose data has `fields.size` (rows: `SeriesSpec.size`) draws each point with an area proportional to its size, on one square-root scale over `[0, max |size|]` shared by every sized series of the chart (hidden ones counted, so hiding a series never rescales the others), mapped to the series' new `sizeRange` option (`[min, max]` radius in CSS pixels, default `[2, 24]`; document, `series.add`, `series.set`, `SeriesSpec`). A size of 0, below 0 or missing draws no point and is passed over by the keyboard. `SeriesView` gains `sizeRange` and a lazy `radii` (its circle run's `r` column); `ChartPointDatum`, `HoverTarget` and `FocusTarget` carry `r` (and the datum its `size`); `pointValues` lists the `size` field; `tooltipAnchor` and `placeTooltip` open a point's tooltip past its radius. New core exports `SIZE_FIELD`, `DEFAULT_SIZE_RANGE`, `sizeColumnOf`, `sizeMaxOf` and `sizeRadius`. The hover picks a bubble within `max(24, r)` of its centre. The canvas painter draws a radius per point (no raster or progressive path for sized series); WebGL and the worker list a sized scatter in `get("unsupported")` with reason `"size"`. `Chart.Point` takes its default radius from the datum, and `Chart.FocusIndicator` from the focused bubble.

- [#71](https://github.com/fragiola/charts/pull/71) [`e5a2640`](https://github.com/fragiola/charts/commit/e5a26404df41cb731e64229fae2bd803157cac3b) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Export: a new opt-in entry `@fragiola/charts/export` (mirrored by `@fragiola/charts-react/export`, `-vue/export`, `-angular/export` and `-svelte/export`; the main entries never import it) turns a chart into an SVG string, a PNG `Blob` or a CSV string, and never downloads anything. `exportSvg(root, { painters?, background? })` clones the root's SVG layers in document order with their computed presentation properties (resolved `var()` and `light-dark()`) as attributes, and embeds each canvas as an `<image>` of its painter's snapshot (`painters: { canvas, painter }[]`; a 2D canvas with no painter is copied as it is); HTML parts (tooltip, legend, data table) are not exported. `exportPng(root, { pixelRatio?, background?, painters? })` rasterises that SVG. `exportCsv(model, data, { seriesIds?, header?, value? })` writes the data table's rows (`chartDataTable`: each series' values, then the fields it shows): headers are ids (`<seriesId>.<field>` for a field), numbers as they are, times ISO 8601 with the axis zone's offset, a band axis' categories, RFC 4180 quoting and CRLF lines.
  
  Every painter (`createCanvasPainter`, `createCrosshairPainter`, `createMarksPainter`, `createWebglPainter`, `createMarksWebglPainter`, `createWorkerPainter`) gains `snapshot(): Promise<ImageBitmap>`, read through the hosts' new optional `createImageBitmap` (a canvas painter draws a pending change first; WebGL draws again and reads in the same task, with no `preserveDrawingBuffer`; the worker answers a new `snapshot` protocol message, `WorkerSnapshot`, from its `OffscreenCanvas`, which needs the worker scope's `createImageBitmap`, now on `WorkerPort`).
  
  The adapters bind the exports to the enclosing root: `useChartExport()` in React, Vue and Svelte, `injectChartExport()` in Angular, returning `{ svg(options?), png(options?), csv(options?) }` with the painters mounted in that root collected for the app (one list per root, no module state).

- [#69](https://github.com/fragiola/charts/pull/69) [`2c3d9e1`](https://github.com/fragiola/charts/commit/2c3d9e13de33007156c897bddd73fd0df586eaa0) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Horizontal lines and areas: a line or an area series with `orientation: "horizontal"` (explicit only, never inferred; in a document, `series.add`/`series.set`, or a row spec's new `SeriesSpec.orientation`) runs along y and measures on x, a vertical profile or a horizontal area. Its data is sorted along y: `data.set(id, values, { sorted: "y" })` validates an ascending y (refused otherwise, on `set`, `append` and `update`), takes x in any order with a missing x as a gap, and marks the series `StoredSeries.sortedY`. The view samples it along y and projects it in place; an area closes on points at the x axis' zero (`SeriesView.base`), a ranged one (`fields.base`) on its base. Its curve follows y (`TraceOptions.along: "y"`); the hover finds the point nearest the pointer's y; the arrows walk it along y (Up on a value axis); the data table joins it on y; its series carries `data-orientation="horizontal"`. Canvas and the worker draw it; WebGL lists it in `get("unsupported")` with the new reason `"orientation"`. A horizontal line or area in a stack is refused. The keyboard now walks a horizontal rule on a value y axis upwards (Up is next), as its points ascend.

- [#71](https://github.com/fragiola/charts/pull/71) [`dc42f15`](https://github.com/fragiola/charts/commit/dc42f1547737f315426bf19e951a733a0f83d957) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Parts and typing polish. The default legend's and tooltip's inner elements are parts of their own in React, Vue, Angular and Svelte, each with `render` (Vue `as` and `#render`; Angular a directive on the app's element; Svelte the `render` snippet), `className` / `class` and `style`: `Chart.LegendMarker` and `Chart.LegendLabel` (inside `Chart.LegendItem`, reading its `ChartLegendItemState`), `Chart.TooltipTitle` (inside `Chart.Tooltip`), `Chart.TooltipItem` (`point`, state `ChartTooltipItemState`: `point`, `seriesIndex`, `kind`, `target`, `values`, `tooltip`), `Chart.TooltipMarker`, `Chart.TooltipLabel` and `Chart.TooltipValue` (`field?: PointValueField`, `"base" | "size" | "value"`; state `ChartTooltipValueState`; nothing for a field the point lacks). A label writes the series' id, a title and a value the root's `format`, unless the app gives children. The children-less `Chart.Legend` and `Chart.Tooltip` render the same markup as before (built from these parts in React, Vue and Svelte; Angular keeps its template, with the same markup); `typedChart` lists the new parts.
  
  Typed rows: `SeriesSpec<F>` and `ChartSpec<F>` type `x`, `y`, `base` and `size` as the rows' fields (`F` defaults to `string`, so existing code compiles); `FieldOf<Row>`, `RowWithFields<Row, F>` and `defineSeries<Row>()(series)`, which checks a list of series against the rows' type and keeps its literal fields. React's `Chart.Root` (and `typedChart`'s `Root`) is generic over its rows: with literal series fields, a field no row has fails to compile on `rows`; series typed with any `string` check nothing, as before.
  
  `SeriesJson.id` and `AxisJson.id` (`JsonIdField<Id>`) are required by the types when the registry names the ids as a literal union, and stay optional when they are any `string`. The JSON Schemas and what a document loads are unchanged. `PointFieldValue.field` is typed `PointValueField`.

- [#69](https://github.com/fragiola/charts/pull/69) [`650fbe9`](https://github.com/fragiola/charts/commit/650fbe91128d794fbd71e416bfcc191901601499) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The `"rule"` series kind: one segment per point, from its `fields.base` (or the value axis' zero) to its value, standing on x or, on a band y axis, sideways (`orientation`): lollipops, dumbbells and error bars. A rule takes no `stack`. `SeriesView` holds its value ends (`points`), its base ends (`base`) and its segments (`path`); its buffers are a polyline with breaks, so WebGL and the worker draw the stems. New core geometry `ruleSegments`, `rulePath` and `ChartRuleDatum`; `drawnPoints` takes an `end` (`"value"` or `"base"`). New parts in every adapter: `Chart.Rules` and `Chart.Rule` (a `path`, `data-charts-part="rule"`, a `cap` in pixels), and `Chart.Points end`; a rule series' default structure is its rules under its points. The canvas and worker painters draw stems, caps and heads from the tokens `cap`, `value-point-size` and `base-point-size` (none by default); WebGL draws the stems and lists `rule-ends` in `get("unsupported")` when a cap or a head is asked for. Hover, keyboard navigation, the data table and `pointsInBrush` reach rule points in any stored order.

- [#69](https://github.com/fragiola/charts/pull/69) [`b132c1e`](https://github.com/fragiola/charts/commit/b132c1e230373d0ee67b32ff6fb53d050659508b) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Streamgraphs and bump charts: `StackOffset` gains `"silhouette"` (each index centred on zero) and `"wiggle"` (a baseline that moves for the least weighted slope), and `StackOrder` gains `"inside-out"` (the largest series in the middle), in `stackSeries`, the document's `stackOffset` and `stackOrder` and `axis.set`. A `"silhouette"` or `"wiggle"` stack's value axis spans its layers only, without zero; a stack on a log axis is still refused. New core transform `rankColumns(columns, { order, ties })` (with `RankOptions`, `RankedColumn` and `VALUE_FIELD`): each series' rank per index as `y`, the value it was ranked by in `fields.value`, which `pointValues` lists (the tooltip's `data-field="value"`) and the data table shows as a column.

- [#69](https://github.com/fragiola/charts/pull/69) [`a8e8f54`](https://github.com/fragiola/charts/commit/a8e8f54053962e24934f01ab8a67195b40ad3f3f) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Two-field series: a bar or an area series whose data has a `fields.base` column is drawn from `base` to its value (range areas and error bands, floating bars, column ranges and x-ranges). `SeriesSpec.base` names the column from rows; value axes span both values without forcing zero; `waterfallColumns` turns step values into floating bars. The hover target, the focus and selection records carry the point's `fields`, `pointValues` lists the `base`, `SeriesView.baseLine` and `Chart.Line edge="base"` draw the lower edge, `Chart.Bar` gains `base`, `fields` and `data-decreasing`, and the data table shows one column per field (`field` on its columns, cells and sort; `data-field`). A stacked series ignores its `base`.

### Patch Changes

- [#69](https://github.com/fragiola/charts/pull/69) [`0a58fda`](https://github.com/fragiola/charts/commit/0a58fda9718e5c7c2076122178b7204edcf8bae6) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Fixes from the review of the cartesian types: a downsampled range area whose base breaks where its top does not (or the other way round) fills one shape per stretch both edges have, instead of a wedge across the gap; a range's missing base breaks its fill even with `connectGaps`, as WebGL draws it; a rule series makes its segments' buffers only when a painter reads them, so an append drawn in SVG or on a canvas lays out nothing; the data table adds a column only for the fields a series shows (a range's `base`, a bubble's `size`, a ranked series' `value`, the fields the tooltip writes), never for an OHLC's `open`, `high` and `low`, a bin's `x1` or an app's own fields. Arrows walk a horizontal bar on a value y axis upwards (Up is next), in screen order, as they walk every series laid along y.
- Updated dependencies [[`d30a387`](https://github.com/fragiola/charts/commit/d30a387d928cd6d4025a4fce86608849af903411), [`55ce3bc`](https://github.com/fragiola/charts/commit/55ce3bc792966554b83753ef547016160a2df4ae), [`321298a`](https://github.com/fragiola/charts/commit/321298ae4d637727e45cedfff6aa3b0e3488b64c), [`0a58fda`](https://github.com/fragiola/charts/commit/0a58fda9718e5c7c2076122178b7204edcf8bae6), [`e5a2640`](https://github.com/fragiola/charts/commit/e5a26404df41cb731e64229fae2bd803157cac3b), [`2c3d9e1`](https://github.com/fragiola/charts/commit/2c3d9e13de33007156c897bddd73fd0df586eaa0), [`dc42f15`](https://github.com/fragiola/charts/commit/dc42f1547737f315426bf19e951a733a0f83d957), [`650fbe9`](https://github.com/fragiola/charts/commit/650fbe91128d794fbd71e416bfcc191901601499), [`b132c1e`](https://github.com/fragiola/charts/commit/b132c1e230373d0ee67b32ff6fb53d050659508b), [`a8e8f54`](https://github.com/fragiola/charts/commit/a8e8f54053962e24934f01ab8a67195b40ad3f3f)]:
  - @fragiola/charts@0.2.0

## 0.1.0

### Minor Changes

- [#52](https://github.com/fragiola/charts/pull/52) [`967fa0f`](https://github.com/fragiola/charts/commit/967fa0f70b489830bfdf0dbd8d700c2d09b0097d) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The rules a root and its parts follow are in the core, so every adapter renders the same chart:
  `chartRoot` (the model and the engine a root creates, its controlled values and the changes it
  reports, its insets and its first size), `chartSource` (a chart made from rows, moved from the
  React package), and the parts' geometry: `axisEdgePosition`, `axisOutward`, `tickLabelPlace`,
  `crosshairLine`, `brushView`, `sameBrushView`, `brushSlider`, `brushHandlePlace`, `drawnPoints`,
  `selectedPoints`, `tooltipAnchor`, `pointValues` and `layoutStep`. `AxisEdge`, `ChartBrushView`,
  `ChartBrushRange` and `ChartPointDatum` are now core types (still exported by
  `@fragiola/charts-react`, which re-exports the core). The React parts use them; their behaviour
  is unchanged.

- [#53](https://github.com/fragiola/charts/pull/53) [`1a3030e`](https://github.com/fragiola/charts/commit/1a3030ef259f76f8ba88ad6b208a0f23effdfe07) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `@fragiola/charts-angular` reaches the React package's parity: `[chartDataTable]`,
  `[chartDataTableHeader]` and `[chartDataTableSort]` (multi-series, sortable with `[(sort)]`,
  virtualised, the app's cells, header and caption as `chartDataTableRowTemplate`,
  `chartDataTableHeaderTemplate` and `chartDataTableCaptionTemplate`, the default structure written
  with the root's `format`), and the opt-in entries as ng-packagr secondary entries:
  `@fragiola/charts-angular/canvas` (`[chartCanvas]`, `[chartCrosshairCanvas]`,
  `[chartMarksCanvas]`), `/webgl` (`[chartWebgl]`, `[chartMarksWebgl]`), `/worker`
  (`*chartWorkerCanvas`, structural: another engine renders the app's canvas again for another
  worker) and `/format` (`chartFormat`, `[chartAxisTickLabels]`), each re-exporting its core entry.
  A painter part's painter is its `painter` signal.

- [#53](https://github.com/fragiola/charts/pull/53) [`1ec0060`](https://github.com/fragiola/charts/commit/1ec006019a8cdcee557abd2b46c97748ff032d1a) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `@fragiola/charts-angular`, the Angular adapter (Angular 22, zoneless): every part of the SVG
  layer as a standalone directive on the app's own element (`[chartRoot]`, `[chartPlot]`,
  `[chartLayer]`, `[chartSeries]`, `[chartLine]`, `[chartArea]`, `*chartBars`, `[chartBar]`,
  `*chartPoints`, `[chartPoint]`, `[chartSelectedPoints]`, `[chartMarks]`, `[chartMark]`,
  `[chartGuides]`, `[chartGuide]`, `[chartAxis]`, `[chartAxisLine]`, `*chartAxisTicks`,
  `[chartAxisTick]`, `[chartAxisTickMark]`, `[chartAxisTickLabel]`, `[chartGridlines]`,
  `[chartCrosshair]`, `[chartCrosshairLine]`, `[chartCrosshairMarker]`, `[chartFocusIndicator]`,
  `[chartTooltip]`, `[chartLegend]`, `[chartLegendItem]`, `[chartBrush]`, `[chartBrushHandle]`,
  `[chartEmpty]`, `[chartLiveRegion]`; `CHART` lists them) with the React package's contract: the
  same elements, `data-*` attributes, state, keyboard and ARIA, written the Angular way (item
  templates, a `state` signal on each part, `[(viewport)]` and the other two-way bindings and
  `…ChangeDetails` outputs on the root). The lower layer is its injection functions
  (`injectChart`, `injectChartSelector`, `injectChartRef`, `injectChartAxis`, `injectChartSeries`,
  `injectChartLegendItem`, `injectChartHover`, ...), returning signals. The core is re-exported
  whole.

- [#29](https://github.com/fragiola/charts/pull/29) [`917e431`](https://github.com/fragiola/charts/commit/917e431f2824cb907056a78bdcd1ce3088ea4512) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The canvas painter at volume, on any pixel ratio and under forced colours.
  
  - Bars are traced from the series buffers through its transform with their edges on device pixels, one path per series (`traceBars`); `--charts-bar-opacity` and `--charts-bar-radius` (and their per-series forms) style them. `PaintMark.bars` is built only when a paint function reads it.
  - The big-scatter path takes round, translucent and mixed-size points: beyond the plot's pixels they are counted per cell and each pixel is blended once (`rasterCounts`), in the level of detail, the progressive frame and the gesture steps.
  - The backing store is sized from the element's device pixel content box where the browser gives it (`CanvasHost.observeDeviceSize`, `backingStore(width, height, pixelRatio, device)`), so fractional ratios draw crisp one-pixel lines and bar edges; a resize keeps the last picture until the new one is painted.
  - The theme is read again when `forced-colors` or `prefers-contrast` changes, beside the class and `prefers-color-scheme`. A colour canvas keeps in another space (`oklch(...)`) or a system colour reaches the raster paths as RGB (`normalizeColor`, `CanvasHost.parseColor`). The library ships no colour: an app maps its tokens to system colours inside `@media (forced-colors: active)`.
  - A zoom step over downsampled lines re-stamps the last frame's ink on device pixel columns instead of stretching the picture (`PaintStats.restamps`).
  - During a gesture the exact frame waits for a rest as long as the last exact frame took (it was one frame with no step): a step that comes a frame late on a slow page no longer starts a repaint that holds the next steps back.
  - The crosshair painter's marker is no longer clipped to the plot, like `Chart.CrosshairMarker`.
  
  Changed: bars drawn by the canvas painter in token mode are snapped to device pixels (they were drawn at fractional positions); `--charts-bar-opacity` and `--charts-bar-radius` are now read by the canvas painter, so a theme that already set them for its SVG bars sees them on canvas too.

- [#27](https://github.com/fragiola/charts/pull/27) [`0730853`](https://github.com/fragiola/charts/commit/07308531aaa175d15d11ddc19c8001d4a6bd9780) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Stacked areas, bars and band axes in the view. A line or an area with a `stack` is drawn from its layer (`SeriesView.stack`, its lower edge in `base`), along its `curve` and over its gaps with `connectGaps`, on SVG and on the canvas painter (`PaintMark.base`). Bars are horizontal when their y axis is the band axis (or by `orientation`), pile by `stack` or the band axis' `barMode`, fill the axis with `stackOffset: "expand"`, and follow the band axis' `bandPadding`, `bandPaddingOuter`, `bandAlign` and `barGap`; `barRects` takes the same options and `BarRect` carries its anchor. A band axis zooms and pans: `viewport.zoom` and `viewport.pan` take band places (band `i` is `i` to `i + 1`, never less than one band shown), `createBandScale` takes the span `shown` and gives `invert`, and the wheel and the drag act on the band axis when the chart has no other x axis. Bars are buffers in the space of their axes, so a zoom or a pan of either axis runs no layout. `viewport.zoom` by a factor zooms a log axis by ratios, and refuses a domain that reaches zero on it.
  
  Changed: `SeriesView.buffers` of a bar series are in band places and values under `SeriesView.transform` (they were pixels under the identity); a band `AxisView.domain` is the span of bands shown; `seriesBuffers` takes any `{ x, y }` columns.

- [#27](https://github.com/fragiola/charts/pull/27) [`4eeb3bb`](https://github.com/fragiola/charts/commit/4eeb3bbc9dfca9fa21f011e67dcf0dbe4abb36c6) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Curves. `traceLine` and `traceArea` trace a line or an area into any path sink (a 2D canvas context, or `createPathData()` for SVG) with a `curve` (`"linear"`, `"step-before"`, `"step-after"`, `"step-middle"`, or `"monotone"`, which never overshoots) and `connectGaps`; `linePath` and `areaPath` take the same options, and `areaPath` a stacked area's lower edge as its base.

- [#27](https://github.com/fragiola/charts/pull/27) [`a9cf011`](https://github.com/fragiola/charts/commit/a9cf011707a7c13a9f100d1682469e8d1b15fd21) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Scales and ticks hardened. Linear ticks and nice domains are exact decimals at any magnitude (`±1e50`), never `-0`, keep an end that is a tick but for its last bit, and stop at a thousand. A log scale has one tick on a domain with no width, linear ticks inside a decade that holds no power, exact powers of ten, and never throws on a domain that reaches zero. Time ticks gain weeks (`TimeUnit` `"week"`, on Mondays, between two days and a month), and below a day the hour the clocks repeat keeps its ticks, so they stay evenly spaced across a DST change.
  
  Changed: a span of about one to three months is ticked in weeks where it was ticked in months; code that switches on `TimeInterval["unit"]` gains the `"week"` case.

- [#27](https://github.com/fragiola/charts/pull/27) [`693e7e2`](https://github.com/fragiola/charts/commit/693e7e2df1861249905c53cc314040c3f3eece1e) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Stacks. `stackSeries(columns, { offset, order })` piles columns index by index (`"diverging"` by default, `"none"`, `"expand"` for 100 %; `"series"` or `"reverse"` order; a missing value is a gap that adds nothing, a zero total stays at zero), and `seriesStacks(state, data, visibleOnly)` gives the stacks of a chart. The document gains a series' `stack`, `curve`, `connectGaps` and `orientation`, and an axis' `stackOffset`, `stackOrder`, `bandPadding`, `bandPaddingOuter`, `bandAlign` and `barGap`. `dataExtentOf` counts stacks by their layers and bars down to zero beside the other series of the axis, leaves values at or below zero out of a log axis' extent, and widens data with a single value (`widenDomain`). A log axis' `extent` or viewport that reaches zero is a validation issue.

- [#31](https://github.com/fragiola/charts/pull/31) [`d3e62c6`](https://github.com/fragiola/charts/commit/d3e62c61bad91a2b5bbb4de4e17a6aaa701fa178) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The data table joins every series, sorts and holds any number of rows; a series has a cue that is not its colour; the chart's summary is data.
  
  - `Chart.DataTable` shows several series in one table, joined on x: a row per x, a column per series, a row per point when two share an x, an empty cell where a series has none (`data-empty`). `seriesIds` picks them (default: every series of the document). Bars are joined by their place.
  - Sorting: `Chart.DataTableHeader` is a column header (`aria-sort`, `data-sorted`), `Chart.DataTableSort` its button. `sort`, `defaultSort` and `onSortChange` (`ChartTableSort { seriesId?, direction }`) control it; points with no value come last in both directions.
  - Any size: only the rows in view are rendered, `aria-rowcount` and `aria-rowindex` give the real ones, and past the height a browser can lay out the scroll is mapped onto the rows, so the last of a million is reachable.
  - `caption` (yours) renders a `caption` and names the scroller, a `region`; the scroller is a tab stop. `header` takes your header cells (`null` for none). With no children the cells show the root's `format`.
  - Core, for another adapter: `joinSeries`, `orderRows`, `windowRows`, `storedColumn` (`SeriesJoin`, `RowOrder`, `RowWindow`, `TableColumn`, `SortDirection`).
  - The summary as data: `engine.get("summary")` and `useChartSummary()` give `ChartSummary` (each series' kind, points and extents, how many are shown, each axis' scale and extent; `chartSummary(state, data)`). You write the sentence and point `aria-describedby` at it.
  - A dash per series on canvas: `--charts-series-<id|n>-dash` (and `--charts-dash`), a list of lengths as in `stroke-dasharray`. The 2D and worker painters draw it; WebGL lines do not, and say so: `painter.get("unsupported")` lists such a series with `reason: "dash"` and `drawn: true` (`WebglUnsupported.reason` is now `"point-size" | "dash"`).
  - Five point shapes on every painter (`--charts-point-shape`, `--charts-series-<id|n>-point-shape`): `square`, `circle`, `diamond`, `triangle`, `cross`. `Chart.Point` and `Chart.Points` take `shape` on SVG (`data-shape`). Core: `POINT_SHAPES`, `PointShape`, `pointShapeOf`, `pointShapePath`, `tracePointShape`, `pointShapeCovers`; `/canvas`: `shapeMask`, `parseDash`.
  
  Changed:
  
  - `Chart.DataTable`'s `seriesId` is `seriesIds`; its children take a `ChartDataTableRow` (`{ row, x, cells }`, a `ChartDataTableCell` per series) in place of `ChartDataRow`; a row carries `data-row` (its place in the table) where it carried `data-index`.
  - Inside a root with no `header`, the table renders sortable headers labelled with the app's own strings: each series' id, and for the x column the x field of a chart made from rows (`SeriesSpec.x`), else the x axis' id; pass `header` for your words, or `header={null}`.
  - The table's scroller has `tabIndex={0}`.
  - `SeriesTokens` has `dash`; `SeriesTokens.pointShape` is a `PointShape`.

- [#52](https://github.com/fragiola/charts/pull/52) [`d0efe27`](https://github.com/fragiola/charts/commit/d0efe270819d90676c2c6fe785319dbd07ebda40) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The data table's rules are in the core, so every adapter's `Chart.DataTable` shows the same table:
  `chartDataTable` (its columns, the app's names for its x column, the sort it follows, what a sort
  button asks for, a header's state, the join extended by appends and its rows). `ChartTableSort`,
  `ChartDataTableRow` and `ChartDataTableCell` are now core types (still exported by
  `@fragiola/charts-react`, which re-exports the core). The React data table uses them; its
  behaviour is unchanged.

- [#28](https://github.com/fragiola/charts/pull/28) [`f90250c`](https://github.com/fragiola/charts/commit/f90250c6571c846af1433704a8be6d7d35a97147) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The engine, production-shaped: charts synced by value, gestures complete on pointer and touch, robust sizing and server rendering.
  
  **Synced charts, with no shared layout.** `engine.get("hover-values")` is the pointer's value on every axis, and `engine.run("hover-at-value", { values: { [axisId]: value } })` hovers that place on another chart, whatever its size, insets and zoom (a dimension with no value is taken at the plot's middle; a place outside the plot clears the hover; an axis the chart does not have is answered `not_found`). A shared crosshair is then `subscribe` on one engine and `run` on the others, and a shared zoom is the same on the models (`viewport.zoom` with the committed domain, `transient` as it came). The library owns no group object.
  
  **Brush on two axes, and what a drag does.** The engine (and `Chart.Root`) takes `brushAxisIds`: one axis, or an x and a y axis for a rectangle, and `dragAction: "brush"` makes a plain drag brush (Shift then pans). The brush only marks the region: `viewport.fit` with `to: "brush"` zooms to it, and `pointsInBrush(state, data)` returns the points it holds for `selection.set`. A brush stays inside the plot when the pointer leaves it.
  
  **Touch.** Every pointer the chart follows is captured, both fingers of a pinch included; a second finger ends a pan with its commit before the two zoom; a third finger changes nothing; a press the browser cancels is not a tap; a tap's hover stays when the finger lifts. `touchAction` (`"none"` by default, `"pan-y"`, `"pan-x"`) leaves the page's scroll in one direction to the browser.
  
  **Sizing and server rendering.** `Chart.Root` takes `initialSize`: the size the chart is computed for before its element is measured, so `react-dom/server` renders the chart's structure (axes, ticks, paths) with no DOM and the client hydrates it without a mismatch, then takes its measured size. The insets and the direction are applied when the chart is created, not in an effect. A container with no size (hidden, collapsed, smaller than its insets) has a plot with no area, no hover and nothing drawn wrong.
  
  **The crosshair on a canvas.** `createCrosshairPainter` (`@fragiola/charts/canvas`) and `ChartCrosshairCanvas` (`@fragiola/charts-react/canvas`) draw the hover's lines and ring on a canvas of their own, straight from the engine: no React render and no DOM change per pointer move. The look is `--charts-crosshair-color`, `-width`, `-dash`, `-marker-size`, `-marker-color`, `-marker-width` and `-marker-fill` on the canvas element, or a paint function.
  
  Fixed: a line that runs over its gaps (`connectGaps`) now enters the plot from the last real point outside it, and a `"monotone"` curve keeps two points past each edge, so its shape no longer changes as a point leaves the plot (`visibleRange` takes a margin and the gaps' column; `DownsampleOptions` gains `margin` and `connectGaps`). A keyboard zoom on an axis that follows its data's end zooms around that end, and a drag towards newer data while a stream grows keeps the axis following.
  
  Changed: a pointer that leaves the plot after a touch no longer clears the hover (a mouse still does); a `pointercancel` on a press that had not moved selects nothing.

- [#27](https://github.com/fragiola/charts/pull/27) [`629fe82`](https://github.com/fragiola/charts/commit/629fe82584d47bfd76ac7e90ffcdb246c6c5ee66) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `@fragiola/charts/format` (and `@fragiola/charts-react/format`): tick, tooltip and data table formats through `Intl`, an opt-in entry with no dependency that the main entry never imports. `formatNumberTicks(values, { locale, notation, step })` writes an axis' numbers with the fraction digits of their step (`tickFractionDigits`), as shares (`"percent"`) or shortened (`"compact"`); `formatTimeTicks(values, interval, { locale, timeZone })` returns each tick's lines: its fine part (the clock time, the day, the month) and the coarse part (the day, the month and year, the year) only on the first tick and where it changes; `formatAxisTicks(axis, options)` labels any `AxisView` (a band axis from its `categories`); `formatNumber` and `formatDate` write single values for tooltips and the data table. Every string is `Intl`'s, in the app's locale (default the runtime's) and the chart's time zone (`model.get("time-zone")`); the `Intl` formatters are built once per locale, zone and options.

- [#27](https://github.com/fragiola/charts/pull/27) [`f8397b9`](https://github.com/fragiola/charts/commit/f8397b997262359fb2ecfcdc74c488efdc06ada9) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Great defaults: a chart from rows and a list of series kinds. `createDataTable(rows | columns, { fields, types })` copies an app's records once into typed columns (a `Date` is a time in epoch ms, a string a category index with its categories, a number a number; a value of another type is a gap listed in `issues`; a `Float64Array` column is kept as it is). `inferChart(spec, table)` writes a normal, explicit document from a `ChartSpec` (`series: [{ kind, x, y }]`): the scale of each axis from its field's type, a band axis' categories, each value axis' `extent` from the data (zero for bars, areas and stacks; `extents: "data"` leaves it to the store), `nice` on the linear axes something is measured on, a bar's `orientation`, a stack's offset and order, series ids from their fields; `validateChartSpec` returns what a table cannot draw, and `fillChartData(data, spec, table)` stores the series from the same columns (no copy). `createChartData().set` takes plain arrays, `Date`s and any typed array beside `Float64Array`s (`SeriesInput`, `floatColumn`), copied once; a `Float64Array` is still stored as it is.
  
  The document gains `timeZone` (an IANA name, `"UTC"` or `"local"`; absent: the host's zone, and never written back), read by the time axes and by `get("time-zone")`, and an axis' `tickCount`; a zone name the runtime does not know is a validation issue (`isTimeZone`). `SeriesView.index` is a series' place in the document from 1: series parts and legend items carry `data-series-index`, and the painters read `--charts-series-<n>-<token>` when a series has no token by its id.
  
  Changed: a time axis with no `timeZone` of its own, in a document with none, ticks on the host's zone (it was UTC): name `"UTC"` to keep it. An area's value axis reaches zero, as a bar's does. The default tick density is one per 80 px along x and per 40 px along y (it was 90 and 50). `ChartSeriesState` and `ChartLegendItemState` gain `seriesIndex`.

- [#26](https://github.com/fragiola/charts/pull/26) [`8009eda`](https://github.com/fragiola/charts/commit/8009eda47aa7c13d2fe6c7d09f2cec9790eaa57a) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The first packages. `@fragiola/charts` is the framework-free core: scales, ticks, downsampling, geometry, hit-testing, keyboard targets, the data store (`createChartData`), the model with its command bus (`createChartModel`) and the engine (`createChartEngine`), for line, area, bar and scatter charts, with the painters as opt-in entries (`/canvas`, `/webgl`, `/worker`). `@fragiola/charts-react` is the React adapter: the headless `Chart.*` parts and their hooks, the core re-exported, and `ChartCanvas`, `ChartWebgl` and `ChartWorkerCanvas` on the same three entries.

- [#39](https://github.com/fragiola/charts/pull/39) [`57866ea`](https://github.com/fragiola/charts/commit/57866eafc772836aac67cf2e71895c813cb763b8) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Brush, tooltip, keymap and data table edges (Issue [#35](https://github.com/fragiola/charts/issues/35)).
  
  - Keymap: a remap's entry for Tab, or for Enter, Space or Escape with Shift or Ctrl, is never followed and is left out of `engine.get("keymap")`; `keyBinding` refuses Enter, Space and Escape with a modifier. Horizontal bars (every shown series a horizontal bar) walk their categories with Down and Up, in the band axis' screen direction (Up on a reversed band axis), and move across the series with the inline arrows: `keymapFor(direction, walk?)` with the new `KeyWalk` type.
  - Table: `orderRows` by x descending keeps the rows with no x last; the new `appendJoin(join, columns, from)` extends a join with appended points in spare room (or answers `undefined` when they do not simply follow), and `Chart.DataTable` uses it while a stream only appends.
  - `Chart.DataTable`: no blank strip under a caption or a header that scrolls away with the rows (the window is measured from where the rows start), with `overscan={0}` too; a `sort` by a series that is not a column is ignored (by x, in its direction, and the x header and the state say so); the default x header is the axis id only when the document gave it (a made-up id leaves a nameless `td`, with no sort button).
  - `Chart.Tooltip` is measured and placed again when only its content changes size (it observes its element through its window's `ResizeObserver`).
  - Brush handles: the keys move over the axis' whole extent (Home and End are its ends, outside a zoomed view too), as `aria-valuemin` / `aria-valuemax` say; a handle keeps a keyboard step from the other one (no zero-width range from Home on the end handle); on a band axis handles snap to the bands' edges, a band apart at least; an end outside a zoomed view is drawn at the plot's edge with `data-outside` (`ChartBrushHandleState.outside`), so its tab stop is never off the plot.
  - `Chart.Brush`: the body drags the range (`pointer-events="all"`; a press inside the region moves it instead of starting a new brush), keeping its width inside the axis' whole extent; with the new `focusable` prop it is a slider tab stop (`valueText` for its `aria-valuetext`) whose keys move it. The engine's `adapter.attachBrushBody(element)` wires it. The drawn rectangle stays inside the plot.

- [#39](https://github.com/fragiola/charts/pull/39) [`3dee429`](https://github.com/fragiola/charts/commit/3dee429ad689f422a1bc0816ceedd1704c35e214) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The model API holds every promise it makes (Issue [#33](https://github.com/fragiola/charts/issues/33)).
  
  - A payload a middleware changed in place is validated again, as a replaced one already was: the bus validates the payload again whenever a middleware ran.
  - A middleware that throws, or answers without running the command, inside a batch step gives `middleware_error` with the step's path (`/commands/<i>`, `/payload/commands/<i>` by `dispatch`).
  - `can` and `check` never call the app's `createId`: a read has no side effects, and its answer carries the default `axis-<n>` / `series-<n>` id.
  - New commands `selection.remove` (points not selected are left out; an unknown series is `not_found`) and `selection.toggle` (the selected points leave, the others join at the end; hidden series are refused), with their JSON Schemas in `schema/commands.json`, the catalogue and the commands page.
  - `point.focus` refuses an index past the series' data (`refused`, path `/index`) when the model has a data store.
  - `axis.set` with a smaller `extent`, fewer `categories` or a wider `minSpan` holds the axis' zoom to its rules at once: moved inside the extent, widened to the minimum span around its middle, kept at the end while the axis follows, reset when it covers the whole extent.
  - `ChartInteraction` has `follow` (the zoomed axes that follow their extent's end), and `restoreCommands` restores it with `viewport.follow` after the zooms.
  - `hover-at-value` keeps its values: after a zoom, a resize or new data, the hover is placed from them again (it rested on a pixel), until `hover-at`, `clear-hover` or the pointer moves it.
  - `barMode: "stacked"` (the unnamed stack) with a log value axis is a validation issue (`/axes/<i>/barMode`, "must not stack bars on a log axis"), refused like a named `stack` already was.
  - `data.revision(seriesId)`, `StoredSeries.revision` and the `revision` of `set` / `append` / `update` are the series' own revision, the count of its changes (they were the store-wide counter at its last change). A series set again after `delete` goes on from its count; `revision()` still counts every change of the store.
  - `windowRows` renders the rows the view reaches and its overscan, no extra row (it gave one more whenever the view's edges fell on row boundaries).

- [#39](https://github.com/fragiola/charts/pull/39) [`ab42d0b`](https://github.com/fragiola/charts/commit/ab42d0b955e96d062d56994c52a0b29a47a0fd75) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Painters never skip silently, and do not leak.
  
  - The worker painter sends its worker nothing more once it stopped painting (`paint-stats.error`): no frame, and no values, tails or drops of series either.
  - The canvas painter keeps whether a colour hides what is under it for the last exact frame's colours only, not for every colour string a paint function or the themes went through.
  - The engine forgets a deleted series' dropped head: what it kept per series id to move the focused point and the selection (`points.shift`) no longer outlives `data.delete`.
  - The WebGL painter finishes a stream's uploads. A series it derives (a monotone or step curve, `connectGaps`, a stack, a log axis) compares its new values with the slots it has and writes from the first that changed, into the same buffer, a dropped head kept in place, instead of uploading the whole series at every append: a big series fed a point a frame is whole after a few frames instead of never. Without the data store, a big series keeps its last whole upload drawn while the next one arrives.
  - An update that lowers the last x no longer marks a WebGL line's x as unsorted until the next full upload (it drew every segment, and no level of detail, meanwhile).
  - A `light-dark()` colour token is resolved by the canvas element's colour scheme (its computed `color-scheme`, and `prefers-color-scheme` where it allows both) on the canvas, WebGL, worker and crosshair painters: `CanvasHost.colorScheme(element)` (optional; `canvasHostOf` gives it) and `readChartTokens(style, seriesIds, scheme?)`. WebGL and the worker left such a series out silently, and the canvas painted it in another series' colour.
  - A colour no painter can parse is never silent: the WebGL and worker painters list the series in `painter.get("unsupported")` with the new reason `"color"` (`drawn: false`); the canvas painter draws it in the canvas element's own colour, never in the colour the context held before.
  - The WebGL painter draws a line's dash (the `dash` token, on a line and an area's edge), along the line as the canvas strokes it and starting again after a gap. The `"dash"` reason of `painter.get("unsupported")` is left for a list of more than 16 lengths, drawn solid.
  - `MarkStyle.dash` (`readonly number[]`, CSS pixels) dashes a mark's stroke on the canvas and WebGL marks painters; a path starts the list again.

- [#30](https://github.com/fragiola/charts/pull/30) [`844f409`](https://github.com/fragiola/charts/commit/844f409c6657afce943d39b8541b1b8a582cc5ec) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Lines, areas and scatters are drawn on a band (category) axis: a line chart over month names works.
  
  - A point of a line, an area or a scatter series on a band axis is in the middle of its category's band, where the axis' tick is; its value there is the category's index. The view, the hover, the points at a place (`hover-points`), a point's pixels and every painter (SVG, canvas, WebGL, worker) place it the same way. Bars are unchanged.
  - `inferChart` takes a category field as the x of a line, an area or a scatter series (and as a scatter's y), so a line shares its band axis with the bars of the same field; `validateChartSpec` no longer refuses it. A line's or an area's y is still numbers or dates.
  - `SeriesSpec.xAxisId` / `yAxisId` name a series' axis (a second value axis is a series naming one), and `ChartSpec.axes` sets what is inferred for any axis by its id.
  - New exports: `pointScale(scale)` (a scale's map of a point's value, the middle of the band on a band axis), `pointAxisTransform`, `pointTransform`; `formatAxisValue(axis, value, options)` in `@fragiola/charts/format` (one value of any axis: a category, a date as fine as the instant is, a number).
  
  Changed: a line, area or scatter series on a band axis drew nothing before; it now draws.

- [#30](https://github.com/fragiola/charts/pull/30) [`cbc9753`](https://github.com/fragiola/charts/commit/cbc975344d2a68361f78234fbdb0fc42b3df54e5) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The React parts of v1: the review's seven points, parts for everything the core draws, position
  attributes, a root that follows its props, and typed parts.
  
  Breaking:
  
  - `Chart.Axis` no longer takes a function as its child. Its ticks are `Chart.AxisTicks`, inside
    it and beside `Chart.AxisLine`: `<Chart.Axis axisId="x">{tick}</Chart.Axis>` becomes
    `<Chart.Axis axisId="x"><Chart.AxisTicks>{tick}</Chart.AxisTicks></Chart.Axis>`, so one
    `Chart.Axis` holds both the line and the ticks.
  - `Chart.Tooltip` places itself: beside the point (`side`, default `"right"`; `align`, default
    `"center"`; `offset`, default 8 pixels), flipped to the other side when it does not fit and
    kept inside the plot. Remove the CSS `translate` that offset or flipped it. Its `state.side`
    and `data-side` are now the side it ended on (`"top" | "right" | "bottom" | "left"`), no longer
    the half of the plot the point is in; its state gains `points`, `scope` and `align`.
  - `Chart.Line` carries `fill="none"` as a presentation attribute (any CSS or a `fill` prop
    overrides it): a line needs no `fill: none` of the app's.
  - `Chart.Root` follows its props instead of reading them at mount. `data`, `model` and `layout`
    are followed by identity, and `document` by content (a new object is compared once, as JSON; an
    equal one changes nothing): a new one is a new chart (new model and engine; viewport, selection
    and hover reset). `zoomAxisId`, `brushAxisIds`, `dragAction` and `touchAction` are followed
    with a new engine over the same model. Keep the data store and the document out of render, or
    in state. `host`, `initialSize` and `announceData` are read when an engine is created.
  - `ChartBrushState` gains `view` (the drawn rectangle and its ranges in pixels); `Chart.Brush`
    now draws a range on a band axis too, and `data-axis-id` on it.
  - `Chart.Crosshair`'s state gains `points` and `scope`; `Chart.CrosshairLine` and
    `Chart.CrosshairMarker` have their own states (`ChartCrosshairLineState`,
    `ChartCrosshairMarkerState`) instead of the hover target.
  - The parts' props and states, and the part hooks, are generic over the chart's `ChartTypes`
    (default: the open ones, as before).
  
  New parts:
  
  - `Chart.AxisTicks` (`children(tick, axis)`, or the default ticks; `format` for their labels),
    `Chart.AxisTickMark` (`length`) and `Chart.AxisTickLabel` (`offset`, `lines` or children),
    which place a tick's mark and text on any edge and in rtl.
  - `ChartAxisTickLabels` in `@fragiola/charts-react/format` (`locale`, `timeZone`, `notation`):
    the default ticks with every value formatted by `Intl`. The main entry still imports no
    format.
  - `Chart.BrushHandle` (`edge`, `axisId`, `size`): a slider on one end of the brushed range, by
    pointer and by keyboard.
  - `Chart.Empty`: the app's children over the plot while no series has a point.
  - `Chart.Crosshair scope="axis"` and `Chart.Tooltip scope="axis"`: every series' point at the
    pointer's x (`"point"`, the default, is the nearest point). `Chart.CrosshairLine` takes
    `axisId` (a line per axis, with the value under it in its state) and `snap`;
    `Chart.CrosshairMarker` takes `point`.
  - `Chart.Legend reversed`: the items in reverse document order, as a stack piles.
  
  New attributes and state: `data-series-index` on every series part (series, line, area, bar,
  point, selected and focused point, crosshair marker, tooltip, legend item), `data-axis-id` on
  ticks, crosshair lines and the brush, `data-curve`, `data-orientation` and `data-stacked` on
  series and bars, `data-kind` and `data-stack` on legend items, `data-scope`, `data-align`.
  
  New root props: `chartRef`, `defaultViewport`, `defaultHiddenSeries`, `defaultSelection`,
  `defaultBrush` (they seed a model the root creates), and the controlled pairs `brush` /
  `onBrushChange` and `focusedPoint` / `onFocusedPointChange`.
  
  New hooks: `useChartRef()` (a handle on the chart from outside the root), `useChartSelector(select,
  { chart, equal })` (any value of the chart, re-rendering only when it changes),
  `useChartHoverPoints()`, `useChartBrush()`, `useChartEmpty()`. `typedChart<Types>()` is the
  `Chart` namespace with every part bound to the app's series and axis ids: a wrong `seriesId`
  does not compile.

- [#30](https://github.com/fragiola/charts/pull/30) [`9d4213b`](https://github.com/fragiola/charts/commit/9d4213b05f252d5acd807ed04b079741ff20d1de) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Simple things are simple: a chart from rows in a few lines of JSX, with the same parts as a composed one.
  
  ```tsx
  <Chart.Root rows={sales} series={[{ kind: "line", x: "month", y: "revenue" }]} format={format} aspect={2}>
      <Chart.Plot aria-label="Revenue per month">
          <Chart.Gridlines axisId="y" />
          <Chart.Series />
          <Chart.Axis axisId="x" />
          <Chart.Axis axisId="y" />
          <Chart.Crosshair />
      </Chart.Plot>
      <Chart.Tooltip />
  </Chart.Root>
  ```
  
  - `Chart.Root` takes `rows` (objects), `columns` (arrays by field) or a `table` (`createDataTable`) with `series` (a kind and two fields each), and writes the chart's document through `inferChart` and its own data store through `fillChartData`; `axes`, `timeZone` and `extents` are the rest of the spec. The `data` prop (the store of a `document` or a `model`) is now optional and unchanged in meaning. Rows are followed: the same content in another array changes nothing, other values of the same series update the chart in place (the zoom, the hidden series and the selection stay), other series are a new chart. Rows the series cannot read never throw: the chart is empty, the root carries `data-invalid` and `onIssues` gets the issues; no rows yet is an empty chart (`Chart.Empty`).
  - The root's size: `aspect`, `width` and `height` props (structural style); a size in pixels is also what a server renders at. With rows, the default `insets` keep room for the default axes (8, 16, 28, 48).
  - Parts draw structure when they have no children: `Chart.Series` draws each series by the bare part of its kind, `Chart.Axis` an `AxisLine` and the default `AxisTicks`, `Chart.Legend` a toggle per series with a marker and the series' id, `Chart.Tooltip` the place's value and one item per point (marker, series id, value). No word and no colour is the library's: a series' id is the app's own string, as a category is.
  - `format` on `Chart.Root` is what the default axes and tooltip write values with: `chartFormat({ locale, timeZone, notation })` of `@fragiola/charts-react/format` (`Intl`); without it they render no value. `useChartFormat()` reads it; `ChartFormat` is its type.
  
  Changed: `Chart.Axis` with no children rendered an empty group and now draws its line and ticks; `Chart.Series`, `Chart.Legend` and `Chart.Tooltip` no longer require children.

- [#39](https://github.com/fragiola/charts/pull/39) [`9537609`](https://github.com/fragiola/charts/commit/9537609da85bee6082906150620fab71a821a9c6) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Scales, axes and geometry are right in every combination v1 supports (Issue [#34](https://github.com/fragiola/charts/issues/34)).
  
  - New axis field `reversed` (the document, its JSON Schema, `axis.set`): the axis runs against its usual direction, on every kind and every renderer. An x axis runs along the reading direction, a value y axis bottom-up, and a band y axis now **top-down** (the first category on top, so horizontal bars read in their rows' order; it ran bottom-up); reversed, each runs the other way. Ticks, marks, hover, brush, the arrow keys (mirrored with a reversed x zoom axis, as in a right-to-left page) and `Chart.DataTable`'s default order (descending on a reversed axis) follow.
  
  - A pan on a log axis moves by a ratio: a drag keeps the value under the pointer, and Shift with an arrow pans a tenth of the view's ratio, so the axis stays as far zoomed (the engine runs `viewport.zoom` to the moved domain; `viewport.pan` still moves by a distance in the axis' units).
  - `pointsInBrush` tests a point where it is drawn: a stacked series where its layer ends (it was the series' own value), and a point on a band axis at the middle of its band as drawn (`i + (1 - bandPadding) / 2`; it was `i + 0.5`). Keyboard zoom around a focused band and the keyboard's "in view" test use the same middle.
  - A band brought into view by the keyboard shows whole, at the edge it came in from (it could stay partly clipped).
  - `FocusTarget.inPlot` is false on a plot with no area.
  - `cartesianTransform` places a value on a band axis at its band's middle, as the series' points are (it was the identity for a band axis); `createCartesian` takes a `LogScale`.
  - `scope="axis"` (`engine.get("hover-points")`) leaves out a series on a continuous axis whose points do not reach the place (it gave its nearest point, however far).
  - `downsampleLttb` follows `margin` and `connectGaps`, as `downsampleMinMax` does.

- [#27](https://github.com/fragiola/charts/pull/27) [`38ff4ce`](https://github.com/fragiola/charts/commit/38ff4ce3e48d22f8ebceb954d8bb1d6575b1e69e) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Streaming. `data.append(seriesId, columns)` adds points at a cost that follows the points added, never the series: the columns grow by doubling, the extent, the min-max block index, the x order and the hover index are extended for the tail, and a line or an area that is scrolled back is not laid out again. It answers with a result, never a throw (`AppendResult`: `appended`, `dropped`, `length`, `revision`): an x older than the last is `refused` at its path and nothing is added; a series that does not exist yet is created. `data.update(seriesId, point)` rewrites the last point. `createChartData({ maxLength })` (or `set(..., { maxLength })`) keeps a window: the oldest points are dropped as new ones arrive. `data.subscribe` listeners receive what changed (`DataChange`: `"set"`, `"append"`, `"update"`, `"delete"`, with the counts).
  
  The viewport follows as model state. The document gains `follow` (the zoomed axes that keep their end at the newest data), the command `viewport.follow` turns it on and off, `model.get("follow")` and `model.is("axis-following")` read it. A viewport whose end is at the end of the data follows, one scrolled back stays where it is, a zoom or pan step that ends at the newest data follows again, and nothing moves during a drag or a wheel gesture: the policy is applied when the gesture ends. The wheel zooms a following axis around its end.
  
  Focus, selection and hover survive the stream. When appended data drops the head, the engine runs `points.shift` (a new command: `{ seriesId, by }`), so the focused and the selected points keep their points and the ones that were dropped are let go; the hover is tested again at once on every data change. After `data.set` the app still decides, with the same command.
  
  Appended data is announced as a record, never text: `Announcement` gains `{ kind: "data", series: AnnouncedSeriesData[] }` (`DATA_META` marks its commands), sent at once and then at most every 5 s with what arrived meanwhile merged per series (`announceData` on the engine and on `Chart.Root`: the interval, or `false`).
  
  Changed: `MinMaxIndex` holds each block's lowest and highest point as offsets in the block (`low`, `high`, `shift`) and grows with `createGrowingMinMaxIndex`; `StoredSeries` gains `first` and `lineage`; a `data.subscribe` listener takes the change as its second argument; the arrays given to `data.set` are never written (the first append copies them).

- [#31](https://github.com/fragiola/charts/pull/31) [`f60ca11`](https://github.com/fragiola/charts/commit/f60ca113323e4615d276eef5183a688456fa1bea) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Structured navigation: the focus has three levels (the chart, a series, a point), every move is a model command and a key, and each is announced as a record.
  
  - The focus is model state: `model.get("focus")` gives `ChartFocus` (`{ level: "chart" }`, `{ level: "series", seriesId }` or `{ level: "point", seriesId, index }`), `is("series-focused", { seriesId })` asks for one series. The document keeps it (`focusedSeriesId`, `focusReturn` beside `focusedPoint`; still version 1).
  - Commands: `focus.next`, `focus.previous`, `focus.first`, `focus.last` (`{ scope: "view" | "all" }`), `focus.page` (`{ to: "next" | "previous" }`), `focus.across` (`{ to }`), `focus.in`, `focus.out`, and `series.focus` beside `point.focus`. Hidden series and points with no value are skipped, points are walked in x order whatever their stored order (bars in the order of their categories, whatever their values; a scatter's points with no x are skipped), `first` and `last` stay in a zoomed band axis too, and a point outside a zoomed view is brought into it in the same commit (a log axis keeps its zoom ratio). A move that cannot move is `refused` with its reason (`can`, `check`). They are in the published schemas and in `get("commands")`.
  - `createChartModel` takes `data` (the store the moves walk; `extentOf` then defaults to its extents) and `navigation: { wrap, remember }`, both off by default. `get("axis-extent-by", { axisId })` gives an axis' whole extent.
  - The keymap (`engine.get("keymap")`) follows the APG conventions: arrows (mirrored in a right-to-left chart), Home and End in the view, Ctrl+Home and Ctrl+End in the whole series, Page Up and Page Down, Enter and Space to drill in then select, Escape to go up one level, `?` to announce the keys. Each entry carries its command; the engine's `keymap` option (and `Chart.Root`'s `keymap` prop) remaps them. Tab is never bound.
  - Announcement records: `series` (the series' summary: its place, its points, its x and y extents), `keymap`, and `focus` with `from` (the level left). `clear` with `what: "focus"` says the focus is back on the chart.
  - React: `Chart.Root` takes `navigation`, `keymap`, `onFocusChange` and `announce` (a formatter: the root then renders the live region itself). `Chart.FocusIndicator` frames the series at the series level and rings the point at the point level (`data-level`). `Chart.Plot` has `data-focus-level`. `Chart.LegendItem` has `data-focused`. `Chart.BrushHandle` takes `valueText` (its `aria-valuetext`). `engine.get("focused-series")` gives the series' box.
  
  Changed:
  
  - From the chart, an arrow now enters the series level; Enter (or Space) opens the series' points. It focused a point at once.
  - `KeyAction` names: `next`, `previous`, `across-next`, `across-previous`, `first`, `last`, `start`, `end`, `out`, `help` replace `next-point`, `previous-point`, `next-series`, `previous-series`, `first-point`, `last-point`, `clear`. An app's words for the actions follow.
  - `KeymapEntry` gained `ctrl` and `command`; `keyBinding(keymap, press)` replaces `actionFor(keymap, key, shift)`; the engine's `key` action takes `ctrl`.
  - Space adds the focused point to the selection; Shift+Enter and Shift+Space are no longer bound.
  - Escape clears the brush, then goes up one level at a time (point, series, chart); it left the points at once.
  - Navigation keys need the model to know the data: pass `data` to `createChartModel` (the React root does). Without it the moves are refused.
  - `point.blur` and a removed or hidden focused series leave the focus on the chart; a focused point dropped from a streamed series' head (`points.shift`) leaves it on its series; a focused point outside the view pans the axis in the command's own commit (it was a second commit from the engine).
  - `Chart.FocusIndicator`'s state is a union by `level`, and it renders a `rect` at the series level.
  - A brush handle's `aria-valuemin` and `aria-valuemax` are the axis' whole extent (they were the shown range, so `aria-valuenow` could fall outside them).
  - `Chart.Legend` has `role="group"` unless you pass another.

- [#28](https://github.com/fragiola/charts/pull/28) [`5973db1`](https://github.com/fragiola/charts/commit/5973db1d117bc066ed12cb22a09d2b65965667ad) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The model API, typed and described.
  
  Typed ids. `createChartModel<Types>()`, `createChartData<Types>()`, `createChartEngine<Types>()`, `Chart.Root<Types>` and the hooks (`useChart<Types>()`, `useChartHover`, `useChartView`, `useChartAxis`, `useChartSeries`, `useChartLegendItem`) take a `ChartTypes` registry (`{ seriesId; axisId }`): every command payload and result, every `get` / `is` key, the document, the commit events and the parts' `seriesId` / `axisId` props are then checked against the app's own ids. Types only: nothing changes at run time, and without the argument ids are `string` as before.
  
  New commands. `chart.set` (the time zone), `axis.add`, `axis.set`, `axis.remove`, `series.add`, `series.set`, `series.move`, `series.remove` edit the descriptors (a patch keeps what it omits and removes an option given as `null`; the result is refused with the document's own issues when it would not load), `viewport.fit` zooms several axes at once to given ranges or to the brush, and `batch` already ran several commands as one commit. `restoreCommands(state, target)` lists the commands that take a model to a saved viewport, brush, selection and hidden series (undo, a URL).
  
  Schemas. Every command has a payload schema and a result schema, tested equal to its TypeScript type; `model.get("commands")` lists each with a description written for an assistant. `dispatch` validates the envelope and the payload of every command and answers with a result, never a throw (`unknown_command`, `invalid_payload` with `path` and `issues`). The document schema and the command list are also published as JSON: `@fragiola/charts/schema/chart.json` and `@fragiola/charts/schema/commands.json`. The engine gains `can` and `check`, and validates its actions' payloads the same way.
  
  Breaking:
  
  - **The brush spans any number of axes.** `Brush` is `{ ranges: [{ axisId, range }, ...] }` (one range per axis: a band on one axis, a rectangle on an x and a y axis), in the document, in `brush.set` and in `get("brush")`; it was `{ axisId, range }`. `Chart.Brush` draws either.
  - `model.is("viewport-following", { axisId })` is `model.is("axis-following", { axisId })`; `model.is("viewport-zoomed", { axisId })` is `model.is("axis-zoomed", { axisId })`, and `viewport-zoomed` takes no payload (any axis). New: `model.is("point-focused", ref)`.
  - **The surface only the removed chart families used is gone**: the document fields `exploded`, `drill`, `pinned` and `camera` with their `get` / `is` keys and types (`PinnedNode`, `Camera`, `LayoutSeriesKind`, `LAYOUT_SERIES_KINDS`), the families' command types, `createChartModel`'s `commands` option and `ChartLayout.commands`, their key actions and announcements, and `Chart.Mark`'s `exploded` state. `SeriesKind` is `line`, `area`, `scatter`, `bar` and `layout` (a series a `ChartLayout` places, with no axes).
  - A `null` payload is `invalid_payload` (only an absent payload is `{}`); the model and the engine objects are frozen.
  - Ids the model generates are the first free `axis-<n>` / `series-<n>`, and never collide with an id the document gives.

- [#32](https://github.com/fragiola/charts/pull/32) [`0275bbb`](https://github.com/fragiola/charts/commit/0275bbbbbe285a098f9b86312e97f72044ed4da9) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The API cleanup before v1: what writing the documentation showed. Nothing was published, so every item below is a breaking change made while it is free.
  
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

- [#52](https://github.com/fragiola/charts/pull/52) [`eeacd5e`](https://github.com/fragiola/charts/commit/eeacd5e5c204991de85f10b940ca246b70afcfac) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `@fragiola/charts-vue` reaches the React package's parity: `Chart.DataTable`, `Chart.DataTableHeader`
  and `Chart.DataTableSort` (multi-series, sortable with `v-model:sort`, virtualised, the
  `#header` and `#caption` slots, the default structure written by the root's `format`), and the
  opt-in entries `/canvas` (`ChartCanvas`, `ChartCrosshairCanvas`, `ChartMarksCanvas`), `/webgl`
  (`ChartWebgl`, `ChartMarksWebgl`), `/worker` (`ChartWorkerCanvas`) and `/format` (`chartFormat`,
  `ChartAxisTickLabels`), each re-exporting its core entry. A painter part hands its painter to
  `painter-ref`, a function or a ref (`ChartPainterRef`).

- [#52](https://github.com/fragiola/charts/pull/52) [`f7943fa`](https://github.com/fragiola/charts/commit/f7943fa2b461a0706920914025c11874e14d1f7a) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `@fragiola/charts-vue`, the Vue adapter: every part of the SVG layer (`Chart.Root`, `Plot`,
  `Layer`, `Series`, `Line`, `Area`, `Bars`, `Bar`, `Points`, `Point`, `SelectedPoints`, `Marks`,
  `Mark`, `Guides`, `Guide`, `Axis`, `AxisLine`, `AxisTicks`, `AxisTick`, `AxisTickMark`,
  `AxisTickLabel`, `Gridlines`, `Crosshair`, `CrosshairLine`, `CrosshairMarker`, `FocusIndicator`,
  `Tooltip`, `Legend`, `LegendItem`, `Brush`, `BrushHandle`, `Empty`, `LiveRegion`) with the React
  package's contract: the same elements, `data-*` attributes, state, keyboard and ARIA, written the
  Vue way (the `as` prop and the `#render` slot, plain `class` and `style`, default scoped slots for
  the children functions, `v-model:*` and `@*-change` events on the root). The lower layer is its
  composables (`useChart`, `useChartSelector`, `useChartRef`, `useChartAxis`, `useChartSeries`,
  `useChartLegendItem`, `useChartHover`, ...), returning computed refs, and `typedChart<T>()` binds
  the registry's ids in templates. The core is re-exported whole.

- [#29](https://github.com/fragiola/charts/pull/29) [`42c89b0`](https://github.com/fragiola/charts/commit/42c89b0e21683665f2147bbf33383605faab786c) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The WebGL painter draws a dense line from a level of detail. At upload a line or an area keeps, beside its values, the lowest and the highest value of every block of 16, 64, 256, … points (a sixth of the series' buffer in all); a frame draws the coarsest level whose blocks are at most half a device pixel wide, chosen by the attributes' offset, so a zoom or a pan still uploads nothing and reads no value, and an append writes its tail and one block a level. A million points on a thousand pixels are about eight thousand capsules a series instead of a million. The line is drawn whole, as before, where its points are fewer than about 32 a device pixel, where it breaks in sight (a missing value), where one step of x in sight is wide, and where its x turns back. `WebglPaintStats.segments` is the number of line segments the last paint drew.

- [#29](https://github.com/fragiola/charts/pull/29) [`d545743`](https://github.com/fragiola/charts/commit/d545743e001b35e5514c8b9a979f60d223f3b6ae) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The WebGL painter draws every v1 mark and the worker painter draws lines and areas.
  
  - WebGL: lines with round joins and ends (a capsule per segment, blended once per pixel when translucent), the area's fill (flat or stacked base), `"step"`, `"step-before"`, `"step-after"` and `"monotone"` curves, `connectGaps`, log axes and bars with their edges on device pixels like the canvas painter's (`--charts-bar-opacity`, `--charts-bar-radius`). Every token is a uniform; zoom and pan upload no values, for any mark.
  - WebGL: values are stored less an origin in two floats, so a time axis in epoch milliseconds zoomed to seconds lines up with the SVG.
  - WebGL: `createWebglPainter({ data })` (passed by `ChartWebgl`) follows `data.append` with a tail upload for straight, unstacked series on linear and time axes (`WebglPaintStats.tailUploads`, `tailSlots`); other series upload again whole.
  - WebGL: the backing store follows the element's device pixel box (`WebglHost.observeDeviceSize`); a dense area's fill takes one vertex in several, about one per device pixel (one in fifteen at most: the widest stride WebGL takes).
  - Worker: lines and areas are drawn beside the scatter with the canvas painter's own drawing, from the view's points; a scatter append posts only the new values (`"tail"` message), and columns on a `SharedArrayBuffer` are posted without a copy. `createWorkerPainter({ kind })` and `<ChartWorkerCanvas kind>` choose the kinds; `WorkerPaintStats.pending` says a frame is still with the worker.
  
  Changed: `createWebglPainter` and `createWorkerPainter` now draw every kind by default (they drew scatter and line, and scatter); pass `kind` to keep a painter to some. `WebglUnsupported.reason` is now only `"point-size"` (a scatter whose points are wider than the driver draws: left out, `drawn: false`, for another painter): bars, curves, `connectGaps` and the area's fill are drawn. The worker painter lists bars in `painter.get("unsupported")` (`WorkerUnsupported`, reason `"bars"`) and leaves them to another painter.

### Patch Changes

- [#54](https://github.com/fragiola/charts/pull/54) [`e3a4f89`](https://github.com/fragiola/charts/commit/e3a4f890a0c4463948446b5bf3e4b7371c23b72f) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `axisValueText(format, axisBy, axes, axisId, value)`: one value of an axis as the app's formatter
  writes it, with the axis' categories when it has them (`AxisValueTextFormat`,
  `AxisValueTextOptions`). The default tooltip values and data table cells of the React, Vue and
  Angular adapters use it; their output is unchanged.

- [#55](https://github.com/fragiola/charts/pull/55) [`ae2d8ad`](https://github.com/fragiola/charts/commit/ae2d8ad2ef6a7ea12eeedd479b1db53535d7bb1a) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The README's install line names the React peers (`react`, `react-dom`), as the other adapters' name theirs.

- [#39](https://github.com/fragiola/charts/pull/39) [`4a0bd97`](https://github.com/fragiola/charts/commit/4a0bd97e8a710f655a9de85adae31e4bdd112264) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Command and schema descriptions match the behaviour: an axis' `dimension` names the top-down band y axis and `reversed`, `series.focus` emits an announcement record, `selection.remove` answers `not_found` for an unknown series and accepts a hidden one.

- [#27](https://github.com/fragiola/charts/pull/27) [`5b3b589`](https://github.com/fragiola/charts/commit/5b3b589e51a6653c7d0d281aa7235c3c55ab26aa) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `formatAxisTicks(axis)` writes a time axis' labels on the axis' own wall clock (its `timeZone`, else the chart's) when no `timeZone` is given, so the labels are of the ticks' own midnights and hours; a `timeZone` option still says otherwise.

- [#39](https://github.com/fragiola/charts/pull/39) [`7b4429b`](https://github.com/fragiola/charts/commit/7b4429b563a4b1aa1e23039b45c178aad2bb91b0) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Review fixes of the hardening Epic: a `CommandEvent`'s and a `BatchStep`'s `payload` is the one the command ran with (a middleware's replacement); the WebGL painters draw a dash list a canvas ignores (a negative or non-finite length) solid; `Chart.DataTable` extends its join on appends to its own series instead of joining again; a focusable `Chart.Brush` on a log axis gives the right `aria-valuemax`.

- [#29](https://github.com/fragiola/charts/pull/29) [`e8d0e5f`](https://github.com/fragiola/charts/commit/e8d0e5fe0846020a8b9c5b5234845e716fd02991) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Life-cycle fixes found by mounting and destroying everything over and over.
  
  - `engine.adapter.destroy()` detaches the elements still attached: their listeners, the size observer, the frame and the wheel's end the engine was waiting for go with it, so nothing of a destroyed engine runs later. The cleanup `attach` returned then does nothing (it may be called before or after, once or twice).
  - A series with nothing to draw yet (added by `series.add` before its data is in the store, or whose data was deleted) has empty `SeriesView.buffers`. Reading them threw, which stopped the WebGL painter's paint.
  - The WebGL painter frees the buffers of a series that left the chart (they were kept until the painter was destroyed; a hidden series keeps its buffers).
  - The worker painter drops the worker's copy of the values of a series that left the chart, lost its data or is no longer a scatter, whether or not another frame follows (it was dropped only when the store had no data for it and a new frame was built).

- [#32](https://github.com/fragiola/charts/pull/32) [`340338a`](https://github.com/fragiola/charts/commit/340338a68d8ec263d2946289eb4c1a5d66880a6c) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `Chart.Points` draws no point for a missing value. A `NaN` in a series' values gave an element with a `NaN` coordinate (and a console error for the default circle); the line already broke there, and now the points do too.

- [#54](https://github.com/fragiola/charts/pull/54) [`9d2b030`](https://github.com/fragiola/charts/commit/9d2b03079f7e9879d6d8b7c320d3e648cc319b19) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `chartRoot.next(input, last)`: what a root holds of its chart between renders (the table of its
  rows and the chart inferred from them, its own store when given none, and the model and the
  engine, made again only for a change of what they are made from), with `ChartRootInput`,
  `ChartRootMade`, `ChartRootHeld` and `ChartRootChart`. The React, Vue and Angular roots use it;
  their behaviour is unchanged.

- [#27](https://github.com/fragiola/charts/pull/27) [`628888f`](https://github.com/fragiola/charts/commit/628888f1d0e8f13c36e00356a1a78a2db4acfda1) Thanks [@maurodesouza](https://github.com/maurodesouza)! - A series with a `stack` on a log axis is now a validation issue (`/series/<i>/stack`): a stack's first layer starts at zero, which a log scale cannot place.

- [#52](https://github.com/fragiola/charts/pull/52) [`8e52315`](https://github.com/fragiola/charts/commit/8e52315f66d4f4fc2232a9c9449a43dd581b5db2) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Vue: `Chart.LiveRegion` says a repeated sentence again with a trailing no-break space, as the
  React part does (it added a plain space, whitespace an assistive technology may drop).

- [#52](https://github.com/fragiola/charts/pull/52) [`ba6d258`](https://github.com/fragiola/charts/commit/ba6d258c03bbe28441839b12a22d9e45f8c3a6a8) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Vue: `Chart.Root` applies the controlled values it mounts with (`viewport`, `hidden-series`,
  `selection`, `brush`, `focused-point`) before it listens to the model, as the React root does:
  mounting emits no `update:*`, `*-change`, `focus-change` or `commit`. A later value of the app's
  is still reported.
- Updated dependencies [[`967fa0f`](https://github.com/fragiola/charts/commit/967fa0f70b489830bfdf0dbd8d700c2d09b0097d), [`1a3030e`](https://github.com/fragiola/charts/commit/1a3030ef259f76f8ba88ad6b208a0f23effdfe07), [`1ec0060`](https://github.com/fragiola/charts/commit/1ec006019a8cdcee557abd2b46c97748ff032d1a), [`e3a4f89`](https://github.com/fragiola/charts/commit/e3a4f890a0c4463948446b5bf3e4b7371c23b72f), [`917e431`](https://github.com/fragiola/charts/commit/917e431f2824cb907056a78bdcd1ce3088ea4512), [`4a0bd97`](https://github.com/fragiola/charts/commit/4a0bd97e8a710f655a9de85adae31e4bdd112264), [`0730853`](https://github.com/fragiola/charts/commit/07308531aaa175d15d11ddc19c8001d4a6bd9780), [`4eeb3bb`](https://github.com/fragiola/charts/commit/4eeb3bbc9dfca9fa21f011e67dcf0dbe4abb36c6), [`a9cf011`](https://github.com/fragiola/charts/commit/a9cf011707a7c13a9f100d1682469e8d1b15fd21), [`693e7e2`](https://github.com/fragiola/charts/commit/693e7e2df1861249905c53cc314040c3f3eece1e), [`775634f`](https://github.com/fragiola/charts/commit/775634fdb2269bebfcfc941b20ae822d2c14d807), [`a7e13d5`](https://github.com/fragiola/charts/commit/a7e13d56c626c4230e292bc346515a947b7103b4), [`d3e62c6`](https://github.com/fragiola/charts/commit/d3e62c61bad91a2b5bbb4de4e17a6aaa701fa178), [`d0efe27`](https://github.com/fragiola/charts/commit/d0efe270819d90676c2c6fe785319dbd07ebda40), [`f90250c`](https://github.com/fragiola/charts/commit/f90250c6571c846af1433704a8be6d7d35a97147), [`5b3b589`](https://github.com/fragiola/charts/commit/5b3b589e51a6653c7d0d281aa7235c3c55ab26aa), [`629fe82`](https://github.com/fragiola/charts/commit/629fe82584d47bfd76ac7e90ffcdb246c6c5ee66), [`f8397b9`](https://github.com/fragiola/charts/commit/f8397b997262359fb2ecfcdc74c488efdc06ada9), [`7b4429b`](https://github.com/fragiola/charts/commit/7b4429b563a4b1aa1e23039b45c178aad2bb91b0), [`8009eda`](https://github.com/fragiola/charts/commit/8009eda47aa7c13d2fe6c7d09f2cec9790eaa57a), [`57866ea`](https://github.com/fragiola/charts/commit/57866eafc772836aac67cf2e71895c813cb763b8), [`e8d0e5f`](https://github.com/fragiola/charts/commit/e8d0e5fe0846020a8b9c5b5234845e716fd02991), [`3dee429`](https://github.com/fragiola/charts/commit/3dee429ad689f422a1bc0816ceedd1704c35e214), [`2a86f5f`](https://github.com/fragiola/charts/commit/2a86f5f4179304ef67ead60f4d74894d3cdbdefb), [`ab42d0b`](https://github.com/fragiola/charts/commit/ab42d0b955e96d062d56994c52a0b29a47a0fd75), [`844f409`](https://github.com/fragiola/charts/commit/844f409c6657afce943d39b8541b1b8a582cc5ec), [`9d2b030`](https://github.com/fragiola/charts/commit/9d2b03079f7e9879d6d8b7c320d3e648cc319b19), [`9d4213b`](https://github.com/fragiola/charts/commit/9d4213b05f252d5acd807ed04b079741ff20d1de), [`9537609`](https://github.com/fragiola/charts/commit/9537609da85bee6082906150620fab71a821a9c6), [`628888f`](https://github.com/fragiola/charts/commit/628888f1d0e8f13c36e00356a1a78a2db4acfda1), [`38ff4ce`](https://github.com/fragiola/charts/commit/38ff4ce3e48d22f8ebceb954d8bb1d6575b1e69e), [`f60ca11`](https://github.com/fragiola/charts/commit/f60ca113323e4615d276eef5183a688456fa1bea), [`5973db1`](https://github.com/fragiola/charts/commit/5973db1d117bc066ed12cb22a09d2b65965667ad), [`0275bbb`](https://github.com/fragiola/charts/commit/0275bbbbbe285a098f9b86312e97f72044ed4da9), [`eeacd5e`](https://github.com/fragiola/charts/commit/eeacd5e5c204991de85f10b940ca246b70afcfac), [`f7943fa`](https://github.com/fragiola/charts/commit/f7943fa2b461a0706920914025c11874e14d1f7a), [`8e52315`](https://github.com/fragiola/charts/commit/8e52315f66d4f4fc2232a9c9449a43dd581b5db2), [`ba6d258`](https://github.com/fragiola/charts/commit/ba6d258c03bbe28441839b12a22d9e45f8c3a6a8), [`42c89b0`](https://github.com/fragiola/charts/commit/42c89b0e21683665f2147bbf33383605faab786c), [`d545743`](https://github.com/fragiola/charts/commit/d545743e001b35e5514c8b9a979f60d223f3b6ae)]:
  - @fragiola/charts@0.1.0
