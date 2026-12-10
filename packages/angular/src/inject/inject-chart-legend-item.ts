import { computed, type Signal } from "@angular/core";
import {
    type ChartTypes,
    type SeriesKind,
    stackNameOf,
} from "@fragiola/charts";
import { dataAttributes } from "../utils/bind-attributes.ts";
import { bindOnHost } from "../utils/bind-host.ts";
import { readValue, type ValueOrSignal } from "../utils/value-or-signal.ts";
import {
    type ChartInternal,
    injectChartInternal,
    modelValue,
} from "./internal.ts";

/** A legend item's state: the series, what it draws and whether it is hidden. */
export interface ChartLegendItemState<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    /** its place among the document's series, from 1 (`data-series-index`); 0: no such series */
    readonly seriesIndex: number;
    /** what the series draws (`data-kind`): the app picks its swatch from it */
    readonly kind: SeriesKind | undefined;
    /**
     * the stack the series piles in (`data-stack`): its own `stack`, or a band axis'
     * `barMode: "stacked"` pile; undefined when it is not stacked
     */
    readonly stack: string | undefined;
    readonly hidden: boolean;
    /** the keyboard's focus is on this series itself: the series level (`data-focused`) */
    readonly focused: boolean;
}

/**
 * The attributes of a legend item's control: its state as `data-*` attributes
 * (`data-charts-part`, `data-series-id`, `data-series-index`, `data-kind`, `data-stack`,
 * `data-hidden`, `data-focused`) and `aria-pressed` (`"true"` while the series is shown).
 */
export type ChartLegendToggleProps = Readonly<
    Record<string, string | undefined>
> & { readonly "aria-pressed": "true" | "false" };

function sameEntry(
    a: Omit<ChartLegendItemState, "seriesId">,
    b: Omit<ChartLegendItemState, "seriesId">,
): boolean {
    return (
        a.seriesIndex === b.seriesIndex &&
        a.kind === b.kind &&
        a.stack === b.stack &&
        a.hidden === b.hidden &&
        a.focused === b.focused
    );
}

/** @internal A legend item's state, attributes and toggle, binding nothing. */
export function chartLegendItem(
    internal: ChartInternal,
    seriesId: () => string,
): {
    state: Signal<ChartLegendItemState>;
    props: Signal<ChartLegendToggleProps>;
    toggle: () => void;
} {
    const entry = modelValue(
        internal,
        (state) => {
            const id = seriesId();
            const index = state.series.findIndex((series) => series.id === id);
            const series = state.series[index];
            return {
                seriesIndex: index + 1,
                kind: series?.kind,
                stack: series ? stackNameOf(series, state.axes) : undefined,
                hidden: series?.hidden ?? false,
                focused: state.focusedSeriesId === id,
            };
        },
        sameEntry,
    );
    const state = computed(
        (): ChartLegendItemState => ({ seriesId: seriesId(), ...entry() }),
    );
    const props = computed((): ChartLegendToggleProps => {
        const { seriesIndex, kind, stack, hidden, focused } = state();
        return {
            ...dataAttributes({
                "charts-part": "legend-item",
                "series-id": state().seriesId,
                "series-index": seriesIndex,
                kind,
                stack,
                hidden,
                focused,
            }),
            "aria-pressed": hidden ? "false" : "true",
        };
    });
    const toggle = () => {
        internal.current().model.run("series.toggle", { seriesId: seriesId() });
    };
    return { state, props, toggle };
}

/**
 * A legend item as an injection function: the state, and the attributes of the app's own control,
 * as signals, bound with its click (`series.toggle`) on the host of the directive or component it
 * is called in (a `button[appLegendItem]`). No text and no name: the app's. The id may be a
 * value, a signal or a getter.
 */
export function injectChartLegendItem<T extends ChartTypes = ChartTypes>(
    seriesId: ValueOrSignal<T["seriesId"]>,
): {
    state: Signal<ChartLegendItemState<T>>;
    props: Signal<ChartLegendToggleProps>;
    toggle: () => void;
} {
    const part = chartLegendItem(injectChartInternal(), () =>
        readValue(seriesId as ValueOrSignal<string>),
    );
    bindOnHost(part.props, part.toggle);
    return part as unknown as {
        state: Signal<ChartLegendItemState<T>>;
        props: Signal<ChartLegendToggleProps>;
        toggle: () => void;
    };
}
