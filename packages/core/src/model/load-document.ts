import type {
    AxisDescriptor,
    ChartDocument,
    ChartState,
    SeriesDescriptor,
} from "./chart-types.ts";
import { ChartValidationError, validateChart } from "./validate-chart.ts";

/** Freezes a JSON value deeply (the model's state is never mutated). */
export function deepFreeze<T>(value: T): T {
    if (
        value !== null &&
        typeof value === "object" &&
        !Object.isFrozen(value)
    ) {
        for (const child of Object.values(value)) {
            deepFreeze(child);
        }
        Object.freeze(value);
    }
    return value;
}

/**
 * A chart document as the model's state: validated (a `ChartValidationError` when not valid),
 * copied, normalized (ids generated where missing, defaults filled) and frozen.
 */
export function loadDocument(
    json: unknown,
    createId: (kind: "axis" | "series") => string,
): ChartState {
    const issues = validateChart(json);
    if (issues.length > 0) {
        throw new ChartValidationError(issues);
    }
    const input = structuredClone(json) as ChartDocument;
    const axes: AxisDescriptor[] = input.axes.map((axis) => ({
        ...axis,
        id: axis.id ?? createId("axis"),
    }));
    const series: SeriesDescriptor[] = input.series.map((entry) => ({
        id: entry.id ?? createId("series"),
        kind: entry.kind,
        // a layout's series names no axes: empty ids (decision 41)
        xAxisId: entry.xAxisId ?? "",
        yAxisId: entry.yAxisId ?? "",
        hidden: entry.hidden ?? false,
        // the options are present only when the document has them
        ...(entry.stack !== undefined ? { stack: entry.stack } : {}),
        ...(entry.curve !== undefined ? { curve: entry.curve } : {}),
        ...(entry.connectGaps !== undefined
            ? { connectGaps: entry.connectGaps }
            : {}),
        ...(entry.orientation !== undefined
            ? { orientation: entry.orientation }
            : {}),
    }));
    return deepFreeze({
        version: 1,
        // absent means the host's zone, and stays absent: a round trip writes nothing new
        ...(input.timeZone !== undefined ? { timeZone: input.timeZone } : {}),
        axes,
        series,
        viewport: input.viewport ?? {},
        // only the zoomed axes follow: one that is not shows its whole extent anyway
        ...(input.follow?.some((id) => input.viewport?.[id])
            ? {
                  follow: [...new Set(input.follow)].filter(
                      (id) => input.viewport?.[id],
                  ),
              }
            : {}),
        brush: input.brush ?? null,
        selection: input.selection ?? [],
        focusedPoint: input.focusedPoint ?? null,
        // the families' fields are present only when the document has them
        ...(input.exploded ? { exploded: input.exploded } : {}),
        ...(input.drill !== undefined ? { drill: input.drill } : {}),
        ...(input.pinned ? { pinned: input.pinned } : {}),
        ...(input.camera ? { camera: input.camera } : {}),
    });
}
