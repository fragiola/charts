// @fragiola/charts: the renderer-agnostic, framework-free chart core (AGENTS.md rules 1 and 2).

export { axisAdd, axisRemove, axisSet } from "./commands/axis.ts";
export { batch } from "./commands/batch.ts";
export { brushClear, brushSet } from "./commands/brush.ts";
export { COMMANDS } from "./commands/catalogue.ts";
export { chartSet } from "./commands/chart.ts";
export type {
    AxisPatch,
    BatchEntry,
    CommandEnvelope,
    CommandError,
    CommandErrorCode,
    CommandMap,
    CommandName,
    CommandResult,
    Empty,
    PayloadOf,
    ResultOf,
    SelectionPayload,
    SelectionResult,
    SeriesPatch,
    ViewportResult,
    ViewportZoomPayload,
} from "./commands/command-types.ts";
export type { CommandDefinition } from "./commands/define-command.ts";
export {
    focusAcross,
    focusFirst,
    focusIn,
    focusLast,
    focusNext,
    focusOut,
    focusPage,
    focusPrevious,
} from "./commands/focus.ts";
export { pointBlur, pointFocus } from "./commands/point.ts";
export { pointsShift } from "./commands/points.ts";
export {
    type ChartInteraction,
    restoreCommands,
} from "./commands/restore-commands.ts";
export {
    selectionAdd,
    selectionClear,
    selectionSet,
} from "./commands/selection.ts";
export {
    seriesAdd,
    seriesFocus,
    seriesHide,
    seriesMove,
    seriesRemove,
    seriesSet,
    seriesShow,
    seriesToggle,
} from "./commands/series.ts";
export {
    viewportFit,
    viewportFollow,
    viewportPan,
    viewportReset,
    viewportZoom,
} from "./commands/viewport.ts";
export { cartesianTransform } from "./coord/cartesian-transform.ts";
export type { CoordinateSystem } from "./coord/coordinate-system.ts";
export { createCartesian } from "./coord/create-cartesian.ts";
export {
    type AxisTransform,
    affineTransform,
    identityTransform,
    isStraight,
    pointAxisTransform,
    pointTransform,
    relativeTransform,
    sameTransform,
    scaleAxisTransform,
    scaleTransform,
    sizeFactor,
    type ViewTransform,
} from "./coord/view-transform.ts";
export { CURVES, type Curve } from "./curve/curve.ts";
export {
    type AppendResult,
    type ChartData,
    type ChartDataOptions,
    createChartData,
    type DataChange,
    type PointInput,
    type SeriesInput,
    type SetOptions,
    type StoredSeries,
} from "./data/create-chart-data.ts";
export {
    type Cell,
    type ColumnType,
    createDataTable,
    type DataColumn,
    type DataTable,
    type DataTableOptions,
    type FieldAccessor,
} from "./data/create-data-table.ts";
export { dataExtentOf } from "./data/data-extent-of.ts";
export { type ColumnInput, floatColumn } from "./data/float-column.ts";
export type { SeriesData } from "./data/series-data.ts";
export type {
    AxisSpec,
    ChartSpec,
    SeriesSpec,
    SpecSeriesKind,
} from "./defaults/chart-spec.ts";
export { fillChartData } from "./defaults/fill-chart-data.ts";
export { inferChart } from "./defaults/infer-chart.ts";
export { validateChartSpec } from "./defaults/validate-chart-spec.ts";
export {
    type DensityGrid,
    type DensityRegion,
    type DensitySeries,
    densityGrid,
} from "./density/density-grid.ts";
export { downsampleLttb } from "./downsample/downsample-lttb.ts";
export { downsampleMinMax } from "./downsample/downsample-min-max.ts";
export type {
    Downsampled,
    DownsampleOptions,
} from "./downsample/downsampled.ts";
export {
    createGrowingMinMaxIndex,
    createMinMaxIndex,
    type GrowingMinMaxIndex,
    MIN_MAX_BLOCK,
    type MinMaxIndex,
} from "./downsample/min-max-index.ts";
export { lowerBound, visibleRange } from "./downsample/visible-range.ts";
export { axisPixel } from "./engine/axis-pixel.ts";
export {
    type BrushHandle,
    type ChartEngine,
    type ChartEngineOptions,
    createChartEngine,
    type EngineActionMap,
    type EngineAdapter,
    type EngineGetMap,
    type EngineIsKey,
    type HoverValues,
} from "./engine/chart-engine.ts";
export { type ChartHost, hostOf, type Size } from "./engine/chart-host.ts";
export type {
    AxisScale,
    AxisView,
    ChartView,
    EngineChange,
    FocusTarget,
    Hover,
    HoverTarget,
    Insets,
    PlotRect,
    SeriesFocusTarget,
    SeriesView,
    Tick,
    ViewStats,
} from "./engine/engine-types.ts";
export { hoverPoints } from "./engine/hover-points.ts";
export { pointPixels } from "./engine/point-pixels.ts";
export type { TouchAction } from "./engine/structural-style.ts";
export { areaPath } from "./geometry/area-path.ts";
export {
    type BandLayout,
    type BarRect,
    type BarRectsOptions,
    type BarSeries,
    barRects,
} from "./geometry/bar-rects.ts";
export { type Direction, inlineRange } from "./geometry/inline-range.ts";
export { linePath } from "./geometry/line-path.ts";
export {
    placeTooltip,
    type TooltipAlign,
    type TooltipBounds,
    type TooltipPlacement,
    type TooltipPlacementOptions,
    type TooltipSide,
} from "./geometry/place-tooltip.ts";
export {
    POINT_SHAPES,
    type PointShape,
    pointShapeCovers,
    pointShapeOf,
    pointShapePath,
    tracePointShape,
} from "./geometry/point-shape.ts";
export { type PixelMap, projectPoints } from "./geometry/project-points.ts";
export {
    type BufferIndex,
    type BufferIndexOptions,
    type BufferMarkRef,
    createBufferIndex,
} from "./hit/create-buffer-index.ts";
export {
    createScatterIndex,
    type IndexScale,
    type ScatterIndex,
} from "./hit/create-scatter-index.ts";
export {
    createSpatialIndex,
    type IndexedSeries,
    type SpatialIndex,
    type SpatialIndexOptions,
} from "./hit/create-spatial-index.ts";
export type { Hit } from "./hit/hit.ts";
export { nearestByX } from "./hit/nearest-by-x.ts";
export {
    type PointsInBrushOptions,
    pointsInBrush,
} from "./hit/points-in-brush.ts";
export {
    type AnnouncedChange,
    type AnnouncedSeriesData,
    type AnnounceFormatter,
    type ChartAnnouncement,
    DATA_META,
    KEYBOARD_META,
} from "./keyboard/announcement.ts";
export {
    type AxisSummary,
    type ChartSummary,
    chartSummary,
    type SeriesSummary,
} from "./keyboard/chart-summary.ts";
export {
    type KeyAction,
    type KeymapEntry,
    type KeyPress,
    keyBinding,
    keymapFor,
    keymapOf,
} from "./keyboard/keymap.ts";
export { navigateGroups } from "./keyboard/navigate-groups.ts";
export type {
    BufferLayout,
    ChartLayout,
    LayoutGestureContext,
    LayoutInput,
    LayoutKeyContext,
    LayoutPress,
} from "./marks/chart-layout.ts";
export {
    type BufferView,
    type BufferViewOptions,
    createBufferView,
    isBufferView,
    sameLayoutSpace,
} from "./marks/create-buffer-view.ts";
export {
    createMarkBuffersBuilder,
    type MarkBuffersBuilder,
    type MarkExtras,
    type MarkShapeWriter,
    marksToBuffers,
} from "./marks/create-mark-buffers-builder.ts";
export type { LayoutView } from "./marks/layout-view.ts";
export type {
    Guide,
    LayoutFrame,
    Mark,
    MarkShape,
} from "./marks/mark.ts";
export {
    type ArcRun,
    type BoxRun,
    type CandleRun,
    type CircleRun,
    type Column,
    columnAt,
    emptyMarkBuffers,
    indexAt,
    type MarkBuffers,
    type MarkKind,
    type MarkRun,
    type PolygonRun,
    type PolylineRun,
    type RectRun,
    type RibbonRun,
    runOffsets,
} from "./marks/mark-buffers.ts";
export {
    angleOf,
    inRings,
    inSweep,
    shapeBounds,
    shapeDistance,
} from "./marks/mark-hit.ts";
export { markPath } from "./marks/mark-path.ts";
export {
    createMarkCursor,
    type MarkCursor,
    materializeMark,
    shapeAt,
} from "./marks/materialize-mark.ts";
export {
    type BarOrientation,
    barOrientation,
} from "./model/bar-orientation.ts";
export type {
    ChartGetKey,
    ChartGetMap,
    ChartIsKey,
    ChartIsMap,
    CommandInfo,
} from "./model/chart-queries.ts";
export type {
    AxisDescriptor,
    AxisJson,
    AxisRange,
    Brush,
    CartesianSeriesKind,
    ChartDocument,
    ChartFocus,
    ChartState,
    ChartTypes,
    FocusLevel,
    FocusReturn,
    PointRef,
    ScaleKind,
    SeriesDescriptor,
    SeriesJson,
    SeriesKind,
    Viewport,
} from "./model/chart-types.ts";
export {
    type BatchStep,
    type ChartModel,
    type ChartModelOptions,
    type CommandContext,
    type CommandContextBase,
    type CommandEvent,
    type CommandEventBase,
    createChartModel,
    type Middleware,
    type RunOptions,
    veto,
} from "./model/create-chart-model.ts";
export {
    CARTESIAN_SERIES_KINDS,
    isCartesianKind,
} from "./model/series-kinds.ts";
export { ChartValidationError, validateChart } from "./model/validate-chart.ts";
export type { NavigationOptions } from "./navigation/navigate.ts";
export {
    type BandScale,
    type BandScaleOptions,
    createBandScale,
} from "./scale/create-band-scale.ts";
export {
    createLinearScale,
    type LinearScale,
    type LinearScaleOptions,
    niceLinearDomain,
} from "./scale/create-linear-scale.ts";
export {
    createLogScale,
    type LogScale,
    type LogScaleOptions,
} from "./scale/create-log-scale.ts";
export {
    createSequentialScale,
    type SequentialScale,
    type SequentialScaleOptions,
} from "./scale/create-sequential-scale.ts";
export {
    createTimeScale,
    type TimeScale,
    type TimeScaleOptions,
} from "./scale/create-time-scale.ts";
export { type PointScale, pointScale } from "./scale/point-scale.ts";
export type { Range } from "./scale/range.ts";
export { widenDomain } from "./scale/widen-domain.ts";
export {
    axisDescriptorSchema,
    axisRangeSchema,
    axisSchema,
    brushSchema,
    chartFocusSchema,
    chartSchema,
    focusReturnSchema,
    followSchema,
    pointRefSchema,
    rangeSchema,
    seriesDescriptorSchema,
    seriesSchema,
    viewportSchema,
} from "./schema/chart-schema.ts";
export type { FromSchema } from "./schema/from-schema.ts";
export type { JsonSchema, ValidationIssue } from "./schema/json-schema.ts";
export { validateSchema } from "./schema/validate-schema.ts";
export {
    type SeriesStack,
    type SeriesStacks,
    seriesStacks,
    stackNameOf,
} from "./stack/series-stacks.ts";
export {
    type StackedColumn,
    type StackOffset,
    type StackOptions,
    type StackOrder,
    stackSeries,
} from "./stack/stack-series.ts";
export {
    joinSeries,
    type SeriesJoin,
    type TableColumn,
} from "./table/join-series.ts";
export {
    orderRows,
    type RowOrder,
    type RowOrderBy,
    type SortDirection,
} from "./table/order-rows.ts";
export { storedColumn } from "./table/stored-column.ts";
export {
    type RowWindow,
    type RowWindowOptions,
    windowRows,
} from "./table/window-rows.ts";
export { linearTickStep, linearTicks } from "./tick/linear-ticks.ts";
export {
    type TimeInterval,
    type TimeTicks,
    type TimeUnit,
    timeIntervalBounds,
    timeTickInterval,
    timeTicks,
} from "./tick/time-ticks.ts";
export { isTimeZone } from "./time-zone/is-time-zone.ts";
export { LOCAL_TIME_ZONE } from "./time-zone/resolve-time-zone.ts";
export {
    type BinOptions,
    type Bins,
    binValues,
} from "./transform/bin-values.ts";
export { downsampleOhlc, type OhlcBars } from "./transform/downsample-ohlc.ts";
export {
    type DensityCurve,
    type DensityOptions,
    estimateDensity,
} from "./transform/estimate-density.ts";
export {
    type QuartileSummary,
    quantileSorted,
    summarizeQuartiles,
} from "./transform/summarize-quartiles.ts";
