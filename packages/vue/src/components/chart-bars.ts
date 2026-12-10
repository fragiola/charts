import type { BarRect, ChartTypes, SeriesView } from "@fragiola/charts";
import { h } from "vue";
import { useSeriesView } from "../composables/internal.ts";
import { MemoCall, memoSlot, type ScopeNames } from "../utils/memo-call.ts";
import {
    type ChartComponent,
    definePrimitive,
    type SlotFunction,
} from "../utils/primitive.ts";
import { ChartBar } from "./chart-bar.ts";

export interface ChartBarsProps<T extends ChartTypes = ChartTypes> {
    /** the series (default: the enclosing `Chart.Series` call's) */
    series?: SeriesView<T> | undefined;
}

export interface ChartBarsSlots {
    /** called per bar (`<Chart.Bar :bar="bar" />`); without it, a bare `Chart.Bar` */
    default?: SlotFunction<{ bar: BarRect }>;
}

const NAMES: ScopeNames = ["bar"];

const defaultBar = (scope: { bar: BarRect }) => h(ChartBar, { bar: scope.bar });

/**
 * `Chart.Bars`: a bar series' bars, one `Chart.Bar` (or the app's slot) per category that has a
 * value. Grouped, stacked and horizontal bars are the same part: the document decides. It
 * renders no element of its own.
 */
export const ChartBars: ChartComponent<ChartBarsProps, ChartBarsSlots> =
    definePrimitive<ChartBarsProps, ChartBarsSlots>(
        "Bars",
        ["series"],
        (props, { slots }) => {
            const view = useSeriesView(() => props.series);
            const render = memoSlot(slots);
            return () => {
                const call = render() ?? defaultBar;
                return view.value.bars.map((bar) =>
                    h(MemoCall, {
                        key: bar.index,
                        render: call,
                        names: NAMES,
                        a: bar,
                    }),
                );
            };
        },
    );
