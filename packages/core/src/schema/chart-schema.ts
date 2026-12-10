// The JSON Schemas of the chart document and of the pieces commands reuse. Each is held equal to
// its TypeScript type by tests/schema/schemas.test.ts; the descriptions are read by assistants
// (`get("commands")`, `@fragiola/charts/schema/*.json`), never shown to a chart's user.

export const rangeSchema = {
    type: "array",
    description: "[start, end] in the axis' units (epoch ms for a time axis)",
    prefixItems: [{ type: "number" }, { type: "number" }],
    items: false,
    minItems: 2,
} as const;

export const pointRefSchema = {
    type: "object",
    description: "a point of a series: its index in the series' data",
    properties: {
        seriesId: { type: "string", minLength: 1 },
        index: { type: "integer", minimum: 0 },
    },
    required: ["seriesId", "index"],
    additionalProperties: false,
} as const;

export const viewportSchema = {
    type: "object",
    description: "the zoomed domain of each zoomed axis, by axis id",
    additionalProperties: rangeSchema,
} as const;

export const followSchema = {
    type: "array",
    description:
        "the ids of the zoomed axes whose domain follows the end of their extent as the data grows",
    items: { type: "string", minLength: 1 },
} as const;

export const axisRangeSchema = {
    type: "object",
    description: "a range on an axis",
    properties: {
        axisId: { type: "string", minLength: 1 },
        range: rangeSchema,
    },
    required: ["axisId", "range"],
    additionalProperties: false,
} as const;

export const brushSchema = {
    type: "object",
    description:
        "the brush: a range on one axis (a band across the plot) or on several (a rectangle); one range per axis",
    properties: {
        ranges: { type: "array", items: axisRangeSchema, minItems: 1 },
    },
    required: ["ranges"],
    additionalProperties: false,
} as const;

/** An axis' fields but its id and its dimension: the document's, and what `axis.set` patches. */
export const axisOptionSchemas = {
    extent: {
        ...rangeSchema,
        description:
            "the full domain [start, end]; absent: the extent of the data on this axis",
    },
    minSpan: {
        type: "number",
        exclusiveMinimum: 0,
        description:
            "the smallest span a zoom may reach (default: a millionth of the extent; a band axis: one band)",
    },
    nice: {
        type: "boolean",
        description: "widen the unzoomed domain to round tick values",
    },
    reversed: {
        type: "boolean",
        description:
            "run the axis against its usual direction: an x axis from the end of the reading direction, a value y axis from the top, a band y axis from the bottom (its usual order is top-down, the first category on top)",
    },
    timeZone: {
        type: "string",
        minLength: 1,
        description:
            'a time axis\' own zone when it is not the chart\'s: an IANA name, "UTC" or "local"',
    },
    weekStart: {
        enum: [1, 2, 3, 4, 5, 6, 7],
        description:
            "a time axis' own first day of the week when it is not the chart's, ISO 8601: 1 (Monday) to 7 (Sunday)",
    },
    barInterval: {
        enum: ["minute", "hour", "day", "week", "month", "quarter", "year"],
        description:
            "a time axis' bars: each spans the calendar interval its x is in, on the axis' zone (bandPadding, barGap and barMode apply); without it a time axis draws no bars",
    },
    alignTicks: {
        type: "string",
        minLength: 1,
        description:
            "a linear axis' ticks on another linear axis' gridlines: the id of an axis of the same dimension; this axis' unzoomed domain widens to as many ticks on a round step covering its data",
    },
    tickCount: {
        type: "integer",
        minimum: 1,
        description:
            "about how many ticks to show (default: from the plot's size)",
    },
    categories: {
        type: "array",
        items: { type: "string" },
        description: "a band axis' categories, in order",
    },
    barMode: {
        enum: ["grouped", "stacked"],
        description:
            "a band axis' bars: side by side (default) or piled in one stack",
    },
    bandPadding: {
        type: "number",
        minimum: 0,
        maximum: 1,
        description:
            "a band axis: the share of a step left empty between two bands (default 0.2)",
    },
    bandPaddingOuter: {
        type: "number",
        minimum: 0,
        description:
            "a band axis: the space before the first band and after the last, in steps (default 0.1)",
    },
    bandAlign: {
        type: "number",
        minimum: 0,
        maximum: 1,
        description:
            "a band axis: where the bands sit in the space the outer padding leaves, 0 (start) to 1 (end); default 0.5",
    },
    barGap: {
        type: "number",
        minimum: 0,
        maximum: 1,
        description:
            "a band axis: the share of a bar's slot left empty between bars side by side (default 0)",
    },
    stackOffset: {
        enum: ["none", "expand", "diverging", "silhouette", "wiggle"],
        description:
            'a value axis: where its stacks start. "diverging" (default) piles positive values up from zero and negative ones down, "none" is the running sum, "expand" makes every index total 100 %, "silhouette" centres each index on zero and "wiggle" moves the baseline for the least slope (streamgraphs)',
    },
    stackOrder: {
        enum: ["series", "reverse", "inside-out"],
        description:
            'a value axis: its stacks\' bottom series, the first ("series", default) or the last ("reverse"); "inside-out" puts the largest series in the middle',
    },
} as const;

const axisIdSchema = { type: "string", minLength: 1 } as const;

const axisDimensionSchema = {
    enum: ["x", "y"],
    description:
        "x runs along the inline direction (mirrored in right-to-left), y up for values and top-down for categories; `reversed` flips either",
} as const;

export const axisScaleSchema = {
    enum: ["linear", "time", "band", "log"],
    description:
        "how the axis maps its values: numbers, instants (epoch ms), categories or a logarithm",
} as const;

/** An axis as a document writes it (its id may be left to the model). */
export const axisSchema = {
    type: "object",
    properties: {
        id: axisIdSchema,
        dimension: axisDimensionSchema,
        scale: axisScaleSchema,
        ...axisOptionSchemas,
    },
    required: ["dimension", "scale"],
    additionalProperties: false,
} as const;

/** An axis as the model holds it: with its id. */
export const axisDescriptorSchema = {
    ...axisSchema,
    required: ["id", "dimension", "scale"],
} as const;

export const seriesKindSchema = {
    enum: ["line", "area", "scatter", "bar", "rule", "layout"],
    description:
        'the marks the series draws; "layout" is a series the engine\'s own layout places, without axes',
} as const;

/** A series' options: the document's, and what `series.set` patches. */
export const seriesOptionSchemas = {
    stack: {
        type: "string",
        description:
            "the stack a line, area or bar series piles in, with the series of the same name on the same axes (a rule takes none)",
    },
    curve: {
        enum: [
            "linear",
            "step-before",
            "step-after",
            "step-middle",
            "monotone",
        ],
        description:
            'how a line or an area joins its points (default "linear")',
    },
    connectGaps: {
        type: "boolean",
        description:
            "a line or an area runs over its missing values instead of breaking (default false)",
    },
    orientation: {
        enum: ["vertical", "horizontal"],
        description:
            'which way a bar grows (a rule stands); default: "horizontal" when its y axis is a band axis and its x axis is not. A line or an area runs along y and measures on x only when it says "horizontal" (never inferred; not in a stack)',
    },
    sizeRange: {
        type: "array",
        description:
            "a sized scatter's (fields.size, a bubble chart) radius bounds in CSS pixels, [min, max] (default [2, 24])",
        prefixItems: [
            { type: "number", minimum: 0 },
            { type: "number", minimum: 0 },
        ],
        items: false,
        minItems: 2,
    },
} as const;

const seriesAxisIdSchema = {
    type: "string",
    minLength: 1,
    description: "required for a cartesian kind",
} as const;

/** A series as a document writes it (its id and its hidden flag may be left out). */
export const seriesSchema = {
    type: "object",
    properties: {
        id: { type: "string", minLength: 1 },
        kind: seriesKindSchema,
        xAxisId: seriesAxisIdSchema,
        yAxisId: seriesAxisIdSchema,
        hidden: { type: "boolean" },
        ...seriesOptionSchemas,
    },
    required: ["kind"],
    additionalProperties: false,
} as const;

/** A series as the model holds it: its id, its axes (empty for a `"layout"` series), its flag. */
export const seriesDescriptorSchema = {
    type: "object",
    properties: {
        id: { type: "string", minLength: 1 },
        kind: seriesKindSchema,
        xAxisId: { type: "string" },
        yAxisId: { type: "string" },
        hidden: { type: "boolean" },
        ...seriesOptionSchemas,
    },
    required: ["id", "kind", "xAxisId", "yAxisId", "hidden"],
    additionalProperties: false,
} as const;

export const weekStartSchema = {
    enum: [1, 2, 3, 4, 5, 6, 7],
    description:
        "the day the chart's weeks start on (weekly ticks, weekly bars), ISO 8601: 1 (Monday) to 7 (Sunday); absent: Monday",
} as const;

export const timeZoneSchema = {
    type: "string",
    minLength: 1,
    description:
        'an IANA time zone name, "UTC" or "local"; absent: the host\'s zone',
} as const;

/** Where `focus.in` returns to, for a model that remembers. */
export const focusReturnSchema = {
    type: "object",
    properties: {
        seriesId: { type: "string", minLength: 1 },
        index: { type: "integer", minimum: 0 },
    },
    required: ["seriesId"],
    additionalProperties: false,
    description:
        "where focus.in goes back to: the series the focus left, and the point it left in it",
} as const;

/** Where the keyboard's focus is: the chart, a series, or a point of a series. */
export const chartFocusSchema = {
    type: "object",
    oneOf: [
        {
            type: "object",
            properties: { level: { const: "chart" } },
            required: ["level"],
            additionalProperties: false,
        },
        {
            type: "object",
            properties: {
                level: { const: "series" },
                seriesId: { type: "string", minLength: 1 },
            },
            required: ["level", "seriesId"],
            additionalProperties: false,
        },
        {
            type: "object",
            properties: {
                level: { const: "point" },
                seriesId: { type: "string", minLength: 1 },
                index: { type: "integer", minimum: 0 },
            },
            required: ["level", "seriesId", "index"],
            additionalProperties: false,
        },
    ],
} as const;

const annotationIdSchema = { type: "string", minLength: 1 } as const;

const annotationExtentSchema = {
    type: "boolean",
    description:
        "the annotation's values count in their axes' extents, as data does (default false)",
} as const;

/** An annotation: a reference line, a band or region, or a point note. */
export const annotationSchema = {
    type: "object",
    description:
        "an annotation, by id (its label and look are the app's): a reference line, a band or region, or a point note",
    oneOf: [
        {
            type: "object",
            description:
                "a reference line: one value on one axis, across the plot",
            properties: {
                id: annotationIdSchema,
                kind: { const: "line" },
                axisId: { type: "string", minLength: 1 },
                value: {
                    type: "number",
                    description:
                        "in the axis' units (epoch ms on a time axis, a band place on a band axis)",
                },
                extent: annotationExtentSchema,
            },
            required: ["id", "kind", "axisId", "value"],
            additionalProperties: false,
        },
        {
            type: "object",
            description:
                "a band (a range on one axis, across the plot) or a region (a range on an x axis and one on a y axis)",
            properties: {
                id: annotationIdSchema,
                kind: { const: "band" },
                ranges: { type: "array", items: axisRangeSchema, minItems: 1 },
                extent: annotationExtentSchema,
            },
            required: ["id", "kind", "ranges"],
            additionalProperties: false,
        },
        {
            type: "object",
            description:
                "a point note at values: one on an x axis and one on a y axis, by axis id (a category's index on a band axis)",
            properties: {
                id: annotationIdSchema,
                kind: { const: "point" },
                values: {
                    type: "object",
                    additionalProperties: { type: "number" },
                },
                extent: annotationExtentSchema,
            },
            required: ["id", "kind", "values"],
            additionalProperties: false,
        },
        {
            type: "object",
            description:
                "a point note at a point of a series, which it follows as the data changes",
            properties: {
                id: annotationIdSchema,
                kind: { const: "point" },
                at: pointRefSchema,
                extent: annotationExtentSchema,
            },
            required: ["id", "kind", "at"],
            additionalProperties: false,
        },
    ],
} as const;

/** The chart document, version 1. */
export const chartSchema = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "Chart document",
    description:
        "A chart's descriptors (axes, series) and interaction state (viewport, brush, selection, focus). Its series' values are not here: the app keeps them beside it.",
    type: "object",
    properties: {
        version: { const: 1 },
        timeZone: timeZoneSchema,
        weekStart: weekStartSchema,
        axes: { type: "array", items: axisSchema },
        series: { type: "array", items: seriesSchema },
        viewport: viewportSchema,
        follow: followSchema,
        brush: { oneOf: [brushSchema, { type: "null" }] },
        selection: { type: "array", items: pointRefSchema },
        focusedPoint: { oneOf: [pointRefSchema, { type: "null" }] },
        focusedSeriesId: {
            type: "string",
            minLength: 1,
            description:
                "the focused series: the keyboard's focus at the series level (a focused point wins over it)",
        },
        focusReturn: focusReturnSchema,
        annotations: { type: "array", items: annotationSchema },
    },
    required: ["version", "axes", "series"],
    additionalProperties: false,
} as const;
