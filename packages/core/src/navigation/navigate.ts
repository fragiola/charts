// Structured navigation: where a move takes the focus. Three levels (the chart, its series, a
// series' points) and eight moves, each a pure answer from the state and the data:
//
// - `next`, `previous`, `first`, `last`: a sibling at the focused level. Series are walked in the
//   document's order, hidden and empty ones skipped; points in x order (whatever order they are
//   stored in), points with no value (gaps) skipped. `first` and `last` stay in the zoomed view
//   unless told `scope: "all"`.
// - `page`: a tenth of the points in view at once (stepping one by one through a million points
//   is useless); among series, one series.
// - `in`, `out`: a level down (the chart's first series, a series' first point in view) or up.
// - `across`: the other series, at the point nearest in x (among series: the next series).
//
// From the chart every move but `out` enters the series. Nothing wraps unless the model was told
// to (`navigation.wrap`); a move that cannot go anywhere says why.
import type { ChartData, StoredSeries } from "../data/create-chart-data.ts";
import type {
    ChartFocus,
    ChartState,
    SeriesDescriptor,
} from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";
import { focusOf } from "./chart-focus.ts";
import { type SeriesOrder, seriesOrder } from "./series-order.ts";

/** How a model navigates (`createChartModel({ navigation })`). */
export interface NavigationOptions {
    /**
     * `next` after the last sibling goes to the first, `previous` before the first to the last,
     * and `across` past the last series to the first (default false: the move is refused)
     */
    readonly wrap?: boolean;
    /**
     * `focus.in` goes back to the series and the point `focus.out` left (default false: the
     * first series, the first point in view)
     */
    readonly remember?: boolean;
}

/** A move of the focus. */
export type FocusMove =
    | { readonly move: "next" | "previous" | "in" | "out" }
    | { readonly move: "first" | "last"; readonly scope?: "view" | "all" }
    | { readonly move: "across" | "page"; readonly to: "next" | "previous" };

/** What a move is answered from. */
export interface NavigationContext {
    readonly data: ChartData;
    readonly options: NavigationOptions;
    /** the zoomed x domain a series is shown in (undefined: all of it is shown) */
    domainOf(series: SeriesDescriptor): Range | undefined;
}

/** Where a move lands, or why it goes nowhere. */
export type Navigated =
    | { readonly ok: true; readonly focus: ChartFocus }
    | { readonly ok: false; readonly reason: string };

const to = (focus: ChartFocus): Navigated => ({ ok: true, focus });
const stay = (reason: string): Navigated => ({ ok: false, reason });

const hasValue = (stored: StoredSeries, index: number) =>
    !Number.isNaN(stored.y[index] as number);

/** The series the focus can be on: shown, with points in the data store; in the document's order. */
export function navigableSeries(
    state: ChartState,
    data: ChartData,
): SeriesDescriptor[] {
    return state.series.filter(
        (entry) => !entry.hidden && (data.get(entry.id)?.length ?? 0) > 0,
    );
}

/** The first rank from `rank` in steps of `delta` (±1) whose point has a value; -1 if none. */
function valued(
    stored: StoredSeries,
    order: SeriesOrder,
    rank: number,
    delta: 1 | -1,
): number {
    for (let at = rank; at >= 0 && at < order.length; at += delta) {
        if (hasValue(stored, order.indexAt(at))) return at;
    }
    return -1;
}

/** The ranks in view: `[first, last]`, inclusive; empty (`last < first`) when none. */
function ranksInView(
    order: SeriesOrder,
    domain: Range | undefined,
): readonly [number, number] {
    if (!domain) return [0, order.length - 1];
    const from = Math.min(domain[0], domain[1]);
    const until = Math.max(domain[0], domain[1]);
    return [order.rankAtX(from), order.rankAfterX(until) - 1];
}

/**
 * The rank of a series' first or last point with a value: in view, or of the whole series (also
 * when no point is in view); -1 when it has none.
 */
function endRank(
    stored: StoredSeries,
    domain: Range | undefined,
    end: "first" | "last",
): number {
    const order = seriesOrder(stored);
    const [first, last] = ranksInView(order, domain);
    const inView = last >= first;
    const found =
        end === "first"
            ? valued(stored, order, inView ? first : 0, 1)
            : valued(stored, order, inView ? last : order.length - 1, -1);
    // the view holds only gaps: the series' own end
    if (found >= 0 && (!inView || (found >= first && found <= last))) {
        return found;
    }
    return end === "first"
        ? valued(stored, order, 0, 1)
        : valued(stored, order, order.length - 1, -1);
}

/** The rank of the point of a series nearest an x value, gaps skipped; -1 when it has none. */
function nearestRank(stored: StoredSeries, value: number): number {
    const order = seriesOrder(stored);
    const after = Math.min(order.length - 1, order.rankAtX(value));
    const before = Math.max(0, after - 1);
    const xAt = (rank: number) => stored.x[order.indexAt(rank)] as number;
    const start =
        Math.abs(xAt(before) - value) <= Math.abs(xAt(after) - value)
            ? before
            : after;
    const right = valued(stored, order, start, 1);
    const left = valued(stored, order, start, -1);
    if (left < 0) return right;
    if (right < 0) return left;
    return Math.abs(xAt(left) - value) <= Math.abs(xAt(right) - value)
        ? left
        : right;
}

/** Where a move takes the focus of a state. Changes nothing. */
export function navigate(
    state: ChartState,
    move: FocusMove,
    context: NavigationContext,
): Navigated {
    const { data, options } = context;
    const series = navigableSeries(state, data);
    const focus = focusOf(state);
    const back =
        move.move === "previous" ||
        move.move === "last" ||
        ((move.move === "across" || move.move === "page") &&
            move.to === "previous");
    const at =
        focus.level === "chart"
            ? -1
            : series.findIndex((entry) => entry.id === focus.seriesId);
    const current = series[at];
    const stored = current && data.get(current.id);
    if (!current || !stored) {
        // on the chart, or on a series that holds no focus any more (its data went)
        if (move.move === "out") {
            return focus.level === "chart"
                ? stay("The focus is on the chart: there is no level above")
                : to({ level: "chart" });
        }
        const remembered =
            move.move === "in" && options.remember
                ? series.find(
                      (entry) => entry.id === state.focusReturn?.seriesId,
                  )
                : undefined;
        const target = remembered ?? series[back ? series.length - 1 : 0];
        return target
            ? to({ level: "series", seriesId: target.id })
            : stay("The chart has no visible series with data");
    }
    const seriesId = current.id;
    /** the series `delta` places away, around the ends when the model wraps */
    const sibling = (delta: number): SeriesDescriptor | undefined => {
        const next = options.wrap
            ? (((at + delta) % series.length) + series.length) % series.length
            : at + delta;
        return next === at ? undefined : series[next];
    };
    const noSeries = () =>
        stay(
            back
                ? `No series before "${seriesId}"`
                : `No series after "${seriesId}"`,
        );
    const order = seriesOrder(stored);
    const pointAt = (rank: number): Navigated =>
        rank < 0
            ? stay(`Series "${seriesId}" has no point with a value`)
            : to({ level: "point", seriesId, index: order.indexAt(rank) });
    const domain = context.domainOf(current);

    if (focus.level === "series") {
        switch (move.move) {
            case "out":
                return to({ level: "chart" });
            case "in": {
                const left =
                    options.remember && state.focusReturn?.seriesId === seriesId
                        ? state.focusReturn.index
                        : undefined;
                return left !== undefined &&
                    left < stored.length &&
                    hasValue(stored, left)
                    ? to({ level: "point", seriesId, index: left })
                    : pointAt(endRank(stored, domain, "first"));
            }
            case "first":
            case "last": {
                const target = series[back ? series.length - 1 : 0];
                return target && target !== current
                    ? to({ level: "series", seriesId: target.id })
                    : stay(
                          `"${seriesId}" is the ${back ? "last" : "first"} series`,
                      );
            }
            default: {
                const target = sibling(back ? -1 : 1);
                return target
                    ? to({ level: "series", seriesId: target.id })
                    : noSeries();
            }
        }
    }

    // a point; one that left the data (the series shrank) is found again from an end
    if (focus.level !== "point" || focus.index >= stored.length) {
        return move.move === "out"
            ? to({ level: "series", seriesId })
            : pointAt(endRank(stored, domain, back ? "last" : "first"));
    }
    const rank = order.rankOf(focus.index);
    const direction = back ? -1 : 1;
    switch (move.move) {
        case "in":
            return stay("A point is the deepest level");
        case "out":
            return to({ level: "series", seriesId });
        case "next":
        case "previous": {
            let found = valued(stored, order, rank + direction, direction);
            if (found < 0 && options.wrap) {
                found = valued(
                    stored,
                    order,
                    back ? order.length - 1 : 0,
                    direction,
                );
            }
            return found < 0 || found === rank
                ? stay(`No point ${back ? "before" : "after"} this one`)
                : pointAt(found);
        }
        case "first":
        case "last": {
            const found = endRank(
                stored,
                move.scope === "all" ? undefined : domain,
                move.move,
            );
            return found === rank
                ? stay(
                      `This is the ${move.move} point${move.scope === "all" ? "" : " in view"}`,
                  )
                : pointAt(found);
        }
        case "page": {
            const [from, until] = ranksInView(order, domain);
            const jump = Math.max(1, Math.round((until - from + 1) / 10));
            const target = Math.min(
                order.length - 1,
                Math.max(0, rank + direction * jump),
            );
            let found = valued(stored, order, target, direction);
            // a gap at the series' end: the last point with a value on the way there
            if (found < 0) found = valued(stored, order, target, back ? 1 : -1);
            return found < 0 || (back ? found >= rank : found <= rank)
                ? stay(`No point ${back ? "before" : "after"} this one`)
                : pointAt(found);
        }
        case "across": {
            const x = stored.x[focus.index] as number;
            // the next series that has a point with a value, in the move's direction
            for (let step = 1; step < series.length; step++) {
                const other = sibling(direction * step);
                const otherStored = other && data.get(other.id);
                if (!other || !otherStored) break;
                const found = nearestRank(otherStored, x);
                if (found >= 0) {
                    return to({
                        level: "point",
                        seriesId: other.id,
                        index: seriesOrder(otherStored).indexAt(found),
                    });
                }
            }
            return noSeries();
        }
    }
}
