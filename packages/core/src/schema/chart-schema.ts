// The JSON Schemas of the chart document and of the pieces commands reuse.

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

export const brushSchema = {
    type: "object",
    properties: {
        axisId: { type: "string", minLength: 1 },
        range: rangeSchema,
    },
    required: ["axisId", "range"],
    additionalProperties: false,
} as const;

export const axisSchema = {
    type: "object",
    properties: {
        id: { type: "string", minLength: 1 },
        dimension: { enum: ["x", "y"] },
        scale: { enum: ["linear", "time", "band", "log"] },
        extent: rangeSchema,
        minSpan: { type: "number", exclusiveMinimum: 0 },
        nice: { type: "boolean" },
        timeZone: { type: "string", minLength: 1 },
        tickCount: { type: "integer", minimum: 1 },
        categories: { type: "array", items: { type: "string" } },
        barMode: { enum: ["grouped", "stacked"] },
        bandPadding: { type: "number", minimum: 0, maximum: 1 },
        bandPaddingOuter: { type: "number", minimum: 0 },
        bandAlign: { type: "number", minimum: 0, maximum: 1 },
        barGap: { type: "number", minimum: 0, maximum: 1 },
        stackOffset: { enum: ["none", "expand", "diverging"] },
        stackOrder: { enum: ["series", "reverse"] },
    },
    required: ["dimension", "scale"],
    additionalProperties: false,
} as const;

export const seriesSchema = {
    type: "object",
    properties: {
        id: { type: "string", minLength: 1 },
        kind: {
            enum: ["line", "area", "scatter", "bar", "layout"],
            description:
                'the marks the series draws; "layout" is a series the engine\'s own layout places, without axes',
        },
        xAxisId: {
            type: "string",
            minLength: 1,
            description: "required for a cartesian kind",
        },
        yAxisId: {
            type: "string",
            minLength: 1,
            description: "required for a cartesian kind",
        },
        hidden: { type: "boolean" },
        stack: {
            type: "string",
            description:
                "the stack a line, area or bar series piles in, with the series of the same name on the same axes",
        },
        curve: {
            enum: [
                "linear",
                "step-before",
                "step-after",
                "step-middle",
                "monotone",
            ],
        },
        connectGaps: { type: "boolean" },
        orientation: { enum: ["vertical", "horizontal"] },
    },
    required: ["kind"],
    additionalProperties: false,
} as const;

/** The chart document, version 1. */
export const chartSchema = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "Chart document",
    type: "object",
    properties: {
        version: { const: 1 },
        timeZone: {
            type: "string",
            minLength: 1,
            description:
                'an IANA time zone name, "UTC" or "local"; absent: the host\'s zone',
        },
        axes: { type: "array", items: axisSchema },
        series: { type: "array", items: seriesSchema },
        viewport: viewportSchema,
        follow: followSchema,
        brush: { oneOf: [brushSchema, { type: "null" }] },
        selection: { type: "array", items: pointRefSchema },
        focusedPoint: { oneOf: [pointRefSchema, { type: "null" }] },
    },
    required: ["version", "axes", "series"],
    additionalProperties: false,
} as const;
