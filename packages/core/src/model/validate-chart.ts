import { chartSchema } from "../schema/chart-schema.ts";
import type { ValidationIssue } from "../schema/json-schema.ts";
import { validateSchema } from "../schema/validate-schema.ts";
import { isTimeZone } from "../time-zone/is-time-zone.ts";
import type { SeriesKind } from "./chart-types.ts";
import { isCartesianKind } from "./series-kinds.ts";

/** Thrown by `createChartModel` for a document that is not valid; `issues` says what and where. */
export class ChartValidationError extends Error {
    readonly issues: readonly ValidationIssue[];

    constructor(issues: readonly ValidationIssue[]) {
        const [first] = issues;
        super(
            first
                ? `Invalid chart document: ${first.path} ${first.message}${issues.length > 1 ? ` (and ${issues.length - 1} more)` : ""}`
                : "Invalid chart document",
        );
        this.name = "ChartValidationError";
        this.issues = issues;
    }
}

/**
 * Every issue of a chart document: its schema first, then the references (unique ids, series
 * axes that exist and have the right dimension, a viewport and a brush on known axes, points of
 * known series), the domains (an ascending extent, never across zero on a log axis) and the
 * time zones (names the runtime knows). Empty: valid. Never throws.
 */
export function validateChart(json: unknown): ValidationIssue[] {
    const issues = validateSchema(chartSchema, json);
    if (issues.length > 0) {
        return issues;
    }
    const input = json as {
        timeZone?: string;
        axes: {
            timeZone?: string;
            id?: string;
            dimension: string;
            scale: string;
            extent?: number[];
        }[];
        series: {
            id?: string;
            kind: SeriesKind;
            xAxisId?: string;
            stack?: string;
            yAxisId?: string;
        }[];
        viewport?: Record<string, number[]>;
        follow?: string[];
        brush?: { axisId: string; range: number[] } | null;
        selection?: { seriesId: string }[];
        focusedPoint?: { seriesId: string } | null;
    };
    const axes = new Map<string, { dimension: string; scale: string }>();
    if (input.timeZone !== undefined && !isTimeZone(input.timeZone)) {
        issues.push({ path: "/timeZone", message: "names no time zone" });
    }
    input.axes.forEach((axis, index) => {
        if (axis.id === undefined) return;
        if (axes.has(axis.id)) {
            issues.push({
                path: `/axes/${index}/id`,
                message: `duplicates the axis id "${axis.id}"`,
            });
        }
        axes.set(axis.id, axis);
    });
    input.axes.forEach((axis, index) => {
        if (axis.timeZone !== undefined && !isTimeZone(axis.timeZone)) {
            issues.push({
                path: `/axes/${index}/timeZone`,
                message: "names no time zone",
            });
        }
        if (!axis.extent) return;
        const [start, end] = axis.extent as [number, number];
        if (!(start < end)) {
            issues.push({
                path: `/axes/${index}/extent`,
                message: "must be ascending",
            });
        } else if (axis.scale === "log" && start <= 0 && end >= 0) {
            // a log scale has no place for zero: its domain is all positive, or all negative
            issues.push({
                path: `/axes/${index}/extent`,
                message: "must not reach zero on a log axis",
            });
        }
    });
    const series = new Set<string>();
    input.series.forEach((entry, index) => {
        if (entry.id !== undefined) {
            if (series.has(entry.id)) {
                issues.push({
                    path: `/series/${index}/id`,
                    message: `duplicates the series id "${entry.id}"`,
                });
            }
            series.add(entry.id);
        }
        for (const [field, dimension] of [
            ["xAxisId", "x"],
            ["yAxisId", "y"],
        ] as const) {
            const axisId = entry[field];
            if (axisId === undefined) {
                if (isCartesianKind(entry.kind)) {
                    issues.push({
                        path: `/series/${index}/${field}`,
                        message: `is required for a ${entry.kind} series`,
                    });
                }
                continue;
            }
            const axis = axes.get(axisId);
            if (!axis) {
                issues.push({
                    path: `/series/${index}/${field}`,
                    message: `names no axis ("${axisId}")`,
                });
            } else if (axis.dimension !== dimension) {
                issues.push({
                    path: `/series/${index}/${field}`,
                    message: `names a ${axis.dimension} axis`,
                });
            }
        }
        if (
            entry.stack !== undefined &&
            (axes.get(entry.xAxisId ?? "")?.scale === "log" ||
                axes.get(entry.yAxisId ?? "")?.scale === "log")
        ) {
            // a stack's first layer starts at zero, which a log scale has no place for
            issues.push({
                path: `/series/${index}/stack`,
                message: "must not pile on a log axis",
            });
        }
    });
    for (const [axisId, domain] of Object.entries(input.viewport ?? {})) {
        if (!axes.has(axisId)) {
            issues.push({
                path: `/viewport/${axisId}`,
                message: "names no axis",
            });
        } else if (!((domain[0] as number) < (domain[1] as number))) {
            issues.push({
                path: `/viewport/${axisId}`,
                message: "must be ascending",
            });
        } else if (
            axes.get(axisId)?.scale === "log" &&
            (domain[0] as number) <= 0 &&
            (domain[1] as number) >= 0
        ) {
            issues.push({
                path: `/viewport/${axisId}`,
                message: "must not reach zero on a log axis",
            });
        }
    }
    input.follow?.forEach((axisId, index) => {
        if (!axes.has(axisId)) {
            issues.push({ path: `/follow/${index}`, message: "names no axis" });
        }
    });
    if (input.brush && !axes.has(input.brush.axisId)) {
        issues.push({ path: "/brush/axisId", message: "names no axis" });
    }
    input.selection?.forEach((point, index) => {
        if (!series.has(point.seriesId)) {
            issues.push({
                path: `/selection/${index}/seriesId`,
                message: "names no series",
            });
        }
    });
    if (input.focusedPoint && !series.has(input.focusedPoint.seriesId)) {
        issues.push({
            path: "/focusedPoint/seriesId",
            message: "names no series",
        });
    }
    return issues;
}
