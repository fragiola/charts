import type { ChartTypes } from "@fragiola/charts";
import * as React from "react";
import type { ChartContextValue } from "./internal.ts";

const SET = Symbol("set");

/**
 * A chart's model, engine and data, for the components outside its `Chart.Root` (a toolbar, a
 * side panel): `current` is null until the chart is mounted and after it is gone.
 */
export interface ChartRef<T extends ChartTypes = ChartTypes> {
    readonly current: ChartContextValue<T> | null;
}

interface SettableChartRef<T extends ChartTypes> extends ChartRef<T> {
    [SET](value: ChartContextValue<T> | null): void;
}

/**
 * An external ref to a chart: give it to `Chart.Root` (`chartRef`) and read the chart from any
 * component, wherever it is.
 *
 * ```tsx
 * const chart = useChartRef<Types>();
 * const zoomed = useChartSelector(isZoomed, { chart });
 * <button disabled={!zoomed} onClick={() => chart.current?.model.run("viewport.reset", {})} />
 * <Chart.Root chartRef={chart} … />
 * ```
 *
 * The handle is the same object for the component's life; the component re-renders when the
 * chart mounts, is replaced (a new `document`, `model` or `data`) or unmounts.
 */
export function useChartRef<T extends ChartTypes = ChartTypes>(): ChartRef<T> {
    const [, bump] = React.useReducer((count: number) => count + 1, 0);
    const [ref] = React.useState((): SettableChartRef<T> => {
        let value: ChartContextValue<T> | null = null;
        return {
            get current() {
                return value;
            },
            [SET](next) {
                if (next === value) return;
                value = next;
                bump();
            },
        };
    });
    return ref;
}

/**
 * @internal Hands a chart to the `chartRef` of its root: the handle of `useChartRef`, a ref
 * object or a callback ref. Returns the cleanup.
 */
export function attachChartRef<T extends ChartTypes>(
    ref: ChartRef<T> | React.Ref<ChartContextValue<T>> | undefined,
    value: ChartContextValue<T>,
): () => void {
    if (!ref) return () => {};
    if (typeof ref === "function") {
        const cleanup = ref(value);
        return typeof cleanup === "function" ? cleanup : () => ref(null);
    }
    if (SET in ref) {
        const settable = ref as SettableChartRef<T>;
        settable[SET](value);
        return () => settable[SET](null);
    }
    const object = ref as { current: ChartContextValue<T> | null };
    object.current = value;
    return () => {
        object.current = null;
    };
}
