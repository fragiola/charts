// Token mode: a canvas mark's look comes from CSS custom properties on the canvas element, so the
// app styles a canvas chart from its theme the way it styles SVG parts, with no class name the
// core knows of (AGENTS.md rule 2). Read once per theme change and cached by the painter, never per
// frame.
import { type PointShape, pointShapeOf } from "../geometry/point-shape.ts";
import type { TokenSource } from "./canvas-host.ts";
import { type ColorScheme, resolveLightDark } from "./resolve-light-dark.ts";

export type { PointShape } from "../geometry/point-shape.ts";

/** One series' look on the canvas. */
export interface SeriesTokens {
    /** any CSS colour the canvas accepts; default: the canvas element's `color` */
    readonly color: string;
    /** a line's (and an area's edge) width in CSS pixels; default 1 */
    readonly lineWidth: number;
    /** a scatter point's side or diameter in CSS pixels; default 2 */
    readonly pointSize: number;
    /**
     * a scatter point's shape (`square`, `circle`, `diamond`, `triangle`, `cross`); default
     * `square`. With the dash, the cue that tells series apart where colours cannot
     */
    readonly pointShape: PointShape;
    /**
     * a line's (and an area's edge) dash, lengths in CSS pixels (`6 3`); default: none, a solid
     * line
     */
    readonly dash: readonly number[];
    /** an area's fill opacity, 0–1; default 0.15 */
    readonly areaOpacity: number;
    /** a bar's fill opacity, 0–1; default 1 */
    readonly barOpacity: number;
    /** a bar's corner radius in CSS pixels (`3` or `3px`); default 0: square */
    readonly barRadius: number;
    /** a rule's caps (whiskers) across each end, their length in CSS pixels; default 0: none */
    readonly cap: number;
    /**
     * a rule's head at its value end, in `pointShape`: its `point-size` when that token is set;
     * default 0, no head (a scatter's default size is 2)
     */
    readonly valuePointSize: number;
    /** a rule's head at its base end, in `pointShape` (`base-point-size`); default 0: none */
    readonly basePointSize: number;
}

/** Every token the painter reads, resolved. */
export interface ChartTokens {
    readonly series: { readonly [seriesId: string]: SeriesTokens };
    /** a series' opacity while points of other series are selected and none of its own; default 1 */
    readonly unselectedOpacity: number;
}

/**
 * A series' tokens are `--charts-series-<id>-<token>`, then `--charts-series-<n>-<token>` (`n`
 * its place among the document's series, from 1: what a theme sets once for every chart), then
 * the chart-wide `--charts-<token>`: `color`, `line-width`, `dash`, `point-size`, `point-shape`,
 * `area-opacity`, `bar-opacity`, `bar-radius`, and a rule's `cap` and `base-point-size`. A series id is used as it is in the property name; characters a custom
 * property name cannot hold become `_`.
 */
export const TOKEN_NAMES = {
    series: (seriesId: string, token: string) =>
        `--charts-series-${seriesId.replace(/[^\w-]/g, "_")}-${token}`,
    chart: (token: string) => `--charts-${token}`,
} as const;

/**
 * The colour of a mark no token colours: the canvas element's own `color`, as an SVG mark
 * inherits it. The library ships no colour: where a computed style gives none (a stand-in), the
 * keyword a canvas context resolves to its element's `color`.
 */
export const INHERITED_COLOR = "currentColor";

/** A dash token's lengths (`6 3`, `6, 3`); none for `none`, nothing, or a list with no length. */
export function parseDash(value: string): readonly number[] {
    const lengths = value
        .split(/[\s,]+/)
        .map((part) => Number.parseFloat(part))
        .filter((length) => Number.isFinite(length) && length >= 0);
    return Object.freeze(lengths.some((length) => length > 0) ? lengths : []);
}

function numberOr(value: string, fallback: number): number {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Reads the tokens of these series from a computed style (the canvas element's). `seriesIds` are
 * the document's series in order: a series' index is its place in them, from 1. A colour written
 * with `light-dark()` takes its branch for `scheme` (the element's colour scheme; default light).
 */
export function readChartTokens(
    style: TokenSource,
    seriesIds: readonly string[],
    scheme: ColorScheme = "light",
): ChartTokens {
    const read = (name: string) =>
        resolveLightDark(style.getPropertyValue(name).trim(), scheme);
    const chart = (token: string) => read(TOKEN_NAMES.chart(token));
    const defaults = {
        color: chart("color") || read("color") || INHERITED_COLOR,
        lineWidth: numberOr(chart("line-width"), 1),
        pointSize: numberOr(chart("point-size"), 2),
        pointShape: chart("point-shape"),
        dash: chart("dash"),
        areaOpacity: numberOr(chart("area-opacity"), 0.15),
        barOpacity: numberOr(chart("bar-opacity"), 1),
        barRadius: numberOr(chart("bar-radius"), 0),
        cap: numberOr(chart("cap"), 0),
        valuePointSize: numberOr(chart("point-size"), 0),
        basePointSize: numberOr(chart("base-point-size"), 0),
    };
    const series: Record<string, SeriesTokens> = {};
    seriesIds.forEach((seriesId, index) => {
        // the series' own token (by id) first, then its index's
        const own = (token: string) =>
            read(TOKEN_NAMES.series(seriesId, token)) ||
            read(TOKEN_NAMES.series(String(index + 1), token));
        const shape = own("point-shape") || defaults.pointShape;
        series[seriesId] = Object.freeze({
            color: own("color") || defaults.color,
            lineWidth: numberOr(own("line-width"), defaults.lineWidth),
            pointSize: numberOr(own("point-size"), defaults.pointSize),
            pointShape: pointShapeOf(shape) ?? "square",
            dash: parseDash(own("dash") || defaults.dash),
            areaOpacity: numberOr(own("area-opacity"), defaults.areaOpacity),
            barOpacity: Math.min(
                1,
                Math.max(0, numberOr(own("bar-opacity"), defaults.barOpacity)),
            ),
            barRadius: Math.max(
                0,
                numberOr(own("bar-radius"), defaults.barRadius),
            ),
            cap: Math.max(0, numberOr(own("cap"), defaults.cap)),
            valuePointSize: Math.max(
                0,
                numberOr(own("point-size"), defaults.valuePointSize),
            ),
            basePointSize: Math.max(
                0,
                numberOr(own("base-point-size"), defaults.basePointSize),
            ),
        });
    });
    return Object.freeze({
        series: Object.freeze(series),
        unselectedOpacity: Math.min(
            1,
            Math.max(0, numberOr(chart("unselected-opacity"), 1)),
        ),
    });
}
