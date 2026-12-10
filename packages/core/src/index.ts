// @fragiola/charts: the renderer-agnostic, framework-free chart core (AGENTS.md rules 1 and 2).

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
export { COMMANDS } from "./commands/commands.ts";
export {
    type ChartInteraction,
    restoreCommands,
} from "./commands/restore-commands.ts";
export { cartesianTransform } from "./coord/cartesian-transform.ts";
export type { CoordinateSystem } from "./coord/coordinate-system.ts";
export { createCartesian } from "./coord/create-cartesian.ts";
export {
    type AxisTransform,
    affineTransform,
    identityTransform,
    isStraight,
    type LogAxis,
    pointTransform,
    relativeTransform,
    sameTransform,
    scaleTransform,
    type ViewTransform,
} from "./coord/view-transform.ts";
export { CURVES, type Curve } from "./curve/curve.ts";
export type { PathSink } from "./curve/path-sink.ts";
export type { AreaBase } from "./curve/trace-area.ts";
export type { TraceOptions } from "./curve/trace-line.ts";
export { BASE_FIELD, baseColumnOf } from "./data/base-column.ts";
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
export { type PointFields, pointFields } from "./data/point-fields.ts";
export type { SeriesData } from "./data/series-data.ts";
export {
    DEFAULT_SIZE_RANGE,
    SIZE_FIELD,
    sizeColumnOf,
    sizeMaxOf,
} from "./data/size-column.ts";
export {
    type ChartSource,
    type ChartSourceInput,
    chartSource,
} from "./defaults/chart-source.ts";
export type {
    AxisSpec,
    ChartSpec,
    FieldOf,
    RowWithFields,
    SeriesSpec,
    SpecSeriesKind,
} from "./defaults/chart-spec.ts";
export { defineSeries } from "./defaults/define-series.ts";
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
    type MinMaxIndex,
} from "./downsample/min-max-index.ts";
export { visibleRange } from "./downsample/visible-range.ts";
export { axisPixel } from "./engine/axis-pixel.ts";
export {
    type AxisValueTextFormat,
    type AxisValueTextOptions,
    axisValueText,
} from "./engine/axis-value-text.ts";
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
export {
    type ChartHost,
    hostOf,
    type IdleBudget,
    type Size,
} from "./engine/chart-host.ts";
export {
    type ChartRootChanges,
    type ChartRootChart,
    type ChartRootControlled,
    type ChartRootEngineOptions,
    type ChartRootHeld,
    type ChartRootInput,
    type ChartRootMade,
    type ChartRootModelOptions,
    type ChartRootSizing,
    chartRoot,
} from "./engine/chart-root.ts";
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
export type {
    AnnotationView,
    AnnotationViewBase,
    BandAnnotationView,
    LineAnnotationView,
    PointAnnotationView,
} from "./geometry/annotation-views.ts";
export { areaPath } from "./geometry/area-path.ts";
export {
    type AxisEdge,
    axisEdgePosition,
    axisOutward,
} from "./geometry/axis-edge.ts";
export {
    type BandLayout,
    type BarRect,
    type BarRectsOptions,
    type BarSeries,
    barRects,
} from "./geometry/bar-rects.ts";
export {
    type BrushHandlePlace,
    brushHandlePlace,
} from "./geometry/brush-handle-place.ts";
export { type BrushSlider, brushSlider } from "./geometry/brush-slider.ts";
export {
    brushView,
    type ChartBrushRange,
    type ChartBrushView,
    sameBrushView,
} from "./geometry/brush-view.ts";
export {
    type CrosshairLine,
    crosshairLine,
} from "./geometry/crosshair-line.ts";
export {
    type ChartPointDatum,
    drawnPoints,
    selectedPoints,
} from "./geometry/drawn-points.ts";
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
    type ChartRuleDatum,
    rulePath,
    ruleSegments,
} from "./geometry/rule-segments.ts";
export {
    type TickLabelOptions,
    type TickLabelPlace,
    tickLabelPlace,
} from "./geometry/tick-label-place.ts";
export {
    type PointFieldValue,
    type PointValueField,
    type PointValues,
    pointValues,
    tooltipAnchor,
} from "./geometry/tooltip-anchor.ts";
export {
    type BufferIndex,
    type BufferIndexOptions,
    type BufferMarkRef,
    createBufferIndex,
} from "./hit/create-buffer-index.ts";
export {
    type CellBox,
    createScatterIndex,
    type IndexScale,
    type SampleGroups,
    type ScatterCells,
    type ScatterIndex,
} from "./hit/create-scatter-index.ts";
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
    type KeyWalk,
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
export { layoutStep } from "./marks/layout-step.ts";
export type { LayoutView } from "./marks/layout-view.ts";
export type {
    Guide,
    LayoutFrame,
    Mark,
    MarkShape,
} from "./marks/mark.ts";
export type {
    ArcRun,
    BoxRun,
    CandleRun,
    CircleRun,
    Column,
    MarkBuffers,
    MarkKind,
    MarkRun,
    MarkRunBase,
    PolygonRun,
    PolylineRun,
    RectRun,
    RibbonRun,
} from "./marks/mark-buffers.ts";
export { shapeBounds, shapeDistance } from "./marks/mark-hit.ts";
export { markPath } from "./marks/mark-path.ts";
export type { MarkStyle, Rgba } from "./marks/mark-style.ts";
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
    Annotation,
    AnnotationIdOf,
    AnnotationJson,
    AnnotationKind,
    AxisDescriptor,
    AxisJson,
    AxisRange,
    BandAnnotation,
    Brush,
    CartesianSeriesKind,
    ChartDocument,
    ChartFocus,
    ChartState,
    ChartTypes,
    FocusLevel,
    FocusReturn,
    JsonIdField,
    LineAnnotation,
    PointAnnotation,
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
    createTimeScale,
    type TimeScale,
    type TimeScaleOptions,
} from "./scale/create-time-scale.ts";
export { type PointScale, pointScale } from "./scale/point-scale.ts";
export type { Range } from "./scale/range.ts";
export { sizeRadius } from "./scale/size-radius.ts";
export { widenDomain } from "./scale/widen-domain.ts";
export {
    annotationSchema,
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
    type ChartDataTableCell,
    type ChartDataTableRow,
    type ChartTableColumn,
    type ChartTableHeader,
    type ChartTableJoin,
    type ChartTableJoiner,
    type ChartTableNames,
    type ChartTableSort,
    chartDataTable,
} from "./table/chart-data-table.ts";
export {
    appendJoin,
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
export { type BarInterval, timeBarSpan } from "./tick/time-bar-span.ts";
export {
    type TimeInterval,
    type TimeTicks,
    type TimeUnit,
    timeIntervalBounds,
    timeTickInterval,
    timeTicks,
    type WeekStart,
} from "./tick/time-ticks.ts";
export { isTimeZone } from "./time-zone/is-time-zone.ts";
export { LOCAL_TIME_ZONE } from "./time-zone/resolve-time-zone.ts";
export {
    type RankedColumn,
    type RankOptions,
    rankColumns,
    VALUE_FIELD,
} from "./transform/rank.ts";
export {
    type WaterfallColumns,
    type WaterfallOptions,
    waterfallColumns,
} from "./transform/waterfall-columns.ts";
