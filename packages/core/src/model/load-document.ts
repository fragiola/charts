import type {
    AxisDescriptor,
    ChartDocument,
    ChartState,
    SeriesDescriptor,
} from "./chart-types.ts";
import { freeId } from "./free-id.ts";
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

/** A document's series as the model holds it: its id, its axes (empty when it names none), its flag. */
export function seriesOf(
    entry: ChartDocument["series"][number],
    id: string,
): SeriesDescriptor {
    return {
        id,
        kind: entry.kind,
        // a layout's series names no axes: empty ids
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
        ...(entry.sizeRange !== undefined
            ? { sizeRange: [...entry.sizeRange] as const }
            : {}),
    };
}

/**
 * A chart document as the model's state: validated (a `ChartValidationError` when not valid),
 * copied, normalized (ids generated where missing, never one the document already uses;
 * defaults filled) and frozen.
 */
export function loadDocument(
    json: unknown,
    createId?: (kind: "axis" | "series") => string,
): ChartState {
    const issues = validateChart(json);
    if (issues.length > 0) {
        throw new ChartValidationError(issues);
    }
    const input = structuredClone(json) as ChartDocument;
    const ids = (
        kind: "axis" | "series",
        entries: readonly { id?: string }[],
    ) => {
        const taken = new Set(entries.map((entry) => entry.id));
        return (given: string | undefined): string => {
            const id = given ?? freeId(kind, taken, createId);
            if (id === undefined) {
                throw new ChartValidationError([
                    {
                        path: kind === "axis" ? "/axes" : "/series",
                        message: "createId gave no id that is not taken",
                    },
                ]);
            }
            taken.add(id);
            return id;
        };
    };
    const axisId = ids("axis", input.axes);
    const seriesId = ids("series", input.series);
    const axes: AxisDescriptor[] = input.axes.map((axis) => ({
        ...axis,
        id: axisId(axis.id),
    }));
    const series: SeriesDescriptor[] = input.series.map((entry) =>
        seriesOf(entry, seriesId(entry.id)),
    );
    return deepFreeze({
        version: 1,
        // absent means the host's zone, and stays absent: a round trip writes nothing new
        ...(input.timeZone !== undefined ? { timeZone: input.timeZone } : {}),
        ...(input.weekStart !== undefined
            ? { weekStart: input.weekStart }
            : {}),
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
        // one focus: a focused point is the focus, whatever series the document also names
        ...(input.focusedSeriesId !== undefined && !input.focusedPoint
            ? { focusedSeriesId: input.focusedSeriesId }
            : {}),
        ...(input.focusReturn ? { focusReturn: input.focusReturn } : {}),
        // none is absent, as in a document that has none
        ...(input.annotations?.length
            ? { annotations: input.annotations }
            : {}),
    });
}
