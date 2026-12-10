import { chartSchema } from "../schema/chart-schema.ts";
import type { ValidationIssue } from "../schema/json-schema.ts";
import { validateSchema } from "../schema/validate-schema.ts";
import { isTimeZone } from "../time-zone/is-time-zone.ts";
import { barOrientation } from "./bar-orientation.ts";
import type {
    AxisDescriptor,
    SeriesDescriptor,
    SeriesKind,
} from "./chart-types.ts";
import { isCartesianKind, seriesNoun } from "./series-kinds.ts";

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

/** A document, or a model's state, as the reference checks read it. */
interface ChartLike {
    readonly timeZone?: string;
    readonly axes: readonly {
        readonly timeZone?: string;
        readonly id?: string;
        readonly dimension: string;
        readonly scale: string;
        readonly extent?: readonly number[];
        readonly barMode?: string;
        readonly barInterval?: string;
        readonly alignTicks?: string;
    }[];
    readonly series: readonly {
        readonly id?: string;
        readonly kind: SeriesKind;
        readonly xAxisId?: string;
        readonly stack?: string;
        readonly yAxisId?: string;
        readonly orientation?: string;
        readonly sizeRange?: readonly number[];
    }[];
    readonly viewport?: { readonly [axisId: string]: readonly number[] };
    readonly follow?: readonly string[];
    readonly brush?: {
        readonly ranges: readonly { readonly axisId: string }[];
    } | null;
    readonly selection?: readonly { readonly seriesId: string }[];
    readonly focusedPoint?: { readonly seriesId: string } | null;
    readonly focusedSeriesId?: string;
    readonly focusReturn?: { readonly seriesId: string };
    readonly annotations?: readonly {
        readonly id: string;
        readonly kind: string;
        readonly axisId?: string;
        readonly ranges?: readonly { readonly axisId: string }[];
        readonly values?: { readonly [axisId: string]: number };
        readonly at?: { readonly seriesId: string };
    }[];
}

/**
 * Every issue of a chart document: its schema first, then the references (unique ids, series
 * axes that exist and have the right dimension, a viewport, a brush and annotations on known
 * axes, points of known series, unique annotation ids), the domains (an ascending extent, never across zero on a log axis) and the
 * time zones (names the runtime knows). Empty: valid. Never throws.
 */
export function validateChart(json: unknown): ValidationIssue[] {
    const issues = validateSchema(chartSchema, json);
    return issues.length > 0 ? issues : chartIssues(json as ChartLike);
}

/**
 * What a schema cannot say about a document that matches it: the references, the domains and
 * the time zones. Also run on the state a descriptor command would leave (`series.set`,
 * `axis.set`, ...), where a layout's series has empty axis ids.
 */
export function chartIssues(input: ChartLike): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const axes = new Map<string, { dimension: string; scale: string }>();
    if (input.timeZone !== undefined && !isTimeZone(input.timeZone)) {
        issues.push({ path: "/timeZone", message: "names no time zone" });
    }
    input.axes.forEach((axis, index) => {
        if (axis.id === undefined) return;
        if (axis.id in Object.prototype) {
            // axis ids are the keys of the viewport, a plain JSON object: a name every object
            // has (`__proto__`, `constructor`, `toString`) would read as a zoom that is not there
            issues.push({
                path: `/axes/${index}/id`,
                message: "cannot be an axis id",
            });
        }
        if (axes.has(axis.id)) {
            issues.push({
                path: `/axes/${index}/id`,
                message: `duplicates the axis id "${axis.id}"`,
            });
        }
        axes.set(axis.id, axis);
    });
    input.axes.forEach((axis, index) => {
        if (axis.barInterval !== undefined && axis.scale !== "time") {
            issues.push({
                path: `/axes/${index}/barInterval`,
                message: "is read by a time axis only",
            });
        }
        if (axis.alignTicks !== undefined) {
            const path = `/axes/${index}/alignTicks`;
            const target = axes.get(axis.alignTicks);
            if (!target) {
                issues.push({ path, message: "names no axis" });
            } else if (target.dimension !== axis.dimension) {
                issues.push({
                    path,
                    message: `names a ${target.dimension} axis`,
                });
            } else if (axis.scale !== "linear" || target.scale !== "linear") {
                // log and band axes have no even steps to share, a time axis' follow the calendar
                issues.push({
                    path,
                    message: "aligns a linear axis on a linear axis only",
                });
            } else {
                // a chain of aligned axes must end: one that comes back is a loop
                const seen = new Set([axis.id]);
                let next: string | undefined = axis.alignTicks;
                while (next !== undefined && !seen.has(next)) {
                    seen.add(next);
                    next = input.axes.find(
                        (entry) => entry.id === next,
                    )?.alignTicks;
                }
                if (next !== undefined) {
                    issues.push({
                        path,
                        message: "makes a loop of aligned axes",
                    });
                }
            }
        }
        if (axis.timeZone !== undefined && !isTimeZone(axis.timeZone)) {
            issues.push({
                path: `/axes/${index}/timeZone`,
                message: "names no time zone",
            });
        }
        if (!axis.extent) return;
        const [start, end] = axis.extent as readonly [number, number];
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
    const stackedOnLog = new Set<string>();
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
            if (axisId === undefined || axisId === "") {
                if (isCartesianKind(entry.kind)) {
                    issues.push({
                        path: `/series/${index}/${field}`,
                        message: `is required for ${seriesNoun(entry.kind)}`,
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
        const range = entry.sizeRange;
        if (range && !((range[0] as number) <= (range[1] as number))) {
            issues.push({
                path: `/series/${index}/sizeRange`,
                message: "must be ascending",
            });
        }
        if (entry.stack !== undefined && entry.kind === "rule") {
            // a rule is placed by its own values and its base, never by a stack
            issues.push({
                path: `/series/${index}/stack`,
                message: "is not taken by a rule series",
            });
        } else if (
            entry.stack !== undefined &&
            (entry.kind === "line" || entry.kind === "area") &&
            entry.orientation === "horizontal"
        ) {
            // a stack piles along x: a horizontal line or area is not stacked (Issue #61)
            issues.push({
                path: `/series/${index}/stack`,
                message: `is not taken by a horizontal ${entry.kind} series`,
            });
        } else if (
            entry.stack !== undefined &&
            (axes.get(entry.xAxisId ?? "")?.scale === "log" ||
                axes.get(entry.yAxisId ?? "")?.scale === "log")
        ) {
            // a stack's first layer starts at zero, which a log scale has no place for
            issues.push({
                path: `/series/${index}/stack`,
                message: "must not pile on a log axis",
            });
        } else if (entry.kind === "bar" && entry.stack === undefined) {
            // the unnamed stack of a band axis' `barMode: "stacked"`: the same rule, said once
            // on that axis' `barMode`
            const horizontal =
                barOrientation(
                    entry as unknown as SeriesDescriptor,
                    input.axes as unknown as readonly AxisDescriptor[],
                ) === "horizontal";
            const bandId = horizontal ? entry.yAxisId : entry.xAxisId;
            const valueId = horizontal ? entry.xAxisId : entry.yAxisId;
            const band = input.axes.findIndex((axis) => axis.id === bandId);
            const path = `/axes/${band}/barMode`;
            if (
                band >= 0 &&
                input.axes[band]?.barMode === "stacked" &&
                axes.get(valueId ?? "")?.scale === "log" &&
                !stackedOnLog.has(path)
            ) {
                stackedOnLog.add(path);
                issues.push({
                    path,
                    message: "must not stack bars on a log axis",
                });
            }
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
    const brushed = new Set<string>();
    input.brush?.ranges.forEach((range, index) => {
        if (!axes.has(range.axisId)) {
            issues.push({
                path: `/brush/ranges/${index}/axisId`,
                message: "names no axis",
            });
        } else if (brushed.has(range.axisId)) {
            issues.push({
                path: `/brush/ranges/${index}/axisId`,
                message: "repeats an axis of the brush",
            });
        }
        brushed.add(range.axisId);
    });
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
    if (
        input.focusedSeriesId !== undefined &&
        !series.has(input.focusedSeriesId)
    ) {
        issues.push({ path: "/focusedSeriesId", message: "names no series" });
    }
    if (input.focusReturn && !series.has(input.focusReturn.seriesId)) {
        issues.push({
            path: "/focusReturn/seriesId",
            message: "names no series",
        });
    }
    const annotations = new Set<string>();
    input.annotations?.forEach((annotation, index) => {
        const at = `/annotations/${index}`;
        if (annotations.has(annotation.id)) {
            issues.push({
                path: `${at}/id`,
                message: `duplicates the annotation id "${annotation.id}"`,
            });
        }
        annotations.add(annotation.id);
        if (annotation.axisId !== undefined && !axes.has(annotation.axisId)) {
            issues.push({ path: `${at}/axisId`, message: "names no axis" });
        }
        // one range (or value) per dimension: a second one on the other y axis has no place
        const ranged = new Set<string>();
        const rangedDimensions = new Set<string>();
        annotation.ranges?.forEach((range, i) => {
            const axis = axes.get(range.axisId);
            if (!axis) {
                issues.push({
                    path: `${at}/ranges/${i}/axisId`,
                    message: "names no axis",
                });
            } else if (ranged.has(range.axisId)) {
                issues.push({
                    path: `${at}/ranges/${i}/axisId`,
                    message: "repeats an axis of the annotation",
                });
            } else if (rangedDimensions.has(axis.dimension)) {
                issues.push({
                    path: `${at}/ranges/${i}/axisId`,
                    message: "repeats a dimension of the annotation",
                });
            }
            ranged.add(range.axisId);
            if (axis) rangedDimensions.add(axis.dimension);
        });
        if (annotation.values) {
            const dimensions = new Set<string>();
            for (const axisId of Object.keys(annotation.values)) {
                const axis = axes.get(axisId);
                if (axis && dimensions.has(axis.dimension)) {
                    issues.push({
                        path: `${at}/values/${axisId.replace(/~/g, "~0").replace(/\//g, "~1")}`,
                        message: "repeats a dimension of the annotation",
                    });
                }
                if (axis) dimensions.add(axis.dimension);
                else {
                    issues.push({
                        path: `${at}/values/${axisId.replace(/~/g, "~0").replace(/\//g, "~1")}`,
                        message: "names no axis",
                    });
                }
            }
            if (!dimensions.has("x") || !dimensions.has("y")) {
                issues.push({
                    path: `${at}/values`,
                    message: "needs a value on an x axis and one on a y axis",
                });
            }
        }
        if (annotation.at && !series.has(annotation.at.seriesId)) {
            issues.push({
                path: `${at}/at/seriesId`,
                message: "names no series",
            });
        }
    });
    return issues;
}
