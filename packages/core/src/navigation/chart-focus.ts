// The keyboard's focus as model state: one of three levels (the chart, a series, a point), read
// from the state's two fields and written back to them. No element holds the focus of a series
// or a point: the plot is the one tab stop, and what is focused inside it is data.
import type {
    ChartFocus,
    ChartState,
    FocusReturn,
} from "../model/chart-types.ts";

const CHART_FOCUS: ChartFocus = Object.freeze({ level: "chart" });

/** Where the focus is in a state. */
export function focusOf(state: ChartState): ChartFocus {
    const point = state.focusedPoint;
    if (point) {
        return {
            level: "point",
            seriesId: point.seriesId,
            index: point.index,
        };
    }
    return state.focusedSeriesId === undefined
        ? CHART_FOCUS
        : { level: "series", seriesId: state.focusedSeriesId };
}

export const sameFocus = (a: ChartFocus, b: ChartFocus): boolean =>
    a.level === b.level &&
    (a.level === "chart" ||
        (a.seriesId === (b as typeof a).seriesId &&
            (a.level === "series" || a.index === (b as typeof a).index)));

/**
 * The state with the focus somewhere else (the same state when it is there already), and with
 * another place to return to when `focusReturn` is given (`null`: none).
 */
export function withFocus(
    state: ChartState,
    focus: ChartFocus,
    focusReturn?: FocusReturn | null,
): ChartState {
    const kept = focusReturn === undefined ? state.focusReturn : focusReturn;
    const sameReturn =
        kept === state.focusReturn ||
        (kept?.seriesId === state.focusReturn?.seriesId &&
            kept?.index === state.focusReturn?.index);
    if (sameReturn && sameFocus(focusOf(state), focus)) return state;
    const { focusedSeriesId: _series, focusReturn: _return, ...rest } = state;
    return Object.freeze({
        ...rest,
        focusedPoint:
            focus.level === "point"
                ? Object.freeze({
                      seriesId: focus.seriesId,
                      index: focus.index,
                  })
                : null,
        ...(focus.level === "series"
            ? { focusedSeriesId: focus.seriesId }
            : {}),
        ...(kept
            ? {
                  focusReturn: sameReturn
                      ? kept
                      : Object.freeze({
                            seriesId: kept.seriesId,
                            ...(kept.index !== undefined
                                ? { index: kept.index }
                                : {}),
                        }),
              }
            : {}),
    });
}

/** The state once a series can hold no focus (hidden, removed): nothing of it stays focused. */
export function withoutFocusOn(
    state: ChartState,
    seriesId: string,
): ChartState {
    const focus = focusOf(state);
    return withFocus(
        state,
        focus.level !== "chart" && focus.seriesId === seriesId
            ? { level: "chart" }
            : focus,
        state.focusReturn?.seriesId === seriesId ? null : undefined,
    );
}
