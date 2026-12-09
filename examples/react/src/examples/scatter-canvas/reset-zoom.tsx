import { useChart } from "@fragiola/charts-react";
import { useSyncExternalStore } from "react";
import { Clickable } from "#/components/atoms/clickable";

/**
 * Your own control over the chart's model: it reads the viewport (zoomed when an axis has a
 * range of its own) and runs a command. Rendered inside `Chart.Root`, where `useChart` finds the
 * model.
 */
export function ResetZoom() {
    const { model } = useChart();
    const zoomed = useSyncExternalStore(
        model.subscribe,
        () => Object.keys(model.get("viewport")).length > 0,
    );
    return (
        <Clickable.Button
            variant="outline"
            size="sm"
            disabled={!zoomed}
            onClick={() => model.run("viewport.reset", {})}
        >
            Reset zoom
        </Clickable.Button>
    );
}
