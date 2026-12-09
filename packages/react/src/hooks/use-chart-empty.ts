import * as React from "react";
import { useChartContext } from "./internal.ts";

/**
 * Whether the chart has no data: no series of its document has a point in the data store
 * (a hidden series' points count: hiding every series is not an empty chart). One subscription
 * to the emptiness alone: the component re-renders when it changes, never on an append or a
 * replacement that keeps it.
 */
export function useChartEmpty(): boolean {
    const { model, data } = useChartContext();
    const subscribe = React.useCallback(
        (notify: () => void) => {
            const stopModel = model.subscribe((event) => {
                if (event.before.series !== event.after.series) notify();
            });
            const stopData = data.subscribe(notify);
            return () => {
                stopModel();
                stopData();
            };
        },
        [model, data],
    );
    const read = React.useCallback(
        () =>
            !model
                .get("chart-state")
                .series.some(
                    (series) => (data.get(series.id)?.length ?? 0) > 0,
                ),
        [model, data],
    );
    return React.useSyncExternalStore(subscribe, read, read);
}
