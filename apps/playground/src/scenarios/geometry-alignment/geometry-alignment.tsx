// The core math's geometry drawn twice from one view: on the canvas (reds, token mode) and in SVG
// over it (blues), so the e2e alignment test can show either layer alone and compare where their
// ink falls, pixel by pixel, at rest and zoomed. One case per page (`?case=`), every v1 mark:
// straight lines (with a gap), every curve and `connectGaps`, a time axis zoomed to seconds, a
// log axis, lines, an area and points over categories (a band axis), stacked areas (with a gap), 100 %
// areas on a monotone curve, a streamgraph (wiggle, inside-out), ranks as lines (a bump chart), bars grouped, stacked with negatives, 100 %, and horizontal grouped
// and stacked, and scatter points square and round; a range area and floating bars; rules
// standing and sideways; bubbles (a scatter's sizes); a horizontal area along y; bars on a time
// axis, one per month; and lines, areas, a log axis, categories and bars on reversed axes. In the stacked cases the middle series is
// drawn nearly white in both layers, so both of its edges count in the comparison.
import {
    type BarRect,
    Chart,
    type ChartData,
    type ChartDocument,
    type ChartPointDatum,
    type ChartRuleDatum,
    type ChartSeriesState,
    createChartData,
    rankColumns,
    type SeriesView,
} from "@fragiola/charts-react";
import { ChartCanvas } from "@fragiola/charts-react/canvas";
import { ChartWebgl } from "@fragiola/charts-react/webgl";
import { ChartWorkerCanvas } from "@fragiola/charts-react/worker";
import { useRef, useState } from "react";
import { FrameProbe } from "../../kit/frame-probe.tsx";
import type { ProbedPainter } from "../../kit/probe.ts";

const INSETS = { top: 16, bottom: 16, start: 16, end: 16 };
const IDS = ["one", "two", "three", "four", "five"] as const;

/** A repeatable wave: no random source, the same picture on every run. */
function wave(
    length: number,
    phase: number,
    low: number,
    high: number,
): Float64Array {
    return new Float64Array(length).map((_, index) => {
        const unit =
            (Math.sin(index * 0.9 + phase) +
                Math.sin(index * 0.37 + phase * 2)) /
                4 +
            0.5;
        return low + unit * (high - low);
    });
}

const indices = (length: number) =>
    new Float64Array(length).map((_, index) => index);

interface Case {
    readonly title: string;
    readonly document: ChartDocument;
    readonly data: ChartData;
}

function areas(
    title: string,
    axis: Partial<ChartDocument["axes"][number]>,
    series: Partial<ChartDocument["series"][number]>,
): Case {
    const data = createChartData();
    const x = indices(40);
    IDS.slice(0, 3).forEach((id, index) => {
        const y = wave(40, index * 1.7, 5, 30);
        // a gap in the middle series: the layers above keep their own values over it
        if (index === 1) y.fill(Number.NaN, 18, 21);
        data.set(id, { x, y });
    });
    return {
        title,
        data,
        document: {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear", ...axis },
            ],
            series: IDS.slice(0, 3).map((id) => ({
                id,
                kind: "area" as const,
                xAxisId: "x",
                yAxisId: "y",
                stack: "all",
                ...series,
            })),
        },
    };
}

/** Every curve, or `only` one of them (the series' id) on its own. */
function curves(only: string | null): Case {
    const data = createChartData();
    const x = indices(24);
    const shapes = [
        { curve: "monotone" },
        { curve: "step-before" },
        { curve: "step-after" },
        { curve: "step-middle" },
        { curve: "monotone", connectGaps: true },
    ] as const;
    shapes.forEach((_, index) => {
        const y = wave(24, index * 2.3, index * 12, index * 12 + 10);
        if (index === 2 || index === 4) y.fill(Number.NaN, 10, 13);
        data.set(IDS[index] as string, { x, y });
    });
    return {
        title: "Curves and connectGaps",
        data,
        document: {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: shapes
                .map((shape, index) => ({
                    id: IDS[index] as string,
                    kind: "line" as const,
                    xAxisId: "x",
                    yAxisId: "y",
                    ...shape,
                }))
                .filter((series) => only === null || series.id === only),
        },
    };
}

/** Three straight lines, the second with a gap; or `only` one of them. */
function lines(only: string | null): Case {
    const data = createChartData();
    const x = indices(60);
    IDS.slice(0, 3).forEach((id, index) => {
        const y = wave(60, index * 1.9, index * 8, index * 8 + 30);
        if (index === 1) y.fill(Number.NaN, 25, 28);
        data.set(id, { x, y });
    });
    return {
        title: "Straight lines, with a gap",
        data,
        document: {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: IDS.slice(0, 3)
                .map((id) => ({
                    id,
                    kind: "line" as const,
                    xAxisId: "x",
                    yAxisId: "y",
                }))
                .filter((series) => only === null || series.id === only),
        },
    };
}

/**
 * Three series of scatter points, no two points over the same columns: each point's own ink
 * counts in the comparison of the columns' centres.
 */
function scatter(title: string): Case {
    const data = createChartData();
    IDS.slice(0, 3).forEach((id, index) => {
        const x = new Float64Array(36).map((_, at) => at * 3 + index);
        const y = wave(36, index * 3.7 + 1, 0, 100).map(
            (value, at) => (value + at * 13) % 100,
        );
        data.set(id, { x, y });
    });
    return {
        title,
        data,
        document: {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: IDS.slice(0, 3).map((id) => ({
                id,
                kind: "scatter" as const,
                xAxisId: "x",
                yAxisId: "y",
            })),
        },
    };
}

/**
 * Bubbles (Issue #59): two sized scatters on one square-root scale, their radii from 2 to 24 px,
 * a size of 0 and a missing one drawing no point. Round, as `Chart.Point` draws them at their
 * own radius.
 */
function bubbles(): Case {
    const data = createChartData();
    IDS.slice(0, 2).forEach((id, index) => {
        const x = new Float64Array(14).map((_, at) => at * 7 + index * 3);
        const y = wave(14, index * 2.3 + 0.5, 10, 90);
        const size = wave(14, index * 1.7 + 2.1, 0, 400);
        size[3] = 0;
        size[9] = Number.NaN;
        data.set(id, { x, y, fields: { size } }, { sorted: false });
    });
    return {
        title: "Bubbles: two sized scatters on one scale",
        data,
        document: {
            version: 1,
            axes: [
                {
                    id: "x",
                    dimension: "x",
                    scale: "linear",
                    extent: [-10, 100],
                },
                { id: "y", dimension: "y", scale: "linear", extent: [0, 100] },
            ],
            series: IDS.slice(0, 2).map((id) => ({
                id,
                kind: "scatter" as const,
                xAxisId: "x",
                yAxisId: "y",
            })),
        },
    };
}

function bars(
    title: string,
    options: {
        band?: Partial<ChartDocument["axes"][number]>;
        value?: Partial<ChartDocument["axes"][number]>;
        horizontal?: boolean;
        negatives?: boolean;
    },
): Case {
    const categories = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
    const data = createChartData();
    const places = indices(categories.length);
    IDS.slice(0, 3).forEach((id, index) => {
        const values = wave(
            categories.length,
            index * 1.3,
            options.negatives ? -20 : 5,
            40,
        );
        if (options.horizontal) {
            // a horizontal bar's value is its x: not ascending
            data.set(id, { x: values, y: places }, { sorted: false });
        } else {
            data.set(id, { x: places, y: values });
        }
    });
    const horizontal = options.horizontal === true;
    return {
        title,
        data,
        document: {
            version: 1,
            axes: [
                {
                    id: "band",
                    dimension: horizontal ? "y" : "x",
                    scale: "band",
                    categories,
                    ...options.band,
                },
                {
                    id: "value",
                    dimension: horizontal ? "x" : "y",
                    scale: "linear",
                    ...options.value,
                },
            ],
            series: IDS.slice(0, 3).map((id) => ({
                id,
                kind: "bar" as const,
                xAxisId: horizontal ? "value" : "band",
                yAxisId: horizontal ? "band" : "value",
            })),
        },
    };
}

/**
 * A time axis in 2026 zoomed to ten seconds of a series that spans two years: a day apart, then
 * a quarter of a second apart. One float32 holds a millisecond of two years to about an hour's
 * worth of pixels here; the painters that keep values on the GPU must split them.
 */
function timeSeconds(): Case {
    const data = createChartData();
    const dense = Date.UTC(2026, 11, 9, 12);
    const x = Float64Array.from([
        ...Array.from(
            { length: 700 },
            (_, index) => Date.UTC(2025, 0, 1) + index * 86_400_000,
        ),
        ...Array.from({ length: 200 }, (_, index) => dense + index * 250),
    ]);
    data.set("one", { x, y: wave(x.length, 0.4, 0, 30) });
    return {
        title: "A time axis in 2026, zoomed to seconds",
        data,
        document: {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "time", timeZone: "UTC" },
                { id: "y", dimension: "y", scale: "linear", extent: [0, 30] },
            ],
            series: [{ id: "one", kind: "area", xAxisId: "x", yAxisId: "y" }],
            viewport: { x: [dense + 10_000, dense + 20_000] },
        },
    };
}

/** Lines and an area on a log axis: straight between their points in pixels, three decades. */
function logLines(): Case {
    const data = createChartData();
    const x = indices(40);
    IDS.slice(0, 3).forEach((id, index) => {
        const y = wave(40, index * 1.3, 0, 1).map(
            (value) => 10 ** (index + value * 1.5),
        );
        if (index === 1) y.fill(Number.NaN, 12, 14);
        data.set(id, { x, y });
    });
    return {
        title: "Lines and an area on a log axis",
        data,
        document: {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "log", extent: [1, 5000] },
            ],
            series: [
                { id: "one", kind: "area", xAxisId: "x", yAxisId: "y" },
                {
                    id: "two",
                    kind: "line",
                    xAxisId: "x",
                    yAxisId: "y",
                    curve: "step-middle",
                },
                {
                    id: "three",
                    kind: "line",
                    xAxisId: "x",
                    yAxisId: "y",
                    curve: "monotone",
                },
            ],
        },
    };
}

/**
 * Lines, an area or scatter points over categories: each point is in the middle of its
 * category's band, with a gap in the second series; `withBars` puts a bar series under them on
 * the same band axis.
 */
function bandPoints(
    title: string,
    kinds: readonly ("line" | "area" | "scatter" | "bar")[],
): Case {
    const categories = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
    const data = createChartData();
    const places = indices(categories.length);
    kinds.forEach((_, index) => {
        const y = wave(categories.length, index * 1.9 + 0.3, 5, 40);
        if (index === 1) y[4] = Number.NaN;
        data.set(IDS[index] as string, { x: places, y });
    });
    return {
        title,
        data,
        document: {
            version: 1,
            axes: [
                { id: "band", dimension: "x", scale: "band", categories },
                { id: "value", dimension: "y", scale: "linear" },
            ],
            series: kinds.map((kind, index) => ({
                id: IDS[index] as string,
                kind,
                xAxisId: "band",
                yAxisId: "value",
            })),
        },
    };
}

/**
 * Two-field series (Issue #57): a range area from its `base` to its value, with a gap, or
 * floating bars grouped, each from its own base (some above their value: decreasing).
 */
function ranges(kind: "area" | "bar"): Case {
    const data = createChartData();
    const count = kind === "area" ? 40 : 8;
    const x = indices(count);
    const ids = IDS.slice(0, kind === "area" ? 1 : 2);
    ids.forEach((id, index) => {
        const high = wave(count, index * 1.7, 20, 40);
        const low = wave(count, index * 1.7 + 2.1, 0, 25);
        if (kind === "area") low.fill(Number.NaN, 18, 21);
        data.set(id, { x, y: high, fields: { base: low } });
    });
    const categories = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
    return {
        title:
            kind === "area"
                ? "A range area, with a gap in its base"
                : "Floating bars, grouped",
        data,
        document: {
            version: 1,
            axes: [
                kind === "area"
                    ? { id: "x", dimension: "x", scale: "linear" }
                    : {
                          id: "x",
                          dimension: "x",
                          scale: "band",
                          categories,
                          barGap: 0.1,
                      },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: ids.map((id) => ({
                id,
                kind,
                xAxisId: "x",
                yAxisId: "y",
            })),
        },
    };
}

/**
 * Bars on a time axis (Issue #66): two series side by side in each month of 2025 on a UTC time
 * axis, each month as wide as its days (February the narrowest).
 */
function timeBars(): Case {
    const data = createChartData();
    const x = new Float64Array(12).map((_, month) => Date.UTC(2025, month, 1));
    ["one", "two"].forEach((id, index) => {
        data.set(id, { x, y: wave(12, index * 1.7, 5, 40) });
    });
    return {
        title: "Bars on a time axis, one per month",
        data,
        document: {
            version: 1,
            timeZone: "UTC",
            axes: [
                {
                    id: "x",
                    dimension: "x",
                    scale: "time",
                    barInterval: "month",
                    barGap: 0.1,
                },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: ["one", "two"].map((id) => ({
                id,
                kind: "bar" as const,
                xAxisId: "x",
                yAxisId: "y",
            })),
        },
    };
}

/**
 * Rules (Issue #58): error-bar stems from their base to their value on a linear x, or a
 * dumbbell's bars from a base to a value along x, one per category on a band y axis. Stems
 * only: the WebGL painter has no program for caps or heads.
 */
function rules(horizontal: boolean): Case {
    const data = createChartData();
    const categories = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
    const count = horizontal ? categories.length : 30;
    const places = indices(count);
    const high = wave(count, 0.7, 20, 40);
    const low = wave(count, 2.9, 0, 18);
    data.set(
        "one",
        horizontal
            ? { x: high, y: places, fields: { base: low } }
            : { x: places, y: high, fields: { base: low } },
        { sorted: !horizontal },
    );
    return {
        title: horizontal
            ? "Rules on a band y axis (a dumbbell's bars)"
            : "Rules from a base (error bars' stems)",
        data,
        document: {
            version: 1,
            axes: horizontal
                ? [
                      { id: "x", dimension: "x", scale: "linear" },
                      { id: "y", dimension: "y", scale: "band", categories },
                  ]
                : [
                      { id: "x", dimension: "x", scale: "linear" },
                      { id: "y", dimension: "y", scale: "linear" },
                  ],
            series: [{ id: "one", kind: "rule", xAxisId: "x", yAxisId: "y" }],
        },
    };
}

/**
 * A bump chart (Issue #60): four series ranked at each index (`rankColumns`), drawn as monotone
 * lines on a reversed rank axis, 1 at the top; or `only` one of them.
 */
function bump(only: string | null): Case {
    const data = createChartData();
    const x = indices(12);
    const ids = IDS.slice(0, 4);
    const ranked = rankColumns(
        ids.map((_, index) => wave(12, index * 1.3, 10, 40)),
    );
    ids.forEach((id, index) => {
        const { y, fields } = ranked[index] as (typeof ranked)[number];
        data.set(id, { x, y, fields });
    });
    return {
        title: "Ranks as monotone lines on a reversed axis (a bump chart)",
        data,
        document: {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                {
                    id: "y",
                    dimension: "y",
                    scale: "linear",
                    reversed: true,
                    extent: [0.5, 4.5],
                },
            ],
            series: ids
                .map((id) => ({
                    id,
                    kind: "line" as const,
                    xAxisId: "x",
                    yAxisId: "y",
                    curve: "monotone" as const,
                }))
                .filter((series) => only === null || series.id === only),
        },
    };
}

/**
 * A horizontal area (Issue #61): it runs along y (its data sorted along y) and is measured on x,
 * from the x axis' zero, on a monotone curve that follows y, with a gap in its values.
 */
function horizontalArea(): Case {
    const data = createChartData();
    // (as many points down the plot as the vertical cases have across it, per pixel)
    const x = wave(14, 0.4, 5, 30);
    x.fill(Number.NaN, 6, 8);
    data.set("one", { x, y: indices(14) }, { sorted: "y" });
    return {
        title: "A horizontal area along y, monotone, with a gap",
        data,
        document: {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: [
                {
                    id: "one",
                    kind: "area",
                    xAxisId: "x",
                    yAxisId: "y",
                    orientation: "horizontal",
                    curve: "monotone",
                },
            ],
        },
    };
}

/** A case with every axis run against its usual direction (`reversed`, Issue #34). */
function reversed(title: string, of: Case): Case {
    return {
        title,
        data: of.data,
        document: {
            ...of.document,
            axes: of.document.axes.map((axis) => ({ ...axis, reversed: true })),
        },
    };
}

const CASES: Record<string, (only: string | null) => Case> = {
    "band-line": () => bandPoints("A line over categories", ["line"]),
    "band-lines": () =>
        bandPoints("Lines over categories, with a gap", ["line", "line"]),
    "band-area": () => bandPoints("An area over categories", ["area"]),
    "band-scatter": () =>
        bandPoints("Scatter points over categories", [
            "scatter",
            "scatter",
            "scatter",
        ]),
    "band-mixed": () =>
        bandPoints("Bars and a line on one band axis", ["bar", "line"]),
    "stacked-areas": () => areas("Stacked areas, with a gap", {}, {}),
    "stream-areas": () =>
        areas(
            "A streamgraph: wiggle, inside-out, on a monotone curve, with a gap",
            { stackOffset: "wiggle", stackOrder: "inside-out" },
            { curve: "monotone" },
        ),
    "bump-lines": bump,
    "range-area": () => ranges("area"),
    "horizontal-area": horizontalArea,
    "range-bars": () => ranges("bar"),
    "time-bars": timeBars,
    rules: () => rules(false),
    "rules-horizontal": () => rules(true),
    "expand-areas": () =>
        areas(
            "100 % areas on a monotone curve",
            { stackOffset: "expand" },
            { curve: "monotone" },
        ),
    curves,
    lines,
    "time-seconds": timeSeconds,
    "log-lines": logLines,
    "scatter-squares": () => scatter("Scatter, square points"),
    "scatter-circles": () => scatter("Scatter, round points"),
    bubbles,
    "grouped-bars": () =>
        bars("Bars, grouped, with negatives", {
            band: { barGap: 0.1 },
            negatives: true,
        }),
    "stacked-bars": () =>
        bars("Stacked bars, with negatives", {
            band: { barMode: "stacked" },
            negatives: true,
        }),
    "expand-bars": () =>
        bars("100 % bars", {
            band: { barMode: "stacked", bandPadding: 0.4, bandAlign: 0 },
            value: { stackOffset: "expand" },
        }),
    "horizontal-bars": () =>
        bars("Horizontal bars, grouped", {
            band: { barGap: 0.2 },
            horizontal: true,
            negatives: true,
        }),
    "horizontal-stacked-bars": () =>
        bars("Horizontal bars, stacked in reverse order", {
            band: { barMode: "stacked" },
            value: { stackOrder: "reverse" },
            horizontal: true,
        }),
    "reversed-lines": (only) =>
        reversed("Lines on reversed axes, with a gap", lines(only)),
    "reversed-areas": () =>
        reversed(
            "Stacked areas on reversed axes",
            areas("", {}, { curve: "monotone" }),
        ),
    "reversed-log-lines": () => reversed("A log axis, reversed", logLines()),
    "reversed-band-line": () =>
        reversed("A line over reversed categories", bandPoints("", ["line"])),
    "reversed-stacked-bars": () =>
        reversed(
            "Stacked bars on reversed axes, with negatives",
            bars("", { band: { barMode: "stacked" }, negatives: true }),
        ),
    "reversed-horizontal-bars": () =>
        reversed(
            "Horizontal bars bottom-up, their values right to left",
            bars("", {
                band: { barGap: 0.2 },
                horizontal: true,
                negatives: true,
            }),
        ),
};

type Shown = "both" | "canvas" | "svg";
type Renderer = "canvas" | "webgl" | "worker";
const RENDERERS: readonly Renderer[] = ["canvas", "webgl", "worker"];

/** The worker of the worker painter, started by the app (the library never starts one). */
const startWorker = () =>
    new Worker(new URL("../../kit/paint-worker.ts", import.meta.url), {
        type: "module",
    });

// the canvas' reds and the SVG's blues; in a stack the second series is nearly white in both
const CANVAS_COLORS =
    "[--charts-series-one-color:#ff0000] [--charts-series-three-color:#d00000] [--charts-series-four-color:#ff0000] [--charts-series-five-color:#d00000] [--charts-line-width:2] [--charts-area-opacity:1] [--charts-point-size:6]";
/**
 * `?look=`: the painter's layer in other colours, for the tests of what a painter does with a
 * token. `theme`: the app's palette (system colours under forced colours); `translucent`: a wide
 * half-transparent stroke, whose joins must not show; `inherited`: no colour token at all, so the
 * marks take the text colour the layer inherits.
 */
const LOOKS: Record<string, string> = {
    inherited:
        "[--charts-line-width:2] [--charts-area-opacity:1] [--charts-point-size:6]",
    theme: "[--charts-series-one-color:var(--palette-series-1)] [--charts-series-two-color:var(--palette-series-2)] [--charts-series-three-color:var(--palette-series-3)] [--charts-line-width:2] [--charts-area-opacity:1] [--charts-point-size:6]",
    translucent:
        "[--charts-color:rgb(255_0_0/0.5)] [--charts-line-width:8] [--charts-area-opacity:1] [--charts-bar-opacity:1] [--charts-point-size:6]",
    solid: "[--charts-color:#ff0000] [--charts-line-width:2]",
    dashed: "[--charts-color:#ff0000] [--charts-line-width:2] [--charts-dash:6_4]",
    "light-dark":
        "[--charts-color:light-dark(#ff0000,#0000ff)] [color-scheme:light_dark] [--charts-line-width:2] [--charts-area-opacity:1] [--charts-point-size:6]",
};
/** a scatter case's point shape on the canvas (the SVG draws the same shape, below) */
const CANVAS_SHAPE: Record<string, string> = {
    "scatter-circles": "[--charts-point-shape:circle]",
    bubbles: "[--charts-point-shape:circle]",
};
/** the cases whose series pile on each other: the middle one is drawn faint */
const PILED = new Set([
    "stacked-areas",
    "expand-areas",
    "stream-areas",
    "stacked-bars",
    "expand-bars",
    "horizontal-stacked-bars",
    "reversed-areas",
    "reversed-stacked-bars",
]);
const CANVAS_SECOND = {
    faint: "[--charts-series-two-color:#fff4f4]",
    // the curves case has no layers to tell apart: every line solid
    solid: "[--charts-series-two-color:#d00000]",
};
const SVG_COLORS: Record<string, string> = {
    one: "text-[#0000ff]",
    three: "text-[#0000d0]",
    four: "text-[#0000ff]",
    five: "text-[#0000d0]",
};
const SVG_SECOND = { faint: "text-[#f4f4ff]", solid: "text-[#0000d0]" };

const LINE =
    "fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]";
const drawBar = (bar: BarRect) => (
    <Chart.Bar bar={bar} className="fill-current" />
);
const drawCircle = (point: ChartPointDatum) => (
    <Chart.Point point={point} r={3} className="fill-current" />
);
// a bubble at its own radius (`Chart.Point`'s default)
const drawBubble = (point: ChartPointDatum) => (
    <Chart.Point point={point} className="fill-current" />
);
// a 6 px square about the point, as the canvas' square points are
const drawSquare = (point: ChartPointDatum) => (
    <rect
        x={point.px - 3}
        y={point.py - 3}
        width={6}
        height={6}
        className="fill-current"
    />
);
const drawRule = (rule: ChartRuleDatum) => (
    <Chart.Rule rule={rule} className={LINE} />
);
const drawSeries = (round: boolean) => (series: SeriesView) =>
    series.kind === "bar" ? (
        <Chart.Bars>{drawBar}</Chart.Bars>
    ) : series.kind === "rule" ? (
        <Chart.Rules>{drawRule}</Chart.Rules>
    ) : series.kind === "scatter" ? (
        <Chart.Points>
            {series.sizeRange ? drawBubble : round ? drawCircle : drawSquare}
        </Chart.Points>
    ) : (
        <>
            {series.kind === "area" ? (
                <Chart.Area className="fill-current" />
            ) : null}
            <Chart.Line className={LINE} />
        </>
    );

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = Object.values(CASES).map(
    (build) => build(null).document,
);

export default function GeometryAlignment() {
    const [shown, setShown] = useState<Shown>("both");
    const [{ id, shape, renderer, look }] = useState(() => {
        const query = new URLSearchParams(window.location.search);
        const asked = query.get("case") ?? "";
        const name = asked in CASES ? asked : "stacked-areas";
        const wanted = query.get("renderer") as Renderer;
        return {
            renderer: RENDERERS.includes(wanted) ? wanted : "canvas",
            look: LOOKS[query.get("look") ?? ""],
            id: name,
            shape: (CASES[name] as (only: string | null) => Case)(
                query.get("only"),
            ),
        };
    });
    const painter = useRef<ProbedPainter | null>(null);
    const keep = (value: ProbedPainter | null) => {
        painter.current = value;
    };
    const second = PILED.has(id) ? "faint" : "solid";
    const [draw] = useState(() => drawSeries(id === "scatter-circles"));
    const seriesColor = (state: ChartSeriesState) =>
        state.seriesId === "two"
            ? SVG_SECOND[second]
            : SVG_COLORS[state.seriesId];
    const layer = `${look ?? `${CANVAS_COLORS} ${CANVAS_SECOND[second]}`} ${
        CANVAS_SHAPE[id] ?? ""
    } ${shown === "svg" ? "invisible" : ""}`;
    return (
        <div className="flex flex-col gap-3">
            <nav className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">Case:</span>
                {Object.keys(CASES).map((name) => (
                    <a
                        key={name}
                        href={`?case=${name}&renderer=${renderer}`}
                        aria-current={name === id ? "page" : undefined}
                        className="rounded-md border border-line bg-base px-2 py-1 focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:bg-soft"
                    >
                        {name}
                    </a>
                ))}
            </nav>
            <div className="flex items-center gap-2 text-sm">
                <span className="text-muted">Show:</span>
                {(["both", "canvas", "svg"] as const).map((value) => (
                    <button
                        key={value}
                        type="button"
                        data-testid={`show-${value}`}
                        aria-pressed={shown === value}
                        onClick={() => setShown(value)}
                        className="rounded-md border border-line bg-base px-2 py-1 focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-soft"
                    >
                        {value === "both"
                            ? "Both"
                            : value === "canvas"
                              ? "Canvas (red)"
                              : "SVG (blue)"}
                    </button>
                ))}
                <span data-testid="case-title" className="text-muted">
                    {shape.title}
                </span>
            </div>
            <Chart.Root
                document={shape.document}
                data={shape.data}
                insets={INSETS}
                data-testid="chart"
                data-case={id}
                data-renderer={renderer}
                className="h-[360px] w-full select-none rounded-lg border border-line bg-[#ffffff]"
            >
                {renderer === "webgl" ? (
                    <ChartWebgl painterRef={keep} className={layer} />
                ) : renderer === "worker" ? (
                    <ChartWorkerCanvas
                        worker={startWorker}
                        painterRef={keep}
                        className={layer}
                    />
                ) : (
                    <ChartCanvas painterRef={keep} className={layer} />
                )}
                <Chart.Plot className="cursor-crosshair">
                    <Chart.Series
                        className={shown === "canvas" ? "invisible" : ""}
                        itemClassName={seriesColor}
                    >
                        {draw}
                    </Chart.Series>
                </Chart.Plot>
                <FrameProbe painter={painter} />
            </Chart.Root>
        </div>
    );
}
